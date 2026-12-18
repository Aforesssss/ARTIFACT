import {characterKey} from '../electron/character-names.mjs';

// Search scores depend on visible visual features. Local filters use the
// latest artwork data when displaying the results, independently of this key.
export function visualInputKey(items){
  const inputs=[];
  for(const item of items){
    if(!item.private&&item.hasVisual){
      inputs.push(JSON.stringify([item.id,item.mtime,item.bytes,item.visualStamp,item.visualVersion,item.hasTexture]));
    }
  }
  return inputs.sort().join('\n');
}

export function styleReviewKey(profile,byId){
  if(!profile)return '';
  const positive=profile.positiveIds||[];
  const samples=positive.map(id=>{
    const item=byId.get(id);
    return item?[id,item.mtime,item.bytes,Boolean(item.private)]:[id];
  });
  // Profile ranking also excludes items with an explicit rejection of its name.
  const rejected=[];
  const name=characterKey(profile.name);
  for(const [id,item] of byId){
    if(!item.private&&item.hasVisual&&item.rejectedCharacters?.some(value=>characterKey(value)===name))rejected.push(id);
  }
  return JSON.stringify([profile.id,profile.at,name,profile.strictness,profile.version,
    profile.needsRetrain,profile.negativeIds,samples,rejected.sort()]);
}
