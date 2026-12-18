import {isVector} from './visual-vectors.mjs';
import {createHash} from 'node:crypto';
import {characterNames,characterKey} from './character-names.mjs';
import {hairAffinity,hairColors,normalizeHairTag} from './hair-colors.mjs';

const levels={strict:.78,balanced:.67,wide:.56};
const identity=/hair|eyes|eyewear|glasses|horns|hair ornament|hairclip|mole|tattoo|animal ears|pointy ears/;
const eye=/^(red|orange|yellow|green|blue|purple|pink|brown|gray|aqua) eyes$/;
const BLOCK=64;
const dot=(a,b)=>{let sum=0;for(let i=0;i<a.length;i++)sum+=a[i]*b[i];return sum;};

function traits(item){
  const rejected=new Set(item.rejectedTags||[]);
  return new Set([...(item.tags||[]),...(item.autoTags||[])]
    .filter(tag=>identity.test(tag)&&!rejected.has(tag)).map(normalizeHairTag));
}

function prepare(items,references=new Set()){
  const unnamed=[],dimensions=new Map(),counts=new Map();
  let count=0;
  for(const item of items){
    if(item.private)continue;
    const named=characterNames(item).length>0;
    if(!named)unnamed.push(item);
    if(named&&!references.has(item.id))continue;
    const visual=item.visual,vector=visual?.color;
    if(!visual||visual.mtime!==item.mtime||(visual.bytes&&visual.bytes!==item.bytes)||
      !isVector(vector)||vector.length<2||!vector.every(Number.isFinite))continue;
    const norm=Math.hypot(...vector);
    if(!norm)continue;
    const tags=traits(item);
    for(const tag of tags)counts.set(tag,(counts.get(tag)||0)+1);
    if(!dimensions.has(vector.length))dimensions.set(vector.length,[]);
    dimensions.get(vector.length).push({id:item.id,vector,norm,tags,hair:hairColors(tags),
      eyes:[...tags].filter(tag=>eye.test(tag))});
    count++;
  }
  const partitions=[];
  for(const [dim,rows] of dimensions){
    rows.sort((a,b)=>a.id.localeCompare(b.id));
    const color=new Float32Array(rows.length*dim),residual=new Float32Array(color.length);
    const mean=new Float64Array(dim),blocks=Math.ceil(dim/BLOCK);
    const power=new Float64Array(dim);
    const palettes=[],paletteIndices=new Map();
    const colorTail=new Float64Array(rows.length*blocks),residualTail=new Float64Array(colorTail.length);
    for(let i=0;i<rows.length;i++){
      const row=rows[i],start=i*dim;
      const hairKey=[...row.hair].sort().join(',');
      if(!paletteIndices.has(hairKey)){
        paletteIndices.set(hairKey,palettes.length);
        palettes.push(row.hair);
      }
      row.palette=paletteIndices.get(hairKey);
      for(let d=0;d<dim;d++){
        const value=row.vector[d]/row.norm;
        color[start+d]=value;
        mean[d]+=color[start+d]/rows.length;
        power[d]+=value*value;
      }
    }
    const affinity=palettes.map(expected=>palettes.map(actual=>hairAffinity(expected,actual)));
    // Read higher-energy coordinates first to tighten the suffix bounds earlier.
    const order=Array.from({length:dim},(_,d)=>d)
      .sort((a,b)=>power[b]-rows.length*mean[b]**2-(power[a]-rows.length*mean[a]**2));
    for(let i=0;i<rows.length;i++){
      const start=i*dim;
      let squared=0;
      for(let d=0;d<dim;d++){
        const original=order[d],value=rows[i].vector[original]/rows[i].norm-mean[original];
        color[start+d]=rows[i].vector[original]/rows[i].norm;
        residual[start+d]=value;
        squared+=value*value;
      }
      const norm=Math.sqrt(squared)||1;
      for(let d=0;d<dim;d++)residual[start+d]/=norm;
      let colorSquared=0,residualSquared=0;
      for(let d=dim-1;d>=0;d--){
        colorSquared+=color[start+d]**2;
        residualSquared+=residual[start+d]**2;
        if(d%BLOCK===0){
          const tail=i*blocks+Math.floor(d/BLOCK);
          colorTail[tail]=Math.sqrt(colorSquared);
          residualTail[tail]=Math.sqrt(residualSquared);
        }
      }
    }
    partitions.push({dim,rows,color,residual,blocks,colorTail,residualTail,affinity});
  }
  return {unnamed,partitions,count,weights:new Map([...counts].map(([tag,n])=>[tag,1+Math.log(1+count/(1+n))]))};
}

function traitEvidence(a,b,weights){
  let common=0,total=0;
  for(const tag of a.tags){
    const w=weights.get(tag)||1;
    total+=w;
    if(b.tags.has(tag))common+=w;
  }
  for(const tag of b.tags)if(!a.tags.has(tag))total+=weights.get(tag)||1;
  const eyesConflict=a.eyes.length&&b.eyes.length&&!a.eyes.some(tag=>b.tags.has(tag));
  return {common,bonus:.15*common/Math.max(1,total),eyesConflict};
}
const appearance=(raw,residual)=>.50*Math.max(0,(raw-.55)/.45)+.35*residual;

function similarity(partition,i,j,weights,cutoff=0){
  const {dim,rows,color,residual,blocks,colorTail,residualTail,affinity}=partition;
  const a=rows[i],b=rows[j],startA=i*dim,startB=j*dim;
  const hair=affinity[a.palette][b.palette];
  const required=cutoff/hair;
  if(required>1.000001)return 0;
  let raw=0,relative=0;
  const maxBonus=a.tags.size&&b.tags.size ? .15 : 0;
  for(let block=0;block<blocks;block++){
    const end=Math.min(dim,(block+1)*BLOCK);
    for(let d=block*BLOCK;d<end;d++){
      raw+=color[startA+d]*color[startB+d];
      relative+=residual[startA+d]*residual[startB+d];
    }
    if(block+1<blocks&&cutoff){
      const nextA=i*blocks+block+1,nextB=j*blocks+block+1;
      const rawUpper=raw+colorTail[nextA]*colorTail[nextB];
      const relativeUpper=relative+residualTail[nextA]*residualTail[nextB];
      // Cauchy-Schwarz bounds the dot product of each unread suffix.
      // Traits can add at most maxBonus. Penalties can only lower the score.
      if(appearance(rawUpper,rawUpper>.999?Math.max(1,relativeUpper):relativeUpper)+maxBonus+1e-8<required)return 0;
    }
  }
  if(raw>.999)relative=Math.max(1,relative);
  const base=appearance(raw,relative);
  if(base+maxBonus<required)return 0;
  const {common,bonus,eyesConflict}=traitEvidence(a,b,weights);
  const missingEvidence=common?0:.045*Math.max(0,(.96-raw)/.16)+.035*Math.max(0,(.80-relative)/.50);
  return Math.max(0,(base+bonus-missingEvidence-(eyesConflict ? .14 : 0))*hair);
}

function clusterPartition(partition,weights,threshold,level){
  const {rows}=partition;
  const neighbors=rows.map(()=>[]);
  // Every same-dimension pair is considered once. Early exits use only upper
  // bounds, so partitions and pruning cannot drop a pair above the threshold.
  for(let i=0;i<rows.length;i++)for(let j=0;j<i;j++){
    const score=similarity(partition,i,j,weights,threshold);
    if(score<threshold)continue;
    neighbors[i].push({index:j,score});
    neighbors[j].push({index:i,score});
  }
  const order=rows.map((_,i)=>i).sort((a,b)=>neighbors[b].length-neighbors[a].length||a-b);
  const used=new Set(),groups=[];
  for(const anchor of order){
    if(used.has(anchor)||!neighbors[anchor].length)continue;
    const members=[anchor],scores=[];
    const ranked=neighbors[anchor].sort((a,b)=>b.score-a.score||a.index-b.index);
    for(const {index,score} of ranked){
      if(used.has(index))continue;
      const support=members.slice(0,4).map(member=>similarity(partition,member,index,weights));
      const accepted=level==='strict'
        ?support.every(value=>value>=threshold-.035)
        :Math.min(...support)>=threshold-.18&&support.reduce((sum,value)=>sum+value,0)/support.length>=threshold-.05;
      if(!accepted)continue;
      members.push(index);
      scores.push(score);
      if(members.length===60)break;
    }
    if(members.length<2)continue;
    for(const member of members)used.add(member);
    const ids=members.map(index=>rows[index].id);
    const id=createHash('sha256').update([...ids].sort().join('|')).digest('hex').slice(0,16);
    const shared=[...rows[anchor].tags].filter(tag=>members.filter(index=>rows[index].tags.has(tag)).length>=members.length*.6);
    const traits=shared.sort((a,b)=>weights.get(b)-weights.get(a)).slice(0,4);
    groups.push({id,ids,traits,score:Math.min(...scores)});
  }
  return {groups,grouped:used.size,comparisons:rows.length*(rows.length-1)/2};
}

export function clusterUnnamedPacks(items,{level='balanced'}={}){
  const started=performance.now(),threshold=levels[level]??levels.balanced;
  const {unnamed,partitions,count,weights}=prepare(items);
  const groups=[];
  let grouped=0,comparisons=0;
  for(const partition of partitions){
    const result=clusterPartition(partition,weights,threshold,level);
    groups.push(...result.groups);
    grouped+=result.grouped;
    comparisons+=result.comparisons;
  }
  groups.sort((a,b)=>b.ids.length-a.ids.length||b.score-a.score||a.id.localeCompare(b.id));
  return {total:unnamed.length,prepared:count,pending:unnamed.length-count,
    ungrouped:unnamed.length-grouped,groups,comparisons,elapsedMs:Math.round(performance.now()-started),level};
}

export function unnamedPackNeighbors(items,ids){
  const selected=new Set(ids);
  const names=new Set(items.filter(item=>selected.has(item.id)&&!item.private).flatMap(characterNames));
  const {partitions,weights,unnamed}=prepare(items,selected);
  const eligible=new Set(unnamed.filter(item=>!(item.rejectedCharacters||[]).some(name=>names.has(characterKey(name)))).map(item=>item.id));
  const refs=partitions.flatMap(partition=>partition.rows.flatMap(({id},index)=>selected.has(id)?[{id,index,partition}]:[]))
    .sort((a,b)=>a.id.localeCompare(b.id)).slice(0,5);
  const matches=[];
  for(const partition of partitions){
    const localRefs=refs.filter(ref=>ref.partition===partition);
    if(!localRefs.length)continue;
    partition.rows.forEach(({id},i)=>{
      if(selected.has(id)||!eligible.has(id))return;
      const score=Math.max(...localRefs.map(ref=>similarity(partition,i,ref.index,weights,.45)));
      if(score>=.45)matches.push({id,score});
    });
  }
  return matches.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,200);
}
