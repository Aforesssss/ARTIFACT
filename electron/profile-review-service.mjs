import {runWarmSearch} from './warm-search-service.mjs';
import {createRequestCache} from './background-work.mjs';
const request=createRequestCache();
export function profileReview(library,id,options={},apply=false){
 const key=JSON.stringify([library.revision,id,options,apply]);
 return request(library,key,()=>runWarmSearch(library,'profile-review',{id,options,apply}));
}
export function completedProfileReview(result,report,profile){
 const {ranks,...view}=result,assigned=new Set(report.assignedIds||[]),scores=new Map((ranks||[]).map(m=>[m.id,m.score]));
 return {...view,...report,profile,matches:result.matches.filter(m=>!assigned.has(m.id)),assignedMatches:[...result.assignedMatches.map(m=>({...m,new:m.run===profile.lastRun?.id})),...(report.assignedIds||[]).map(id=>({id,score:scores.get(id),run:report.run,new:true}))]};
}
