import {isVector,unitVector as unit} from './visual-vectors.mjs';
import {randomUUID} from 'node:crypto';
import {fitExamples} from './example-learner.mjs';
import {characterKey,characterNames} from './character-names.mjs';
import {characterCandidates} from './character-search.mjs';
import {MAX_POSITIVE_EXAMPLES} from './profile-limits.mjs';
export const PROFILE_VERSION='local-examples-ridge-v1';
export const CHARACTER_CALIBRATION_VERSION=4;
export const characterProfileNeedsRefresh=profile=>profile.kind==='character'&&!(profile.calibrationVersion>=CHARACTER_CALIBRATION_VERSION);
export const profileMayAutoAssign=profile=>profile.kind==='character'&&!characterProfileNeedsRefresh(profile)&&!profile.needsRetrain&&profile.quality?.autoReady;
const dot=(a,b)=>a.reduce((sum,value,index)=>sum+value*(b[index]||0),0);
const mean=rows=>rows[0].map((_,index)=>rows.reduce((sum,row)=>sum+row[index],0)/rows.length);
const quantile=(values,q)=>{const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.floor((sorted.length-1)*q)]??0;};
const tags=item=>[...new Set([...(item.tags||[]),...(item.autoTags||[])].filter(tag=>!(item.rejectedTags||[]).includes(tag)))];
const trait=tag=>/hair|eyes|eyewear|glasses|horns|hair ornament|hairclip|mole|tattoo|animal ears/.test(tag);
const current=item=>!item.private&&item.visual?.version==='clip-style-v1'&&item.visual?.mtime===item.mtime&&isVector(item.visual.color)&&isVector(item.visual.gray);
function feature(item,context,kind){
 if(!current(item)||item.visual.color.length!==context.dim||item.visual.gray.length!==context.dim)return null;
 const color=unit(item.visual.color),gray=unit(item.visual.gray);
 if(kind==='character'){
  const centeredColor=context.colorMean?unit(color.map((value,index)=>value-context.colorMean[index])):color;
  const evidence=new Set(tags(item)),scale=Math.sqrt(.15/Math.max(1,context.traits.length));
  return unit([...centeredColor.map(value=>value*Math.sqrt(.75)),...gray.map(value=>value*Math.sqrt(.10)),...context.traits.map(tag=>evidence.has(tag)?scale:0)]);
 }
 if(item.visual.texture?.version!=='texture-lbp-v1')return null;
 const centered=unit(gray.map((value,index)=>value-context.grayMean[index]));
 const texture=item.visual.texture.scales.flatMap(hist=>Array.from(hist,value=>Math.sqrt(Math.max(0,value))*Math.sqrt(.30/6)));
 return unit([...centered.map(value=>value*Math.sqrt(.60)),...color.map(value=>value*Math.sqrt(.10)),...texture]);
}
export function trainProfile(items,{id,kind,name,positiveIds,negativeIds=[],auto=false,strictness=90,excludeOtherCharacters=true}){
 if(!['character','style'].includes(kind))throw Error('Неверный тип набора');
 const clean=kind==='character'?characterKey(name):String(name||'').trim();if(!clean||clean.length>100)throw Error('Укажите имя набора');
 const ids=[...new Set(positiveIds||[])];if(ids.length<3||ids.length>MAX_POSITIVE_EXAMPLES)throw Error(`Выберите от 3 до ${MAX_POSITIVE_EXAMPLES} образцов; для автоимён нужно минимум 5`);
 if(!Array.isArray(negativeIds)||negativeIds.length>2000)throw Error('Можно сохранить до 2000 отклонённых примеров');
 const visible=items.filter(current),positive=ids.map(id=>visible.find(item=>item.id===id));if(positive.some(item=>!item))throw Error('Образец недоступен или не подготовлены визуальные признаки');
 const dim=positive[0].visual.color.length;
 const compatible=visible.filter(item=>item.visual.color.length===dim&&item.visual.gray.length===dim);
 const context={dim,traits:[...new Set(positive.flatMap(tags).filter(trait))].slice(0,48)};
 if(compatible.length){
  if(kind==='character')context.colorMean=mean(compatible.map(item=>unit(item.visual.color)));
  else context.grayMean=mean(compatible.map(item=>unit(item.visual.gray)));
 }
 const rows=positive.map(item=>feature(item,context,kind));if(rows.some(row=>!row))throw Error('Сначала подготовьте текстуру и визуальные признаки образцов');
 const explicit=new Set(negativeIds.filter(id=>!ids.includes(id)));
 // Never teach from another profile's predictions. Reviewed identities override WD evidence.
 const known=item=>(item.manualCharacters||[]).map(characterKey);
 const negative=visible.filter(item=>!ids.includes(item.id)&&(explicit.has(item.id)||kind==='character'&&known(item).length&&!known(item).includes(clean))).map(item=>({item,row:feature(item,context,kind)})).filter(entry=>entry.row);
 const positiveCenter=unit(mean(rows));
 // Keep all rejections for retrieval; bound the fit to the hardest 160 negatives.
 negative.sort((a,b)=>Number(explicit.has(b.item.id))-Number(explicit.has(a.item.id))||dot(b.row,positiveCenter)-dot(a.row,positiveCenter));
 const used=negative.slice(0,160),negativeRows=used.map(entry=>entry.row);
 const labels=[...rows.map(()=>1),...negativeRows.map(()=>-1)];
 // Balance class mass without making a large pool of duplicate negatives erase
 // a small positive set. Preserve these fixed weights during LOO calibration.
 const negativeWeight=Math.min(1,rows.length/Math.max(1,negativeRows.length));
 const weights=kind==='character'?labels.map(label=>label===1?1:negativeWeight):null;
 const fit=fitExamples([...rows,...negativeRows],labels,.15,weights);
 const loo=fit.loo.slice(0,rows.length),negativeScores=fit.loo.slice(rows.length),positiveScores=fit.predictions.slice(0,rows.length);
 const floor=negativeScores.length?Math.max(...negativeScores):0;
 const threshold=Math.max(floor+.08,quantile(loo,.10)-.06,.2);
 const margin=quantile(loo,.10)-floor,coverage=loo.filter(score=>score>=threshold).length/loo.length;
 // A diverse class may have a separable subset. Allow only that subset, above
 // EVERY held-out negative, with at least half the held-out positives passing.
 const separated=loo.filter(score=>score>=threshold).length;
 const autoReady=kind==='character'&&rows.length>=5&&negativeRows.length>=5&&separated>=Math.max(3,Math.ceil(rows.length/2));
 const reviewPositiveIds=ids.filter((_,index)=>loo[index]<threshold);
 const conflicts=rows.map((row,index)=>{const near=used.map(entry=>({id:entry.item.id,similarity:dot(row,entry.row)})).sort((a,b)=>b.similarity-a.similarity)[0];return near?{positiveId:ids[index],negativeId:near.id,similarity:near.similarity}:null;}).filter(pair=>pair&&pair.similarity>.96).slice(0,10);
 const reason=rows.length<5?'Нужно хотя бы 5 подтверждённых образцов.':negativeRows.length<5?'Нужно хотя бы 5 неподходящих примеров для проверки ошибок.':!autoReady?`При проверке без подсказки уверенно отделяются ${separated} из ${rows.length} образцов. Проверьте спорные образцы и ближайшие отклонения.`:`Уверенно отделяются ${separated} из ${rows.length} образцов. Автоимя получают только совпадения выше всех проверочных отклонений.`;
 return {id,version:PROFILE_VERSION,calibrationVersion:kind==='character'?CHARACTER_CALIBRATION_VERSION:3,kind,name:clean,positiveIds:ids,negativeIds:[...explicit],auto:kind==='character'&&auto,excludeOtherCharacters:excludeOtherCharacters!==false,strictness:Math.max(80,Math.min(98,Number(strictness)||90)),at:Date.now(),snapshots:positive.map(item=>({id:item.id,mtime:item.mtime,bytes:item.bytes})),context,model:{w:fit.w,bias:fit.bias,threshold,baseline:negativeRows.length?-1:0,target:positiveScores.reduce((a,b)=>a+b,0)/positiveScores.length},quality:{positives:rows.length,negatives:negativeRows.length,explicitNegatives:used.filter(entry=>explicit.has(entry.item.id)).length,margin,coverage,separated,autoReady,reason,reviewPositiveIds,conflicts}};
}
export function profileHealth(profile,items){
 const byId=new Map(items.map(item=>[item.id,item]));
 const unavailable=profile.positiveIds.filter(id=>!byId.has(id)||byId.get(id).private);
 const changed=(profile.snapshots||[]).filter(snapshot=>{const item=byId.get(snapshot.id);return item&&!item.private&&(item.mtime!==snapshot.mtime||item.bytes!==snapshot.bytes);}).map(s=>s.id);
 const stale=unavailable.length+changed.length;
 return {unavailable,changed,stale,warning:stale?`Недоступных образцов: ${unavailable.length}; изменённых: ${changed.length}. Поиск использует оставшиеся примеры. Обновите набор для автоимён.`:''};
}
export function rankProfile(profile,items,{includeKnown=false,onlyIds=null}={}){
 if(profile.version!==PROFILE_VERSION)throw Error('Обновите набор образцов');
 if(!profile.model||!profile.context)return [];
 const byId=new Map(items.map(item=>[item.id,item]));
 if(profile.snapshots.some(snapshot=>{const item=byId.get(snapshot.id);return !item||item.private||item.mtime!==snapshot.mtime||item.bytes!==snapshot.bytes;}))throw Error('Образец изменился или удалён. Обновите набор.');
 const baseline=profile.model.baseline,target=profile.model.target;
 const strictThreshold=profile.model.threshold+Math.max(0,target-profile.model.threshold)*(profile.strictness-80)/100;
 const allowed=onlyIds?new Set(onlyIds):null;
 return items.filter(item=>(!allowed||allowed.has(item.id))&&!profile.positiveIds.includes(item.id)&&!profile.negativeIds.includes(item.id)&&!(item.rejectedCharacters||[]).map(characterKey).includes(characterKey(profile.name))&&(includeKnown||profile.kind!=='character'||!characterNames(item).includes(characterKey(profile.name)))).flatMap(item=>{
  const row=feature(item,profile.context,profile.kind);if(!row)return [];
  const raw=dot(row,profile.model.w)+(profile.model.bias||0),score=Math.max(0,Math.min(1,(raw-baseline)/Math.max(.001,target-baseline)));
  return [{id:item.id,score,strong:raw>=strictThreshold,raw}];
 }).filter(item=>item.score>=.25&&(!profile.calibrationVersion||item.raw>=Math.max(0,profile.model.threshold-.45))).sort((a,b)=>b.score-a.score);
}
// Review is deliberately broader than automatic naming. Recall from every
// confirmed example supplements the classifier, without changing strong gates.
export function reviewProfile(profile,items,{excludeOtherCharacters=profile.excludeOtherCharacters!==false}={}){
 const byId=new Map(items.map(item=>[item.id,item]));
 const eligibleIdentity=item=>!excludeOtherCharacters||!characterNames(item).length;
 const health=profileHealth(profile,items);
 const ranked=(health.stale?[]:rankProfile(profile,items)).filter(match=>profile.kind!=='character'||eligibleIdentity(byId.get(match.id)));if(profile.kind!=='character')return ranked;
 const refs=profile.positiveIds.map(id=>byId.get(id)).filter(item=>item&&!item.private&&!health.changed.includes(item.id));
 if(!refs.length)return ranked;
 const blocked=new Set([...profile.positiveIds,...profile.negativeIds]);
 const eligible=items.filter(item=>!blocked.has(item.id)&&!(item.rejectedCharacters||[]).map(characterKey).includes(characterKey(profile.name))&&!characterNames(item).includes(characterKey(profile.name))&&eligibleIdentity(item));
 const recalled=characterCandidates(eligible,refs[0],Infinity,refs);
 const matches=new Map(ranked.map(match=>[match.id,{...match,source:'classifier'}]));
 for(const match of recalled){const item=byId.get(match.id);if(blocked.has(match.id)||characterNames(item).includes(characterKey(profile.name)))continue;const previous=matches.get(match.id);if(previous)previous.score=Math.max(previous.score,match.score);else matches.set(match.id,{...match,strong:false,source:'examples'});}
 return [...matches.values()].sort((a,b)=>Number(b.strong)-Number(a.strong)||b.score-a.score);
}
export function applyProfile(library,profile,onlyIds=null,preparedRanks=null){
 if(profile.kind!=='character')return {assigned:0,review:0,message:'Набор рисовки используется для поиска'};
 const ranks=preparedRanks??rankProfile(profile,library.list(),{onlyIds});
 const strong=ranks.filter(match=>match.strong),run=randomUUID(),assignedIds=[];
 const autoReady=Boolean(profileMayAutoAssign(profile));
 if(autoReady){library.db.exec('BEGIN IMMEDIATE');try{for(const match of strong){const item=library.get(match.id);if(!item||item.private||item.manualCharacters!==undefined||characterNames(item).length||(item.rejectedCharacters||[]).map(characterKey).includes(characterKey(profile.name)))continue;library.put({...item,profileCharacters:[...(item.profileCharacters||[]).filter(label=>label.profileId!==profile.id),{name:profile.name,profileId:profile.id,run,score:match.score,mtime:item.mtime,bytes:item.bytes}]});assignedIds.push(match.id);}library.putProfile({...profile,lastRun:{id:run,at:Date.now(),assignedIds}});library.db.exec('COMMIT');}catch(error){library.db.exec('ROLLBACK');throw error;}}
 return {assigned:assignedIds.length,assignedIds,review:ranks.length-assignedIds.length,autoReady,run};
}
export function undoProfile(library,id){let removed=0;library.db.exec('BEGIN IMMEDIATE');try{for(const item of library.list()){const next=(item.profileCharacters||[]).filter(label=>label.profileId!==id);if(next.length!==(item.profileCharacters||[]).length){library.put({...item,profileCharacters:next});removed++;}}const profile=library.profile(id);if(profile)library.putProfile({...profile,auto:false});library.db.exec('COMMIT');}catch(error){library.db.exec('ROLLBACK');throw error;}return {removed};}
export function publicProfile(profile){const {model,context,snapshots,...view}=profile;const requiresRefresh=characterProfileNeedsRefresh(profile);return {...view,requiresRefresh,...(requiresRefresh||profile.needsRetrain?{quality:{...view.quality,autoReady:false,reason:profile.duplicateSamplesMoved?'Образцы перенесены с копий. Обновите набор перед автоназначением.':profile.merge?'Наборы объединены. Проверьте образцы и обновите набор перед автоназначением.':requiresRefresh?'Доступна новая калибровка. Подбор работает, автоимена требуют явного обновления набора.':'Добавлены новые отклонения. Обновите набор перед автоназначением.'}}:{})};}

export function assignedProfile(library,id){const profile=library.profile(id);if(!profile)return [];return library.list().filter(item=>!item.private&&item.manualCharacters===undefined).flatMap(item=>(item.profileCharacters||[]).filter(label=>label.profileId===id&&label.mtime===item.mtime&&label.bytes===item.bytes).map(label=>({id:item.id,score:label.score,run:label.run,new:label.run===profile.lastRun?.id})));}

export function rejectProfile(library,id,ids){
 const profile=library.profile(id);if(!profile||profile.kind!=='character')throw Error('Набор персонажа не найден');
 const unique=[...new Set(ids)];if(!unique.length||unique.length>40)throw Error('Выберите от 1 до 40 назначений');
 if(unique.some(key=>profile.positiveIds.includes(key)))throw Error('Подтверждённый образец сначала уберите из набора');
 const active=new Set(assignedProfile(library,id).map(match=>match.id));if(unique.some(key=>!active.has(key)))throw Error('Назначение уже изменено. Обновите список.');
 const negativeIds=[...new Set([...profile.negativeIds,...unique])];if(negativeIds.length>2000)throw Error('Слишком много отклонённых примеров');
 library.db.exec('BEGIN IMMEDIATE');try{for(const key of unique){const item=library.get(key);library.put({...item,profileCharacters:(item.profileCharacters||[]).filter(label=>label.profileId!==id)});}library.putProfile({...profile,negativeIds,auto:false,needsRetrain:true});library.db.exec('COMMIT');}catch(error){library.db.exec('ROLLBACK');throw error;}
 return {removed:unique.length,profile:publicProfile(library.profile(id)),assignedMatches:assignedProfile(library,id)};
}

export function prepareProfile(items,profiles,input){
 const name=input.kind==='character'?characterKey(input.name):String(input.name||'').trim();
 const previous=profiles.find(profile=>profile.id===input.id)||profiles.find(p=>p.kind===input.kind&&(input.kind==='character'?characterKey(p.name):p.name)===name);
 if(previous&&previous.kind!==input.kind)throw Error('Персонаж и рисовка — разные наборы. Создайте новый набор.');
 const available=new Set(items.filter(item=>!item.private).map(item=>item.id));
 const positiveIds=input.positiveIds.filter(id=>available.has(id));
 const profile=trainProfile(items,{...input,positiveIds,negativeIds:(input.negativeIds||[]).filter(id=>available.has(id)),id:previous?.id||randomUUID()});
 profile.removedSamples=input.positiveIds.length-positiveIds.length;
 const clearLabelIds=previous?items.filter(item=>item.profileCharacters?.some(label=>label.profileId===previous.id)).map(item=>item.id):[];
 return {profile,clearLabelIds};
}

export function persistProfile(library,input,prepared){
 const {profile,clearLabelIds}=prepared??prepareProfile(library.list(),library.profiles(),input);
 library.db.exec('BEGIN IMMEDIATE');try{
  for(const id of clearLabelIds){const item=library.get(id);if(item)library.put({...item,profileCharacters:(item.profileCharacters||[]).filter(label=>label.profileId!==profile.id)});}
  if(profile.kind==='character')for(const id of profile.negativeIds){const item=library.get(id);if(!item)continue;const rejectedCharacters=[...new Set([...(item.rejectedCharacters||[]).map(characterKey),profile.name])],manualCharacters=item.manualCharacters?.map(characterKey).filter(name=>name!==profile.name);library.put({...item,rejectedCharacters,...(manualCharacters!==undefined?{manualCharacters}:{})});}
  if(profile.kind==='character')for(const id of profile.positiveIds){const item=library.get(id);library.put({...item,rejectedCharacters:(item.rejectedCharacters||[]).filter(name=>characterKey(name)!==profile.name)});}
  if(profile.kind==='character')for(const id of profile.positiveIds){const item=library.get(id);library.edit(id,{characters:[...new Set([...(item.manualCharacters??item.characters??[]),profile.name])]});}
  library.putProfile(profile);library.db.exec('COMMIT');
 }catch(error){library.db.exec('ROLLBACK');throw error;}return profile;
}
