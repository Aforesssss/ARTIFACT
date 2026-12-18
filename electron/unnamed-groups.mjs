import {isVector} from './visual-vectors.mjs';
import {characterNames,characterKey} from './character-names.mjs';
import {hairAffinity,hairColors,normalizeHairTag} from './hair-colors.mjs';
const unit=a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n);};
const dot=(a,b)=>{if(a.length!==b.length)return 0;let sum=0;for(let i=0;i<a.length;i++)sum+=a[i]*b[i];return sum;};
const valid=item=>!item.private&&item.visual?.mtime===item.mtime&&isVector(item.visual?.color);
const traits=item=>new Set([...(item.tags||[]),...(item.autoTags||[])].filter(t=>/hair|eyes|eyewear|glasses|horns|hair ornament|hairclip|mole|tattoo|animal ears/.test(t)&&!(item.rejectedTags||[]).includes(t)).map(normalizeHairTag));
const prepare=item=>{const evidence=traits(item);return {color:unit(item.visual.color),traits:evidence,hair:hairColors(evidence)};};
// Retrieval references may use recognized names; this is never automatic training ground truth.
export function groupUnnamed(items,profiles){
 const byId=new Map(items.map(item=>[item.id,item])),classes=new Map();
 const entry=name=>{name=characterKey(name);if(!classes.has(name))classes.set(name,{name,refs:new Map(),rejected:new Set(),source:'library'});return classes.get(name);};
 for(const profile of profiles.filter(p=>p.kind==='character')){
  const group=entry(profile.name);group.source='profile';
  for(const id of profile.positiveIds){const art=byId.get(id);if(art&&valid(art))group.refs.set(id,{art,priority:3});}
  for(const id of profile.negativeIds)group.rejected.add(id);
 }
 for(const art of items){if(art.private)continue;for(const name of characterNames(art)){const group=entry(name);if(valid(art)&&!group.rejected.has(art.id)&&!group.refs.has(art.id))group.refs.set(art.id,{art,priority:art.manualCharacters!==undefined?2:1});}}
 const ready=[...classes.values()].map(group=>{
  const refs=[...group.refs.values()].sort((a,b)=>b.priority-a.priority),preferred=refs.filter(r=>r.priority>1),pool=preferred.length>=3?preferred:refs;
  const selected=pool.length<=12?pool:Array.from({length:12},(_,i)=>pool[Math.floor(i*(pool.length-1)/11)]);
  return {...group,samples:pool.length,prepared:selected.map(r=>prepare(r.art))};
 });
 const unnamed=items.filter(i=>!i.private&&!characterNames(i).length);
 const groups=new Map(ready.map(g=>[g.name,{name:g.name,source:g.source,samples:g.samples,matches:[],rejectedIds:unnamed.filter(i=>g.rejected.has(i.id)||(i.rejectedCharacters||[]).map(characterKey).includes(g.name)).map(i=>i.id)}]));
 let pending=0,unmatched=0,total=unnamed.length;
 for(const art of unnamed){
  if(!valid(art)){pending++;continue;}
  const candidate=prepare(art),rejected=new Set((art.rejectedCharacters||[]).map(characterKey));
  const hints=new Map((art.ai?.tagger?.characterCandidates||[]).map(h=>[characterKey(h.name),h.score]));
  const scores=ready.filter(g=>g.prepared.length&&!g.rejected.has(art.id)&&!rejected.has(g.name)).map(g=>{
   const values=g.prepared.map(ref=>{
    const common=[...ref.traits].filter(t=>candidate.traits.has(t)).length/Math.max(1,ref.traits.size);
    return (.75*Math.max(0,(dot(candidate.color,ref.color)-.60)/.40)+.25*common)*hairAffinity(ref.hair,candidate.hair);
   }).sort((a,b)=>b-a);
   const score=Math.min(1,.75*(values[0]||0)+.25*(values[1]??values[0]??0)+.1*Math.min(1,(hints.get(g.name)||0)/.85));
   return {name:g.name,score};
  }).sort((a,b)=>b.score-a.score);
  if(!scores.length||scores[0].score<.5){unmatched++;continue;}
  // Do not force an image into one nearest class. The chosen character gets its own ranking.
  for(const match of scores.filter(m=>m.score>=.5)){
   const other=scores.find(m=>m.name!==match.name),margin=match.score-(other?.score||0);
   groups.get(match.name).matches.push({id:art.id,score:match.score,ambiguous:margin<.07,alternative:other?.name,margin});
  }
 }
 return {total,pending,unmatched,groups:[...groups.values()].map(g=>({...g,matches:g.matches.sort((a,b)=>b.score-a.score)})).sort((a,b)=>a.name.localeCompare(b.name))};
}
