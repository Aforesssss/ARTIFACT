import { parentPort, workerData } from 'node:worker_threads';
import { env, AutoTokenizer, AutoProcessor, CLIPTextModelWithProjection, CLIPVisionModelWithProjection, RawImage } from '@huggingface/transformers';
import { AI_VERSION, MODEL, REVISION, labels, interpret } from './ai-labels.mjs';
import { ArtTagger } from './art-tagger.mjs';
import {unifiedStyles} from './ai-policy.mjs';
import {quantize,VISUAL_VERSION} from './visual-search.mjs';
import {styleFeatures} from './style-features.mjs';
import {loadTextVectors} from './clip-text-cache.mjs';
// Image analysis runs in the existing worker thread. Text search is isolated
// in a child process so it can infer concurrently without sharing native ONNX state.
const textOnly=!parentPort;
const config=workerData??{cache:process.argv[2],download:false};
const port=parentPort??{on:(event,handler)=>process.on(event,handler),postMessage:message=>process.send?.(message)};
if(textOnly)process.on('disconnect',()=>process.exit());
const tagger=new ArtTagger(config.cache,undefined,config.resultCache);
env.cacheDir=config.cache;
env.allowRemoteModels=config.download === true;
env.allowLocalModels=true;
env.localModelPath=config.cache;
// Analysis uses cached files only. This process never sends an image to a server.
let processor, visionModel, textVectors, initializing;
async function initialize() {
  if(initializing) return initializing;
  initializing=(async()=>{
    const progress_callback = value => { if(['progress','download','done'].includes(value.status)) port.postMessage({type:'progress',file:value.file,progress:value.progress,status:value.status}); };
    const options={revision:REVISION,cache_dir:config.cache,local_files_only:!config.download,progress_callback};
    processor=await AutoProcessor.from_pretrained(MODEL,options);
    visionModel=await CLIPVisionModelWithProjection.from_pretrained(MODEL,{...options,dtype:'q8',device:'cpu'});
    const prompts=labels.map(item=>item.prompt);
    const identity={model:MODEL,revision:REVISION,version:AI_VERSION,prompts,dimensions:512};
    textVectors=await loadTextVectors(config.cache,identity,async()=>{
      const tokenizer=await AutoTokenizer.from_pretrained(MODEL,options);
      const textModel=await CLIPTextModelWithProjection.from_pretrained(MODEL,{...options,dtype:'q8',device:'cpu'});
      try{
        const inputs=tokenizer(prompts,{padding:true,truncation:true});
        const {text_embeds:embeddings}=await textModel(inputs);
        const [count,dimensions]=embeddings.dims;
        if(count!==prompts.length||dimensions!==identity.dimensions)throw Error('Unexpected CLIP text embedding shape');
        return prompts.map((_,index)=>normalize(Array.from(embeddings.data.slice(index*dimensions,(index+1)*dimensions))));
      }finally{
        await textModel.dispose();
      }
    });
    port.postMessage({type:'ready',model:MODEL,version:AI_VERSION});
  })();
  return initializing;
}
let textEncoder;
const missingTextModel='Локальная модель CLIP не скачана. Откройте «Меню» → «Скачать AI-модели» (или вкладку AI в правой панели), загрузите модели и повторите поиск.';

async function loadTextEncoder() {
  const options={revision:REVISION,cache_dir:config.cache,local_files_only:true};
  try {
    const tokenizer=await AutoTokenizer.from_pretrained(MODEL,options);
    const model=await CLIPTextModelWithProjection.from_pretrained(MODEL,{...options,dtype:'q8',device:'cpu'});
    return {tokenizer,model};
  } catch {
    throw Error(missingTextModel);
  }
}

async function encodeText(query) {
  textEncoder??=loadTextEncoder().catch(error=>{textEncoder=null;throw error;});
  const {tokenizer,model}=await textEncoder;
  const {text_embeds:embedding}=await model(tokenizer(query,{truncation:true,max_length:77}));
  return normalize(Array.from(embedding.data));
}

const normalize = vector => { const norm=Math.sqrt(vector.reduce((sum,x)=>sum+x*x,0))||1; return vector.map(x=>x/norm); };
port.on('message',async message=>{
  try {
    if(textOnly&&message.type!=='encodeText')return;
    if(message.type==='encodeText'){
      const result=await encodeText(message.query);
      port.postMessage({type:'result',request:message.request,result});
      return;
    }
    if(message.type==='characters'){const details=await tagger.analyze(message.file,{charactersOnly:true});port.postMessage({type:'result',request:message.request,result:details});return;}
    if(message.type==='texture'){const texture=await styleFeatures(message.file);port.postMessage({type:'result',request:message.request,result:{texture}});return;}
    await initialize();
    if(message.type==='initialize') { port.postMessage({type:'result',request:message.request,result:{ready:true}}); return; }
    const image=await RawImage.read(message.file);
    const inputs=await processor(image);
    const output=await visionModel(inputs);
    const vector=normalize(Array.from(output.image_embeds.data));
    const grayInputs=await processor(image.grayscale().rgb());
    const grayOutput=await visionModel(grayInputs);
    const visual={version:VISUAL_VERSION,color:quantize(vector),gray:quantize(normalize(Array.from(grayOutput.image_embeds.data))),texture:await styleFeatures(message.file)};
    if(message.type==='visual'){port.postMessage({type:'result',request:message.request,result:{visual}});return;}
    const scores=textVectors.map(text=>text.reduce((sum,x,index)=>sum+x*vector[index],0));
    const result=interpret(scores);
    if(tagger.installed) {
      const details=await tagger.analyze(message.file,{force:message.force});
      result.tags=[...new Set([...result.tags,...details.tags])];
      result.tagger=details;
      result.contentRating=details.contentRating;
      result.contentCandidates=details.contentCandidates;
      result.contentMargin=details.contentMargin;
      result.policyVersion=details.policyVersion;
      // Specialized learned style tags can override uncertain zero-shot predictions.
      const detailedStyles=details.tagScores.filter(item=>['pixel art','sketch','realistic'].includes(item.tag)&&item.score>=.60).map(item=>item.tag);
      if(detailedStyles.length)result.styles=[...new Set([...result.styles,...detailedStyles])];
    }
    result.styles=unifiedStyles(result);
    port.postMessage({type:'result',request:message.request,result:{...result,visual,model:MODEL,version:AI_VERSION,at:Date.now()}});
  } catch(error) { port.postMessage({type:'error',request:message.request,error:error.message}); }
});
