import {runWarmSearch} from './warm-search-service.mjs';
import {createRequestCache} from './background-work.mjs';const request=createRequestCache();
export function visualReview(library,ids,samples=[]){
 const selected=Array.isArray(ids)?ids.filter(id=>typeof id==='string').slice(0,40):[];
 if(!selected.length)return Promise.resolve([]);
 samples=samples.filter(sample=>selected.includes(sample.id));
 const key=JSON.stringify([library.revision,selected,samples.map(i=>[i.id,i.mtime])]);
 return request(library,key,()=>runWarmSearch(library,'visual',{ids:selected,samples}));
}
