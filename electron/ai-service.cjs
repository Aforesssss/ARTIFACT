const { Worker } = require('node:worker_threads');
const path = require('node:path');
const fs = require('node:fs');
class AIService {
  constructor(cache, progress,resultCache) { this.cache=cache; this.progress=progress;this.resultCache=resultCache; this.pending=new Map(); this.sequence=0; }
  get installed() { return fs.existsSync(path.join(this.cache,'ready.json')) && ['ready.json','model.onnx','selected_tags.csv'].every(file=>fs.existsSync(path.join(this.cache,'wd-tagger',file))); }
  start(download=false) {
    if(this.worker) return;
    this.worker=new Worker(path.join(__dirname,'ai-worker.mjs'),{workerData:{cache:this.cache,download,resultCache:this.resultCache}});
    this.worker.on('message',message=>{
      if(message.type==='progress') this.progress(message);
      if(message.type==='ready') { fs.mkdirSync(this.cache,{recursive:true}); fs.writeFileSync(path.join(this.cache,'ready.json'),JSON.stringify(message)); }
      if(['result','error'].includes(message.type)) { const request=this.pending.get(message.request); if(!request) return; this.pending.delete(message.request); message.type==='error'?request.reject(new Error(message.error)):request.resolve(message.result); }
    });
    const worker=this.worker;
    worker.on('error',error=>{ if(this.worker===worker) this.stop(error); });
    worker.on('exit',code=> { if(this.worker===worker) this.stop(new Error(`Local AI process exited (${code})`)); });
  }
  request(type,file,download=false,force=false) {
    if(!download && !this.installed) return Promise.reject(new Error('Download the local AI models first'));
    this.start(download); const request=++this.sequence;
    return new Promise((resolve,reject)=>{ this.pending.set(request,{resolve,reject}); this.worker.postMessage({type,file,request,force}); });
  }
  async install() { this.stop(); await this.request('initialize',null,true); this.stop(); const {installTagger}=await import('./tagger-files.mjs');await installTagger(this.cache,this.progress); }
  analyze(file,force=false) { return this.request('analyze',file,false,force); }
  visual(file){return this.request('visual',file);}
  texture(file){return this.request('texture',file);}
  characters(file){return this.request('characters',file);}
  stop(error=new Error('Analysis cancelled')) { const worker=this.worker; this.worker=null; worker?.removeAllListeners(); worker?.terminate(); for(const request of this.pending.values()) request.reject(error); this.pending.clear(); }
}
module.exports={AIService};
