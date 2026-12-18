import {runWarmSearch} from './warm-search-service.mjs';
import {createRequestCache,runReviewWorker} from './background-work.mjs';
const request=createRequestCache();
export function rankCleanup(library,ids,options){
 if(!Array.isArray(ids)||ids.length>40||ids.some(id=>typeof id!=='string'))throw Error('Выберите до 40 примеров');
 const key=JSON.stringify([library.revision,ids,options]);
 return request(library,key,()=>{
 if(library.directory)return runWarmSearch(library,'cleanup',{ids,options});
 const project=i=>({id:i.id,mtime:i.mtime,private:i.private,favorite:i.favorite,rating:i.rating,visual:i.visual});
 return runReviewWorker(new URL('./cleanup-worker.mjs',import.meta.url),{items:library.list().map(project),samples:library.tasteSamples().map(project),ids,options});
 });
}
