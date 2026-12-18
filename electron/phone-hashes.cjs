const {Worker}=require('node:worker_threads');const path=require('node:path');
class PhoneHashes{
 constructor(store,onProgress){this.store=store;this.onProgress=onProgress;this.sequence=0;this.pending=new Map();this.closed=false;this.state={running:false,paused:false,ready:false,checked:0,total:0,errors:[]};}
 start(){if(this.worker)return;this.worker=new Worker(path.join(__dirname,'phone-hash-worker.cjs'));
  if(this.state.paused)this.worker.postMessage({type:'pause',value:true});
  this.worker.on('message',message=>{if(this.closed)return;if(message.type==='index'){this.store.hashes(message.batch);Object.assign(this.state,{checked:message.checked,total:message.total,errors:message.errors});this.onProgress();return;}const pending=this.pending.get(message.id);if(pending){this.pending.delete(message.id);message.error?pending.reject(Error(message.error)):pending.resolve(message.result);}});
  const fail=error=>{for(const pending of this.pending.values())pending.reject(error);this.pending.clear();this.worker=null;};
  this.worker.on('error',fail);this.worker.on('exit',code=>{if(!this.closed&&code)fail(Error('Поток проверки файлов завершился'));});
 }
 request(type,values={}){if(this.closed)return Promise.reject(Error('Приём завершён'));this.start();const id=++this.sequence;return new Promise((resolve,reject)=>{this.pending.set(id,{resolve,reject});this.worker.postMessage({id,type,...values});});}
 prepare(){if(this.preparing)return this.preparing;this.state={...this.state,running:true,ready:false,error:null};this.onProgress();
  this.preparing=this.request('prepare',{database:path.join(this.store.library.directory,'library.sqlite')}).then(result=>{Object.assign(this.state,result,{running:false,ready:true});this.onProgress();return result;}).catch(error=>{this.state.running=false;this.state.error=error.message;this.onProgress();throw error;}).finally(()=>{this.preparing=null;});return this.preparing;
 }
 pause(value){this.state.paused=!!value;this.worker?.postMessage({type:'pause',value:!!value});this.onProgress();}
 hash(file){return this.request('hash',{file});}
 close(){if(this.closing)return this.closing;this.closed=true;for(const pending of this.pending.values())pending.reject(Error('Приложение закрывается'));this.pending.clear();this.closing=this.worker?this.worker.terminate():Promise.resolve();this.worker=null;return this.closing;}
}
module.exports={PhoneHashes};
