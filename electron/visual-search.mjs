import {unitVector as unit, dotVector as dot} from './visual-vectors.mjs';
import {textureSimilarity} from './style-features.mjs';
export const VISUAL_VERSION='clip-style-v1';
export const quantize=vector=>{const scale=Math.max(...vector.map(Math.abs))||1;return vector.map(value=>Math.round(value/scale*127));};
export function findVisualMatches(items,ids,limit=48) {
 const available=items.filter(item=>!item.private&&item.visual?.version===VISUAL_VERSION&&item.visual.mtime===item.mtime);
 const references=available.filter(item=>ids.includes(item.id));if(!references.length)return [];
 const dim=references[0].visual.gray.length;
 const normalized=available.map(item=>({item,gray:unit(item.visual.gray),color:unit(item.visual.color)}));
 const mean=new Array(dim).fill(0);for(const item of normalized)for(let index=0;index<dim;index++)mean[index]+=item.gray[index]/normalized.length;
 // Remove common corpus features (e.g. anime portraits) before comparing residual appearance.
 const centered=vector=>unit(vector.map((value,index)=>value-mean[index]));
 const selected=normalized.filter(entry=>ids.includes(entry.item.id));
 const average=key=>unit(new Array(dim).fill(0).map((_,index)=>selected.reduce((sum,entry)=>sum+entry[key][index],0)/selected.length));
 const gray=average('gray'),color=average('color'),residual=centered(gray);
 return normalized.filter(entry=>!ids.includes(entry.item.id)).map(entry=>{
  const semantic=.60*dot(residual,centered(entry.gray))+.25*dot(gray,entry.gray)+.15*dot(color,entry.color);
  const textures=selected.map(ref=>textureSimilarity(ref.item.visual.texture,entry.item.visual.texture));
  const texture=textures.every(value=>value!==null)?Math.min(...textures):null;
  // Require appearance evidence instead of presenting CLIP content similarity as drawing style.
  return {id:entry.item.id,score:texture===null?semantic:.45*semantic+.55*Math.max(0,(texture-.5)*2),texture,prepared:texture!==null};
 }).sort((a,b)=>b.score-a.score).slice(0,limit);
}
