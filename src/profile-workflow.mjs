export function newProfileDraft(kind,initial={}){return {id:'',name:'',libraryName:'',auto:kind==='character',strictness:90,...initial,kind,positiveIds:[...(initial.positiveIds||[])],negativeIds:[...(initial.negativeIds||[])]};}
export function pageItems(items,page,size){return items.slice(Math.max(0,page)*size,(Math.max(0,page)+1)*size);}
import {MAX_POSITIVE_EXAMPLES,MAX_NEGATIVE_EXAMPLES} from '../electron/profile-limits.mjs';
import {characterKey} from '../electron/character-names.mjs';
import {characterNames} from '../electron/character-names.mjs';
export function libraryCharacterChoices(items,profiles,lang='ru'){const en=lang==='en';const saved=new Set(profiles.filter(p=>p.kind==='character').map(p=>characterKey(p.name))),counts=new Map();for(const item of items.filter(i=>!i.private))for(const name of characterNames(item))if(!saved.has(name))counts.set(name,(counts.get(name)||0)+1);return [...counts].sort(([a],[b])=>a.localeCompare(b)).map(([name,count])=>[`known:${name}`,`${name} · ${en?'from library':'из библиотеки'} (${count})`]);}
export function libraryCharacterDraft(items,value){const name=characterKey(value),visible=items.filter(i=>!i.private),refs=visible.filter(i=>characterNames(i).includes(name)&&!(i.rejectedCharacters||[]).map(characterKey).includes(name)).sort((a,b)=>Number(!!b.manualCharacters?.length)-Number(!!a.manualCharacters?.length)||a.id.localeCompare(b.id));return newProfileDraft('character',{name,libraryName:name,auto:false,positiveIds:refs.slice(0,64).map(i=>i.id),negativeIds:visible.filter(i=>(i.rejectedCharacters||[]).map(characterKey).includes(name)).map(i=>i.id).slice(0,2000)});}
export function addPageSamples(draft,ids,mode){const key=mode==='positive'?'positiveIds':'negativeIds',other=mode==='positive'?'negativeIds':'positiveIds',limit=mode==='positive'?MAX_POSITIVE_EXAMPLES:MAX_NEGATIVE_EXAMPLES;const all=[...new Set([...draft[key],...ids.filter(id=>!draft[other].includes(id))])];return {[key]:all.slice(0,limit),skipped:Math.max(0,all.length-limit)};}

export function learningDraft({kind,art,ids,profiles,styleProfileId,visualSamples,items,nameOverride}){
 const name=kind==='character'?(nameOverride??''):'';
 const existing=kind==='style'?profiles.find(p=>p.id===styleProfileId):profiles.find(p=>p.kind===kind&&characterKey(p.name)===characterKey(name));
 if(existing&&!ids)return newProfileDraft(kind,existing);
 if(kind==='character'&&name&&!existing&&!ids){const known=libraryCharacterDraft(items,name);if(known.positiveIds.length)return known;}
 const selected=ids|| (kind==='style'?visualSamples.filter(id=>items.some(item=>item.id===id)):[art.id]);
 const positiveIds=[...new Set([...(existing?.positiveIds||[]),...selected])].slice(0,MAX_POSITIVE_EXAMPLES);
 return newProfileDraft(kind,{...existing,name:existing?.name||name,positiveIds,negativeIds:(existing?.negativeIds||[]).filter(id=>!positiveIds.includes(id))});
}
