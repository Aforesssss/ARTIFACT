import {randomUUID} from 'node:crypto';import fs from 'node:fs/promises';import path from 'node:path';import {backup} from 'node:sqlite';
import {characterKey,characterNames} from './character-names.mjs';import {publicProfile} from './example-profiles.mjs';import {createRequestCache,runReviewWorker} from './background-work.mjs';import {MAX_POSITIVE_EXAMPLES,MAX_NEGATIVE_EXAMPLES} from './profile-limits.mjs';
const unique=values=>[...new Set(values)],same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),cache=createRequestCache(2);
export function mergePlan(profiles,records,input){
 const ids=unique(Array.isArray(input?.ids)?input.ids:[]);if(ids.length<2||ids.length>10||ids.some(id=>typeof id!=='string'))throw Error('Выберите от двух до десяти разных наборов');
 const sources=ids.map(id=>profiles.find(p=>p.id===id));if(sources.some(p=>!p||p.kind!=='character'))throw Error('Можно объединять только сохранённые наборы персонажей');
 const target=sources.find(p=>p.id===input.targetId);if(!target)throw Error('Выберите основной набор');const name=characterKey(input.name);if(!name||name.length>100)throw Error('Укажите общее имя персонажа');
 if(profiles.some(p=>p.kind==='character'&&!ids.includes(p.id)&&characterKey(p.name)===name))throw Error('Набор с таким именем уже есть. Включите его в объединение.');
 const positives=new Set(sources.flatMap(p=>p.positiveIds||[])),negatives=new Set(sources.flatMap(p=>p.negativeIds||[])),conflicts=[...positives].filter(id=>negatives.has(id)),unresolved=[];
 for(const id of conflicts){const choice=input.choices?.[id];if(choice==='positive')negatives.delete(id);else if(choice==='negative')positives.delete(id);else unresolved.push(id);}
 if(positives.size>MAX_POSITIVE_EXAMPLES)throw Error(`После объединения ${positives.size} образцов; максимум ${MAX_POSITIVE_EXAMPLES}. Уменьшите исходные наборы — образцы не будут обрезаны.`);
 if(negatives.size>MAX_NEGATIVE_EXAMPLES)throw Error(`После объединения больше ${MAX_NEGATIVE_EXAMPLES} отклонений. Уменьшите исходные наборы.`);
 const oldNames=new Set(sources.map(p=>characterKey(p.name))),allNames=new Set([...oldNames,name]),normalize=input.normalize!==false,mapNames=values=>unique(values.map(characterKey).map(n=>oldNames.has(n)?name:n)),changes=[];
 for(const record of records){const item=record.item;let next={...item};
  if(item.profileCharacters?.some(label=>ids.includes(label.profileId)))next.profileCharacters=item.profileCharacters.flatMap(label=>!ids.includes(label.profileId)?[label]:negatives.has(item.id)&&!unresolved.includes(item.id)?[]:[{...label,name,profileId:target.id}]).sort((a,b)=>Number(b.mtime===item.mtime&&b.bytes===item.bytes)-Number(a.mtime===item.mtime&&a.bytes===item.bytes)||(b.score||0)-(a.score||0)).filter((label,i,all)=>all.findIndex(other=>other.profileId===label.profileId&&other.name===label.name)===i);
  if(normalize){const visible=characterNames(item),relevant=visible.some(n=>oldNames.has(n))||(item.rejectedCharacters||[]).some(n=>oldNames.has(characterKey(n)))||positives.has(item.id)||negatives.has(item.id);
   if(relevant){for(const key of ['characters','manualCharacters'])if(Array.isArray(item[key]))next[key]=mapNames(item[key]);
    if(item.characters===undefined&&item.manualCharacters===undefined&&visible.some(n=>oldNames.has(n)))next.manualCharacters=mapNames(visible);
    if(item.rejectedCharacters)next.rejectedCharacters=mapNames(item.rejectedCharacters);
    if(!unresolved.includes(item.id)&&positives.has(item.id)){next.rejectedCharacters=(next.rejectedCharacters||[]).filter(n=>!allNames.has(characterKey(n)));next.manualCharacters=unique([...mapNames(visible),name]);if(next.characters)next.characters=next.manualCharacters;}
    if(!unresolved.includes(item.id)&&negatives.has(item.id)){next.rejectedCharacters=unique([...(next.rejectedCharacters||[]),name]);const names=mapNames(visible).filter(n=>n!==name);if(next.characters)next.characters=names;if(next.manualCharacters!==undefined||visible.some(n=>oldNames.has(n)))next.manualCharacters=names;}
   }
  }
  if(!same(item,next))changes.push({table:record.table,id:item.id,before:item,after:next});
 }
 const mergeId=randomUUID(),merged={...target,name,positiveIds:[...positives],negativeIds:[...negatives],auto:false,needsRetrain:true,model:null,context:null,lastRun:undefined,at:Date.now(),snapshots:unique(sources.flatMap(p=>p.snapshots||[]).map(s=>JSON.stringify(s))).map(s=>JSON.parse(s)).filter(s=>positives.has(s.id)),quality:{positives:positives.size,negatives:negatives.size,autoReady:false,reason:'Наборы объединены. Проверьте образцы и обновите набор.'},merge:{id:mergeId,from:sources.map(p=>({id:p.id,name:p.name})),at:Date.now()}};
 return {id:mergeId,sources,merged,changes,preview:{targetId:target.id,name,positiveIds:[...positives],negativeIds:[...negatives],conflicts,unresolved,sources:sources.map(p=>({id:p.id,name:p.name})),images:changes.filter(c=>c.table==='images').length,archived:changes.filter(c=>c.table==='detached_images').length,normalize}};
}
export function prepareMerge(library,input){return cache(library,JSON.stringify([library.revision,input]),()=>runReviewWorker(new URL('./profile-merge-worker.mjs',import.meta.url),{directory:library.directory,input}));}
async function saveBackup(library){const folder=path.join(library.directory,'backups');await fs.mkdir(folder,{recursive:true});const file=path.join(folder,`before-profile-merge-${Date.now()}-${randomUUID().slice(0,6)}.sqlite`);if(backup)await backup(library.db,file);else library.db.prepare('VACUUM INTO ?').run(file);return file;}
function journalTable(db){db.exec('CREATE TABLE IF NOT EXISTS profile_merges(id TEXT PRIMARY KEY,data TEXT NOT NULL)');}
export async function combineProfiles(library,input,canApply=()=>true){
 const revision=library.revision,plan=await prepareMerge(library,input);if(plan.preview.unresolved.length)throw Error('Выберите решение для каждого противоречивого образца');if(!canApply()||revision!==library.revision)throw Error('Библиотека изменилась. Обновите просмотр объединения.');
 await saveBackup(library);if(!canApply()||revision!==library.revision)throw Error('Библиотека изменилась. Обновите просмотр объединения.');
 const db=library.db;journalTable(db);db.exec('BEGIN IMMEDIATE');try{
  for(const source of plan.sources)if(!same(library.profile(source.id),source))throw Error('Набор изменился. Обновите просмотр объединения.');
  for(const c of plan.changes){const current=c.table==='images'?library.get(c.id):library.detached(c.id);if(!same(current,c.before))throw Error('Разметка изменилась. Повторите объединение.');if(c.table==='images')library.put(c.after);else db.prepare('UPDATE detached_images SET data=? WHERE id=?').run(JSON.stringify(c.after),c.id);}
  for(const source of plan.sources)if(source.id!==plan.merged.id)library.removeProfile(source.id);library.putProfile(plan.merged);db.prepare('INSERT INTO profile_merges VALUES (?,?)').run(plan.id,JSON.stringify(plan));db.exec('COMMIT');
 }catch(error){db.exec('ROLLBACK');throw error;}return {profile:publicProfile(plan.merged),mergeId:plan.id,summary:plan.preview};
}
export function undoMerge(library,id){
 if(!library.db.prepare("SELECT 1 FROM sqlite_master WHERE name='profile_merges'").get())throw Error('Объединение не найдено');const row=library.db.prepare('SELECT data FROM profile_merges WHERE id=?').get(String(id));if(!row)throw Error('Объединение не найдено');const plan=JSON.parse(row.data);if(plan.undone)throw Error('Это объединение уже отменено');
 if(!same(library.profile(plan.merged.id),JSON.parse(JSON.stringify(plan.merged)))||plan.sources.some(p=>p.id!==plan.merged.id&&library.profile(p.id)))throw Error('После объединения наборы изменились. Автоматическая отмена не перезапишет новые изменения.');
 for(const c of plan.changes)if(!same(c.table==='images'?library.get(c.id):library.detached(c.id),c.after))throw Error('После объединения разметка изменилась. Автоматическая отмена не перезапишет новые изменения.');
 const db=library.db;db.exec('BEGIN IMMEDIATE');try{for(const c of plan.changes)if(c.table==='images')library.put(c.before);else db.prepare('UPDATE detached_images SET data=? WHERE id=?').run(JSON.stringify(c.before),c.id);for(const p of plan.sources)library.putProfile(p);db.prepare('UPDATE profile_merges SET data=? WHERE id=?').run(JSON.stringify({...plan,undone:true}),plan.id);db.exec('COMMIT');}catch(error){db.exec('ROLLBACK');throw error;}return {restored:plan.sources.length,targetId:plan.merged.id};
}
