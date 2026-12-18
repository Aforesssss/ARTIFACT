import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import * as ort from 'onnxruntime-node';
import {availableParallelism} from 'node:os';
import {rateContent,CONTENT_EVIDENCE_TAGS} from './ai-policy.mjs';
import crypto from 'node:crypto';
export const TAGGER_VERSION='wd-vit-v3-tags-v2';
export const CHARACTER_VERSION='wd-characters-v1';
export function parseTags(csv) {
  // RFC4180 fields; some tag names contain commas or escaped quotes.
  const rows=[];let row=[],field='',quoted=false;
  for(let index=0;index<csv.length;index++){const char=csv[index];if(char==='"'){if(quoted&&csv[index+1]==='"'){field+='"';index++;}else quoted=!quoted;}else if(char===','&&!quoted){row.push(field);field='';}else if(char==='\n'&&!quoted){row.push(field.replace(/\r$/,''));rows.push(row);row=[];field='';}else field+=char;}
  if(field||row.length){row.push(field.replace(/\r$/,''));rows.push(row);}
  const header=rows.shift(),name=header.indexOf('name'),category=header.indexOf('category');
  if(name<0||category<0)throw Error('Invalid WD tag dictionary');
  return rows.filter(row=>row.length>category).map(row=>({name:row[name].replaceAll('_',' '),category:Number(row[category])}));
}
export function decodeTags(dictionary,scores) {
  const ratings=dictionary.map((item,index)=>({...item,score:scores[index]})).filter(item=>item.category===9).sort((a,b)=>b.score-a.score);
  const map={general:'SFW',sensitive:'Suggestive',questionable:'NSFW',explicit:'NSFW'};
  const totals={SFW:0,Suggestive:0,NSFW:0};for(const item of ratings)if(map[item.name])totals[map[item.name]]=Math.max(totals[map[item.name]],item.score);
  const candidates=Object.entries(totals).map(([label,score])=>({label,score})).sort((a,b)=>b.score-a.score);
  const top=candidates[0],margin=top.score-candidates[1].score;
  const contentRating=top.score>=.55 && margin>=.15 ? top.label : 'Unrated';
  const suggestions=dictionary.map((item,index)=>({...item,score:scores[index]})).filter(item=>item.category===0&&item.score>=.35).sort((a,b)=>b.score-a.score).slice(0,40);
  const tagScores=[...new Map([...suggestions,...dictionary.map((item,index)=>({...item,score:scores[index]})).filter(item=>item.category===0&&CONTENT_EVIDENCE_TAGS.includes(item.name))].map(({name,score})=>[name,{tag:name,score}])).values()],ratingScores=ratings.map(({name,score})=>({label:name,score}));
  const characterCandidates=dictionary.map((item,index)=>({...item,score:scores[index]})).filter(item=>item.category===4&&item.score>=.2).sort((a,b)=>b.score-a.score).slice(0,8).map(({name,score})=>({name,score}));
  const characters=characterCandidates.filter(item=>item.score>=.85).map(item=>item.name);
  return {...rateContent(ratingScores,tagScores),contentCandidates:candidates,contentMargin:margin,tags:suggestions.map(item=>item.name),tagScores,ratingScores,characters,characterCandidates,characterVersion:CHARACTER_VERSION};
}
export async function prepareTaggerInput(file){
  const {width,height}=await sharp(file).metadata(),edge=Math.max(width,height);
  const horizontal=edge-width,vertical=edge-height;
  // Sharp extends after resize within one pipeline. Materialize the square as RGB.
  const {data:padded,info:padding}=await sharp(file).flatten({background:'#ffffff'})
    .toColourspace('srgb').removeAlpha().extend({
      left:Math.floor(horizontal/2),right:Math.ceil(horizontal/2),
      top:Math.floor(vertical/2),bottom:Math.ceil(vertical/2),background:'#ffffff'
    }).raw().toBuffer({resolveWithObject:true});
  const {data,info}=await sharp(padded,{raw:{width:padding.width,height:padding.height,channels:padding.channels}})
    .resize(448,448,{kernel:'cubic'}).removeAlpha().raw().toBuffer({resolveWithObject:true});
  if(info.width!==448||info.height!==448||info.channels!==3)throw Error('Unexpected WD image tensor shape');
  return data;
}
export class ArtTagger {
  constructor(cache,threads=Math.min(6,Math.max(1,availableParallelism()-2)),resultCache=null){this.folder=path.join(cache,'wd-tagger');this.threads=threads;this.resultCache=resultCache;}
  get installed(){return fs.existsSync(path.join(this.folder,'ready.json'))&&fs.existsSync(path.join(this.folder,'model.onnx'))&&fs.existsSync(path.join(this.folder,'selected_tags.csv'));}
  async initialize(){if(this.session)return;if(!this.installed)throw Error('WD Tagger model files are missing');this.dictionary=parseTags(fs.readFileSync(path.join(this.folder,'selected_tags.csv'),'utf8'));this.session=await ort.InferenceSession.create(path.join(this.folder,'model.onnx'),{executionProviders:['cpu'],intraOpNumThreads:this.threads,graphOptimizationLevel:'all',interOpNumThreads:1});}
  async analyze(file,{force=false,charactersOnly=false}={}){
    const stat=fs.statSync(file);
    const key=crypto.createHash('sha256').update(`${path.resolve(file)}:${stat.size}:${stat.mtimeMs}:${TAGGER_VERSION}`).digest('hex');
    const cached=this.resultCache?path.join(this.resultCache,`${key}.json`):null;
    if(cached&&!force&&fs.existsSync(cached))try{const result=JSON.parse(fs.readFileSync(cached,'utf8'));if(result.version===TAGGER_VERSION&&result.tagScores&&result.ratingScores&&(!charactersOnly||result.characterVersion===CHARACTER_VERSION))return {...result,...rateContent(result.ratingScores,result.tagScores),cacheHit:true};}catch{/* Recover damaged cache by recomputing. */}
    await this.initialize();
    const data=await prepareTaggerInput(file);
    const floats=new Float32Array(448*448*3);for(let index=0;index<data.length;index+=3){floats[index]=data[index+2];floats[index+1]=data[index+1];floats[index+2]=data[index];}
    const output=await this.session.run({[this.session.inputNames[0]]:new ort.Tensor('float32',floats,[1,448,448,3])});
    const result={...decodeTags(this.dictionary,output[this.session.outputNames[0]].data),model:'SmilingWolf/wd-vit-tagger-v3',version:TAGGER_VERSION};
    if(cached){fs.mkdirSync(this.resultCache,{recursive:true});fs.writeFileSync(cached,JSON.stringify(result));}
    return result;
  }
}
