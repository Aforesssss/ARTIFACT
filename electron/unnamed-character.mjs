import {isVector} from './visual-vectors.mjs';
import {characterKey,characterNames} from './character-names.mjs';
import {characterCandidates} from './character-search.mjs';
import {reviewProfile,profileHealth} from './example-profiles.mjs';

// Summary is deliberately cheap: selecting one name starts its own retrieval.
export function unnamedSummary(items,profiles){
 const visible=items.filter(i=>!i.private),unnamed=visible.filter(i=>!characterNames(i).length),names=new Map();
 for(const profile of profiles.filter(p=>p.kind==='character')){const name=characterKey(profile.name);if(!name)continue;const entry=names.get(name)||{name,source:'profile',samples:0,profileIds:[]};entry.source='profile';entry.profileIds.push(profile.id);entry.samples+=profile.positiveIds.length;names.set(name,entry);}
 for(const item of visible)for(const name of characterNames(item)){if(!names.has(name))names.set(name,{name,source:'library',samples:0,profileIds:[]});const entry=names.get(name);if(entry.source==='library')entry.samples++;}
 return {total:unnamed.length,pending:unnamed.filter(i=>i.visual?.mtime!==i.mtime||!isVector(i.visual?.color)).length,groups:[...names.values()].sort((a,b)=>a.name.localeCompare(b.name))};
}

export function reviewUnnamedCharacter(items,profiles,value){
 const name=characterKey(value);if(!name)throw Error('Выберите персонажа');
 const byId=new Map(items.map(i=>[i.id,i])),sets=profiles.filter(p=>p.kind==='character'&&characterKey(p.name)===name),blocked=new Set(sets.flatMap(p=>p.negativeIds));
 const unnamed=items.filter(i=>!i.private&&!characterNames(i).length),available=new Set(unnamed.map(i=>i.id)),rejectedIds=unnamed.filter(i=>blocked.has(i.id)||(i.rejectedCharacters||[]).map(characterKey).includes(name)).map(i=>i.id),rejected=new Set(rejectedIds);
 const matches=new Map(),warnings=[];
 const add=match=>{if(!available.has(match.id)||rejected.has(match.id))return;const previous=matches.get(match.id);if(!previous||match.score>previous.score)matches.set(match.id,{...match,ambiguous:!match.strong});};
 for(const profile of sets){const health=profileHealth(profile,items);if(health.warning)warnings.push(health.warning);try{for(const match of reviewProfile(profile,items,{excludeOtherCharacters:true}))add(match);}catch(error){warnings.push(error.message);}}
 const references=sets.length?[...new Set(sets.flatMap(p=>p.positiveIds))].map(id=>byId.get(id)).filter(i=>i&&!i.private):items.filter(i=>!i.private&&characterNames(i).includes(name));
 // For known library identities without a saved set, reuse the same example
 // retrieval used by the profile editor. No model or metadata is trained here.
 if(!sets.length&&references.length){const preferred=references.filter(i=>i.manualCharacters?.length),pool=preferred.length?preferred:references,refs=pool.length<=24?pool:Array.from({length:24},(_,i)=>pool[Math.floor(i*(pool.length-1)/23)]);for(const match of characterCandidates(unnamed,refs[0],Infinity,refs))add({...match,strong:false,source:'examples'});}
 return {name,source:sets.length?'profile':'library',profileIds:sets.map(p=>p.id),sampleIds:[...new Set(references.filter(i=>!blocked.has(i.id)).map(i=>i.id))],samples:references.length,rejectedIds,matches:[...matches.values()].sort((a,b)=>Number(b.strong)-Number(a.strong)||b.score-a.score),warnings:[...new Set(warnings)]};
}
