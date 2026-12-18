import {isVector,unitVector as unit,dotVector as dot} from './visual-vectors.mjs';
import {randomUUID} from 'node:crypto';import {fitExamples} from './example-learner.mjs';
export const TASTE_VERSION='local-preference-v1';
const mean=rows=>rows[0].map((_,i)=>rows.reduce((s,r)=>s+r[i],0)/rows.length);
export const tasteReady=item=>!!item&&!item.private&&item.visual?.version==='clip-style-v1'&&item.visual.mtime===item.mtime&&isVector(item.visual.color)&&item.visual.color.length>0&&item.visual.color.every(Number.isFinite)&&isVector(item.visual.gray)&&item.visual.gray.length===item.visual.color.length&&item.visual.gray.every(Number.isFinite)&&item.visual.texture?.version==='texture-lbp-v1'&&item.visual.texture.scales?.length===6&&item.visual.texture.scales.every(row=>isVector(row)&&row.length>0&&row.every(value=>Number.isFinite(value)&&value>=0));
function feature(item,context){if(!tasteReady(item)||item.visual.color.length!==context.dim)return null;const texture=item.visual.texture.scales;if(texture.some((row,i)=>row.length!==context.textureDims[i]))return null;return unit([...unit(unit(item.visual.color).map((v,i)=>v-context.colorMean[i])).map(x=>x*Math.sqrt(.35)),...unit(unit(item.visual.gray).map((v,i)=>v-context.grayMean[i])).map(x=>x*Math.sqrt(.45)),...texture.flatMap(row=>Array.from(row,x=>Math.sqrt(Math.max(0,x))*Math.sqrt(.2/6)))]);}
export function trainTaste(items,{id,name,positiveIds,negativeIds}){
 const title=String(name||'Мой отбор').trim().slice(0,100),positive=[...new Set(positiveIds||[])],negative=[...new Set(negativeIds||[])];
 if(!title||positive.length<3||negative.length<3||positive.length>100||negative.length>100)throw Error('Нужно от 3 до 100 примеров «Оставить» и «На очистку»');
 if(positive.some(key=>negative.includes(key)))throw Error('Один арт не может одновременно быть в обеих группах');
 const byId=new Map(items.map(i=>[i.id,i])),samples=[...positive,...negative].map(key=>byId.get(key));if(samples.some(item=>!item||!tasteReady(item)))throw Error('Для всех примеров подготовьте визуальные признаки и текстуру');
 const ready=items.filter(tasteReady),context={dim:samples[0].visual.color.length,textureDims:samples[0].visual.texture.scales.map(row=>row.length),colorMean:mean(ready.filter(i=>i.visual.color.length===samples[0].visual.color.length).map(i=>unit(i.visual.color))),grayMean:mean(ready.filter(i=>i.visual.gray.length===samples[0].visual.gray.length).map(i=>unit(i.visual.gray)))};
 const rows=samples.map(item=>feature(item,context));if(rows.some(row=>!row))throw Error('Несовместимые признаки примеров');
 const labels=[...positive.map(()=>1),...negative.map(()=>-1)],fit=fitExamples(rows,labels),separated=fit.loo.filter((score,i)=>score*labels[i]>0).length;
 const pos=fit.predictions.slice(0,positive.length).reduce((s,x)=>s+x,0)/positive.length,neg=fit.predictions.slice(positive.length).reduce((s,x)=>s+x,0)/negative.length;
 return {id:id||randomUUID(),name:title,version:TASTE_VERSION,positiveIds:positive,negativeIds:negative,at:Date.now(),context,model:{w:fit.w,bias:fit.bias,pos,neg},snapshots:samples.map(item=>({id:item.id,mtime:item.mtime,bytes:item.bytes})),quality:{samples:samples.length,separated,needsMore:separated/samples.length<.75},referenceVectors:samples.map(item=>unit(item.visual.gray))};
}
export function rankTaste(profile,items,samples,{direction='cleanup',minimum=65,protectFavorites=true,contentRating='All'}={}){
 if(profile.version!==TASTE_VERSION)throw Error('Обновите набор отбора');
 const all=new Map([...items,...samples].map(item=>[item.id,item]));if(profile.snapshots.some(s=>{const item=all.get(s.id);return !item||item.private||item.mtime!==s.mtime||item.bytes!==s.bytes;}))throw Error('Пример изменился или удалён. Обновите набор.');
 if(profile.model.pos-profile.model.neg<.05)return [];
 const blocked=new Set([...profile.positiveIds,...profile.negativeIds]);
 return items.filter(item=>!blocked.has(item.id)&&!item.private&&(!protectFavorites||!item.favorite&&!(item.rating>=4))&&(contentRating==='All'||item.contentRating===contentRating)).flatMap(item=>{const row=feature(item,profile.context);if(!row)return [];const gray=unit(item.visual.gray);if(!profile.referenceVectors.some(vector=>dot(vector,gray)>=.65))return [];const raw=dot(row,profile.model.w)+profile.model.bias,preference=Math.max(0,Math.min(1,(raw-profile.model.neg)/Math.max(.001,profile.model.pos-profile.model.neg)));return [{id:item.id,score:direction==='keep'?preference:1-preference,preference}];}).filter(match=>match.score>=Math.max(0,Math.min(100,Number(minimum)||0))/100).sort((a,b)=>b.score-a.score);
}
export function publicTaste(profile){const {model,context,snapshots,referenceVectors,...view}=profile;return view;}
export function saveTaste(library,input){const previous=input.id?library.tasteProfile(input.id):null;if(input.id&&!previous)throw Error('Набор отбора не найден');const profile=trainTaste([...library.list(),...library.tasteSamples()],{...input,id:previous?.id});library.putTasteProfile(profile);return profile;}
