import {characterNames} from './character-names.mjs';
import {hairAffinity,hairColors,normalizeHairTag} from './hair-colors.mjs';
const tags=art=>new Set([...(art.tags||[]),...(art.autoTags||[])].filter(tag=>!(art.rejectedTags||[]).includes(tag)).map(normalizeHairTag));
const identity=tag=>/hair|eyes|eyewear|glasses|horns|hair ornament|hairclip|mole|tattoo|animal ears/.test(tag);
function cosine(a,b){if(!a||!b||a.length!==b.length)return 0;let n=0,x=0,y=0;for(let i=0;i<a.length;i++){n+=a[i]*b[i];x+=a[i]*a[i];y+=b[i]*b[i];}return n/Math.sqrt(x*y||1);}
// Candidate retrieval only. No predicted identity is written to the library.
export function characterCandidates(items,anchor,limit=100,examples=null){
 if(!anchor||anchor.private)return [];
 const nameSet=new Set(characterNames(anchor)),refs=examples?.length?examples.filter(item=>!item.private):[anchor,...items.filter(item=>!item.private&&item.id!==anchor.id&&characterNames(item).some(name=>nameSet.has(name))).slice(0,7)];
 const prepared=refs.map(ref=>{const traits=[...tags(ref)].filter(identity);return {ref,traits,hair:hairColors(traits)};});
 return items.filter(item=>!item.private&&item.id!==anchor.id&&!characterNames(item).some(name=>nameSet.has(name))).map(item=>{
  const other=tags(item),candidateHair=hairColors(other);
  const score=Math.max(...prepared.map(({ref,traits,hair})=>{
   const common=traits.filter(tag=>other.has(tag)).length/(traits.length||1);
   const evidence=ref.visual?.mtime===ref.mtime&&item.visual?.mtime===item.mtime;
   const visual=evidence?Math.max(0,(cosine(ref.visual.color,item.visual.color)-.45)/.55):0;
   return (.6*visual+.4*common)*hairAffinity(hair,candidateHair);
  }));
  return {id:item.id,score,confirmed:false};
 }).filter(item=>item.score>=.35).sort((a,b)=>Number(b.confirmed)-Number(a.confirmed)||b.score-a.score).slice(0,limit);
}

