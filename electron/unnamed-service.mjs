import {runWarmSearch} from './warm-search-service.mjs';
import {createRequestCache,runReviewWorker} from './background-work.mjs';
const request=createRequestCache();
export function unnamedGroups(library,options={}){
 if(library.directory)return request(library,JSON.stringify([library.revision,!!options.summaryOnly]),()=>runWarmSearch(library,'unnamed',{summaryOnly:!!options.summaryOnly}));
 const revision=library.revision;
 return request(library,revision,()=>{
 const items=library.list().map(item=>({id:item.id,private:item.private,mtime:item.mtime,bytes:item.bytes,tags:item.tags,autoTags:item.autoTags,rejectedTags:item.rejectedTags,characters:item.characters,manualCharacters:item.manualCharacters,profileCharacters:item.profileCharacters,rejectedCharacters:item.rejectedCharacters,ai:{tagger:{characters:item.ai?.tagger?.characters,characterCandidates:item.ai?.tagger?.characterCandidates}},visual:item.visual?{mtime:item.visual.mtime,color:item.visual.color}:undefined}));
 const profiles=library.profiles().filter(p=>p.kind==='character').map(p=>({kind:p.kind,name:p.name,positiveIds:p.positiveIds,negativeIds:p.negativeIds}));
 return runReviewWorker(new URL('./unnamed-worker.mjs',import.meta.url),{items,profiles});
 });
}
const details=createRequestCache(4);
const packs=createRequestCache(3);
export function unnamedPacks(library,options={}){const level=['strict','balanced','wide'].includes(options?.level)?options.level:'balanced';return packs(library,JSON.stringify([library.revision,level]),()=>runWarmSearch(library,'unnamed-packs',{options:{level}}));}
export function unnamedPackMore(library,ids){if(!Array.isArray(ids)||!ids.length||ids.length>60||ids.some(id=>typeof id!=='string'||id.length>300))throw Error('Выберите группу без имени');return packs(library,JSON.stringify([library.revision,ids]),()=>runWarmSearch(library,'unnamed-packs',{ids}));}
export function unnamedCharacter(library,name){
 if(typeof name!=='string'||!name.trim()||name.length>200)throw Error('Выберите персонажа');
 return details(library,JSON.stringify([library.revision,name]),()=>runWarmSearch(library,'unnamed',{name}));
}
