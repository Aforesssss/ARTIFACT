const families=new Map(Object.entries({
  white:'light',silver:'light',gray:'light',grey:'light',light:'light',
  blonde:'blonde',yellow:'blonde',black:'black',brown:'brown',red:'red',
  orange:'orange',pink:'pink',purple:'purple',blue:'blue',aqua:'aqua',green:'green'
}));
const nearby=['blue purple pink','blue aqua green','brown black','blonde orange red']
  .map(group=>new Set(group.split(' ')));

export function normalizeHairTag(tag){
  const clean=tag.trim().toLowerCase().replaceAll('_',' ');
  if(!clean.endsWith(' hair'))return tag;
  const family=families.get(clean.slice(0,-5));
  return family?family+' hair':tag;
}

export function hairColors(tags){
  const result=new Set();
  for(const tag of tags){
    const normalized=normalizeHairTag(tag);
    if(normalized.endsWith(' hair')){
      const color=families.get(normalized.slice(0,-5));
      if(color)result.add(color);
    }
  }
  return result;
}

// Missing evidence is neutral. Similar hues can vary with the lighting.
export function hairAffinity(expected,actual){
  if(!expected.size||!actual.size)return 1;
  let score=.70;
  for(const color of expected){
    if(actual.has(color))return 1;
    for(const group of nearby){
      if(!group.has(color))continue;
      for(const other of actual)if(group.has(other))score=.97;
    }
  }
  return score;
}
