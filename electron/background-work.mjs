import {Worker} from 'node:worker_threads';

// Share a CPU budget across review services. Every accepted request retains
// its own snapshot; repeated requests for that snapshot share one promise.
export function createWorkQueue(limit=2){
 let active=0;const pending=[];
 const pump=()=>{while(active<limit&&pending.length){const job=pending.shift();active++;Promise.resolve().then(job.run).then(job.resolve,job.reject).finally(()=>{active--;pump();});}};
 return run=>new Promise((resolve,reject)=>{pending.push({run,resolve,reject});pump();});
}
const enqueue=createWorkQueue(2);
export function runReviewWorker(url,workerData){
 return enqueue(()=>new Promise((resolve,reject)=>{
  const worker=new Worker(url,{workerData});let answered=false,result;
  worker.once('message',value=>{answered=true;result=value;});
  worker.once('error',reject);
  worker.once('exit',code=>{if(answered&&code===0)resolve(result);else reject(Error(`Подбор завершился без результата (${code}). Повторите поиск.`));});
 }));
}
export function createRequestCache(capacity=1){
 const limit=Math.max(1,Math.min(8,Number(capacity)||1));
 const owners=new WeakMap();
 return (owner,key,run)=>{
  let state=owners.get(owner);if(!state){state={pending:new Map(),completed:new Map()};owners.set(owner,state);}
  if(state.pending.has(key))return state.pending.get(key);
  if(state.completed.has(key)){const promise=state.completed.get(key);state.completed.delete(key);state.completed.set(key,promise);return promise;}
  const promise=Promise.resolve().then(run).then(result=>{state.completed.set(key,promise);while(state.completed.size>limit)state.completed.delete(state.completed.keys().next().value);return result;}).finally(()=>state.pending.delete(key));
  state.pending.set(key,promise);return promise;
 };
}
