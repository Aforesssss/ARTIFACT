import {isVector} from './visual-vectors.mjs';
import {randomUUID} from 'node:crypto';import {textureSimilarity} from './texture-similarity.mjs';
const unit=a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n);};
const dot=(a,b)=>{if(a.length!==b.length)return 0;let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s;};
const ready=a=>a&&!a.private&&a.visual?.mtime===a.mtime&&isVector(a.visual?.gray)&&isVector(a.visual?.color);
export function cleanupMatches(items,samples,ids,{minimum=55,protectFavorites=true}={}){
 const byId=new Map([...items,...samples].map(i=>[i.id,i])),refs=[...new Set(ids)].map(id=>byId.get(id)).filter(ready).map(a=>({a,gray:unit(a.visual.gray),color:unit(a.visual.color)}));
 if(!refs.length)return {matches:[],ready:0,unavailable:ids.filter(id=>!byId.has(id)).length,unprepared:ids.filter(id=>byId.has(id)&&!ready(byId.get(id))).length};
 const excluded=new Set(ids),matches=[];
 for(const art of items){if(!ready(art)||excluded.has(art.id)||protectFavorites&&(art.favorite||art.rating>=4))continue;const gray=unit(art.visual.gray),color=unit(art.visual.color);
  let score=0,referenceId=refs[0].a.id;for(const ref of refs){const semantic=Math.max(0,(.6*dot(gray,ref.gray)+.4*dot(color,ref.color)-.55)/.45),texture=textureSimilarity(art.visual.texture,ref.a.visual.texture),candidate=texture===null?semantic:.65*semantic+.35*Math.max(0,(texture-.5)*2);if(candidate>score){score=candidate;referenceId=ref.a.id;}}
  if(score>=Number(minimum)/100)matches.push({id:art.id,score,referenceId});
 }
 return {matches:matches.sort((a,b)=>b.score-a.score),ready:refs.length,unavailable:ids.filter(id=>!byId.has(id)).length,unprepared:ids.filter(id=>byId.has(id)&&!ready(byId.get(id))).length};
}
export function saveCleanup(library,{id,name,referenceIds}){
 const ids=[...new Set(referenceIds||[])];if(!Array.isArray(referenceIds)||ids.length>40||ids.some(id=>typeof id!=='string'))throw Error('Выберите до 40 примеров');
 const title=String(name||'Похожие на выбранные').trim().slice(0,100);if(!title)throw Error('Введите название');
 const previous=library.tasteProfile(id),available=new Map([...library.list(),...library.tasteSamples()].filter(i=>!i.private).map(i=>[i.id,i]));
 const profile={id:previous?.kind==='similarity'?previous.id:randomUUID(),kind:'similarity',version:'cleanup-references-v1',name:title,positiveIds:[],negativeIds:ids.filter(id=>available.has(id)),at:Date.now()};library.putTasteProfile(profile);return profile;
}
