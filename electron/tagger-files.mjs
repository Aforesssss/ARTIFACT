import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {Readable,Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
export const TAGGER_FILES={repo:'SmilingWolf/wd-vit-tagger-v3',revision:'7f6b584d0bd3f55c4531f14ba3d4761b2bccdc0f',files:{'model.onnx':{sha256:'35f23693620b668f4d53fd3c62bf65e40af739bc52c7eb0fbc49258b58d065b6',bytes:378536310},'selected_tags.csv':{sha256:'298633d94d0031d2081c0893f29c82eab7f0df00b08483ba8f29d1e979441217',bytes:308468}}};
async function checksum(file){const hash=crypto.createHash('sha256');for await(const chunk of fs.createReadStream(file))hash.update(chunk);return hash.digest('hex');}
export async function installTagger(cache,progress=()=>{}) {
 const folder=path.join(cache,'wd-tagger');fs.mkdirSync(folder,{recursive:true});
 for(const [file,expected] of Object.entries(TAGGER_FILES.files)) {
  const destination=path.join(folder,file),temporary=destination+'.partial';
  if(!fs.existsSync(destination)||fs.statSync(destination).size!==expected.bytes||await checksum(destination)!==expected.sha256) {
   const response=await fetch(`https://huggingface.co/${TAGGER_FILES.repo}/resolve/${TAGGER_FILES.revision}/${file}`);if(!response.ok)throw Error(`Model download failed (${response.status}): ${file}`);
   let bytes=0,last=0;
   const meter=new Transform({transform(chunk,_,done){bytes+=chunk.length;if(Date.now()-last>250){last=Date.now();progress({file:'WD '+file,progress:bytes/expected.bytes*100});}done(null,chunk);}});
   try {await pipeline(Readable.fromWeb(response.body),meter,fs.createWriteStream(temporary));if(await checksum(temporary)!==expected.sha256)throw Error('Model checksum mismatch');fs.renameSync(temporary,destination);}catch(error){if(fs.existsSync(temporary))fs.unlinkSync(temporary);throw error;}
  }
  progress({file:'WD '+file,progress:100});
 }
 fs.writeFileSync(path.join(folder,'ready.json'),JSON.stringify(TAGGER_FILES,null,2));
}
