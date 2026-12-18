import sharp from 'sharp';
export const TEXTURE_VERSION='texture-lbp-v1';
// Appearance statistics, not artist identity: contrast, line density, local texture at two scales.
export function describeGray(data,width,height) {
 const tone=Array(16).fill(0),gradient=Array(12).fill(0),texture=Array(10).fill(0);
 let count=0;
 for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
  const at=y*width+x,v=data[at];tone[Math.min(15,v>>4)]++;
  const dx=data[at+1]-data[at-1],dy=data[at+width]-data[at-width],m=Math.hypot(dx,dy)/360;
  gradient[Math.min(11,Math.floor(m*12))]++;
  const offsets=[-width-1,-width,-width+1,1,width+1,width,width-1,-1];
  const bits=offsets.map(o=>Number(data[at+o]>=v));let transitions=0;
  for(let i=0;i<8;i++)transitions+=Number(bits[i]!==bits[(i+1)%8]);
  texture[transitions<=2?bits.reduce((a,b)=>a+b,0):9]++;count++;
 }
 return [tone,gradient,texture].map(hist=>hist.map(value=>value/(count||1)));
}
export async function styleFeatures(file) {
 const scales=[];
 for(const size of [192,96]){
  const {data,info}=await sharp(file).rotate().flatten({background:'#fff'}).resize(size,size,{fit:'fill'}).grayscale().raw().toBuffer({resolveWithObject:true});
  scales.push(...describeGray(data,info.width,info.height));
 }
 return {version:TEXTURE_VERSION,scales};
}
export function textureSimilarity(a,b) {
 if(a?.version!==TEXTURE_VERSION||b?.version!==TEXTURE_VERSION||a.scales?.length!==6||b.scales?.length!==6)return null;
 // Histogram intersection avoids a high cosine baseline for mostly flat images.
 return a.scales.reduce((sum,hist,index)=>sum+hist.reduce((n,value,i)=>n+Math.min(value,b.scales[index][i]??0),0),0)/6;
}
