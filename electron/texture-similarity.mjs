import {isVector} from './visual-vectors.mjs';
export function textureSimilarity(a,b){
 if(a?.version!=='texture-lbp-v1'||b?.version!=='texture-lbp-v1'||a.scales?.length!==6||b.scales?.length!==6||a.scales.some((row,i)=>!isVector(row)||!isVector(b.scales[i])||row.length!==b.scales[i].length))return null;
 return a.scales.reduce((sum,hist,index)=>sum+hist.reduce((n,value,i)=>n+Math.min(value,b.scales[index][i]??0),0),0)/6;
}
