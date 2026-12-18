// All full-file reads and the initial library traversal stay off Electron's UI thread.
const {parentPort}=require('node:worker_threads');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
let paused=false,closed=false;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function digest(file){
 const before=await fs.promises.stat(file);if(!before.isFile())throw Error('Ожидался обычный файл');
 const hash=createHash('sha256');for await(const chunk of fs.createReadStream(file))hash.update(chunk);
 const after=await fs.promises.stat(file);
 if(before.size!==after.size||before.mtimeMs!==after.mtimeMs)throw Error('Файл изменился во время чтения');
 return {sha256:hash.digest('hex'),bytes:after.size,mtime:after.mtimeMs};
}
const jobs=[];let working=false;
async function pump(){if(working)return;working=true;
 while(jobs.length&&!closed){const job=jobs.shift();try{
  if(job.type==='hash'){parentPort.postMessage({id:job.id,result:await digest(job.file)});continue;}
  const db=new DatabaseSync(job.database,{readOnly:true});let checked=0,total=0,batch=[],errors=[];
  try{
   total=db.prepare('SELECT count(*) AS n FROM images').get().n;
   const rows=db.prepare(`SELECT id,path,json_extract(data,'$.fingerprint.file') AS cachedHash,json_extract(data,'$.fingerprint.version') AS cachedVersion,json_extract(data,'$.fingerprint.bytes') AS cachedBytes,json_extract(data,'$.fingerprint.mtime') AS cachedMtime FROM images`).all();
   for(const row of rows){
    while(paused&&!closed)await new Promise(resolve=>setTimeout(resolve,100));if(closed)break;
    try{const stat=await fs.promises.stat(row.path);if(!stat.isFile())throw Error('Файл недоступен');
     const stored=db.prepare('SELECT * FROM intake_hashes WHERE image_id=?').get(row.id);
     let value=stored&&stored.path===row.path&&stored.bytes===stat.size&&stored.mtime===stat.mtimeMs?stored:null;
     if(!value&&row.cachedVersion==='decoded-rgba-v1'&&row.cachedBytes===stat.size&&row.cachedMtime===stat.mtimeMs&&/^[a-f0-9]{64}$/.test(row.cachedHash||''))value={sha256:row.cachedHash,bytes:stat.size,mtime:stat.mtimeMs};
     if(!value)value=await digest(row.path);
     batch.push({image_id:row.id,path:row.path,...value});
    }catch(error){batch.push({image_id:row.id,unavailable:true});if(errors.length<20)errors.push({file:row.path,message:error.message});}
    checked++;if(batch.length>=25||checked===1){parentPort.postMessage({type:'index',batch,checked,total,errors});batch=[];}await tick();
   }
   if(batch.length)parentPort.postMessage({type:'index',batch,checked,total,errors});
   parentPort.postMessage({id:job.id,result:{checked,total,errors}});
  }finally{db.close();}
 }catch(error){parentPort.postMessage({id:job.id,error:error.message});}}
 working=false;
}
parentPort.on('message',job=>{if(job.type==='pause'){paused=job.value;return;}if(job.type==='close'){closed=true;return;}jobs.push(job);pump();});
