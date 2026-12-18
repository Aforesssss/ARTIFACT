import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,rename,rm,writeFile} from 'node:fs/promises';
import path from 'node:path';

export async function loadTextVectors(directory,identity,encode){
  const {model,revision,version,prompts,dimensions}=identity;
  const key=createHash('sha256')
    .update(JSON.stringify([model,revision,version,prompts,dimensions,'q8-normalized-v1']))
    .digest('hex');
  const file=path.join(directory,`clip-text-${key}.json`);
  const valid=vectors=>Array.isArray(vectors)&&vectors.length===prompts.length&&vectors.every(row=>{
    if(!Array.isArray(row)||row.length!==dimensions||!row.every(Number.isFinite))return false;
    return Math.abs(row.reduce((sum,value)=>sum+value*value,0)-1)<.001;
  });
  try{
    const cached=JSON.parse(await readFile(file,'utf8'));
    if(cached.key===key&&valid(cached.vectors))return cached.vectors;
  }catch{/* Missing, unreadable or incomplete cache can be rebuilt. */}

  const vectors=await encode();
  if(!valid(vectors))throw Error('Unexpected CLIP text embeddings');
  const temporary=`${file}.${randomUUID()}.tmp`;
  try{
    await mkdir(directory,{recursive:true});
    await writeFile(temporary,JSON.stringify({key,vectors}),{flag:'wx'});
    await rename(temporary,file);
  }catch{
    // A read-only installation still works with an in-memory copy.
    await rm(temporary,{force:true}).catch(()=>{});
  }
  return vectors;
}
