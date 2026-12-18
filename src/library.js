import {hairAffinity,hairColors,normalizeHairTag} from '../electron/hair-colors.mjs';
export function imageColor(image) {
  const canvas = document.createElement('canvas'); canvas.width = 48; canvas.height = 48;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, 48, 48);
  const pixels = context.getImageData(0,0,48,48).data, counts = {};
  for (let i=0; i<pixels.length; i+=4) {
    if (pixels[i+3] < 128) continue;
    const r=pixels[i], g=pixels[i+1], b=pixels[i+2], max=Math.max(r,g,b), min=Math.min(r,g,b), delta=max-min;
    let color;
    if(max<45) color='black';
    else if(delta<25) color=max>190?'white':'gray';
    else {
      let hue=max===r?((g-b)/delta)%6:max===g?(b-r)/delta+2:(r-g)/delta+4;
      hue=(hue*60+360)%360;
      color=hue<15||hue>=345?'red':hue<45?'orange':hue<70?'yellow':hue<165?'green':hue<255?'blue':hue<290?'purple':'pink';
    }
    counts[color]=(counts[color]||0)+1;
  }
  return Object.entries(counts).sort((a,b)=>b[1]-a[1])[0]?.[0] || 'gray';
}
import {characterNames,characterKey} from './characters.js';
import {matchesQuery,queryTerms} from './search-query.mjs';
export function artworkCharacters(art) {return characterNames(art);}
export function sameCharacter(reference,candidate) {const expected=artworkCharacters(reference),actual=artworkCharacters(candidate);return !expected.length||expected.some(name=>actual.includes(name));}
export function artworkTags(art) { return [...new Set([...(art.tags||[]),...artworkCharacters(art),...(art.autoTags||[]).filter(tag=>!(art.rejectedTags||[]).includes(tag))])]; }
export function selectArtworks(artworks, filters) {
  const { activeNav = 'Library', category = 'All', style = 'All', search = '', colorFilter = '', colorShare=.12, orientation = 'All', resolution = 'All', rating = 0, contentType = 'All', contentRating='All', collectionId='', characterFilter='', sort = 'Recently Added' } = filters;
  const query = queryTerms(search);
  const items = artworks.filter(art => {
    const tags=style!=='All'&&!art.styles?artworkTags(art):[];
    if (activeNav === 'Private' ? !art.private : art.private) return false;
    if (activeNav === 'Favorites' && !art.favorite) return false;
    if(characterFilter==='__unnamed__'?artworkCharacters(art).length:characterFilter&&!artworkCharacters(art).includes(characterKey(characterFilter)))return false;
    if(collectionId && !(art.collectionIds||[]).includes(collectionId))return false;
    if (category !== 'All' && art.category !== category && !(category==='Illustration' && ['Anime','Concept Art','Comics'].includes(art.category))) return false;
    const styles=art.styles ?? tags.map(tag=>tag.toLowerCase());
    if (style !== 'All' && !styles.includes(style.toLowerCase())) return false;
    if (query.length && !matchesQuery(art,query)) return false;
    if (colorFilter && (art.palette ? !(art.palette.some(color=>color.color===colorFilter && color.share>=colorShare)) : art.color!==colorFilter)) return false;
    const shape = art.width === art.height ? 'Square' : art.width > art.height ? 'Landscape' : 'Portrait';
    if (orientation === '9:16' ? Math.abs(art.width/art.height-9/16)> .012 : orientation !== 'All' && shape !== orientation) return false;
    // Resolution bands use the longer edge, also for portrait images.
    const edge = Math.max(art.width, art.height);
    const band = edge >= 3840 ? '4K+' : edge >= 2560 ? '2K' : edge >= 1920 ? '1080p' : edge >= 1280 ? '720p' : '< 720p';
    if (resolution !== 'All' && resolution !== band) return false;
    if (contentType !== 'All' && art.format !== contentType) return false;
    if (contentRating !== 'All' && (art.contentRating||'Unrated') !== contentRating) return false;
    return !rating || art.rating >= rating;
  });
  if(sort==='Relevance')return items;
  return items.sort((a,b) => sort === 'Name' ? a.name.localeCompare(b.name) : sort === 'Resolution' ? b.width*b.height-a.width*a.height : sort === 'File Size' ? (b.bytes || 0)-(a.bytes || 0) : (b.addedAt || 0)-(a.addedAt || 0));
}

export function discoverArtworks(items,mode,anchor,seed=new Date().toISOString().slice(0,10)) {
  const visible=items.filter(item=>!item.private);
  if(mode==='Unanalyzed')return visible.filter(item=>!item.ai && !item.demo);
  if(mode!=='Similar')return [];
  if(!anchor||anchor.private)return [];
  const tags=new Set(artworkTags(anchor));
  return visible.filter(item=>item.id!==anchor.id).map(item=>{const other=new Set(artworkTags(item));const common=[...other].filter(tag=>tags.has(tag)).length;return {item,score:common/(tags.size+other.size-common||1)};}).filter(item=>item.score>0).sort((a,b)=>b.score-a.score).slice(0,48).map(item=>item.item);
}

export function sameHair(reference,candidate) {
  return hairAffinity(artworkHair(reference),artworkHair(candidate))>=.97;
}
export function artworkHair(art) {
  return hairColors(artworkTags(art));
}
export function tagMatches(items,references,{minScore=.3,limit=24,matchHair=true,matchCharacter=false}={}) {
  const visible=items.filter(item=>!item.private), refs=references.filter(item=>item&&!item.private);
  if(!refs.length)return [];
  const searchTags=item=>new Set(artworkTags(item).map(normalizeHairTag));
  const records=visible.map(item=>{
    const tags=searchTags(item);
    return {item,tags,names:artworkCharacters(item),hair:matchHair?hairColors(tags):null};
  });
  const frequencies=new Map();
  for(const record of records)for(const tag of record.tags)frequencies.set(tag,(frequencies.get(tag)||0)+1);
  const named=new Set(refs.flatMap(artworkCharacters));
  const weight=tag=>(named.has(tag)?8:1)*(1+Math.log((visible.length+1)/((frequencies.get(tag)||0)+1)));
  const weights=new Map();for(const tag of new Set([...frequencies.keys(),...refs.flatMap(ref=>[...searchTags(ref)])]))weights.set(tag,weight(tag));
  const prepared=refs.map(ref=>{
    const tags=searchTags(ref);
    return {tags,names:artworkCharacters(ref),hair:matchHair?hairColors(tags):null,
      total:[...tags].reduce((sum,tag)=>sum+weights.get(tag),0)};
  });
  const refIds=new Set(refs.map(ref=>ref.id));
  const scores=records.filter(({item})=>!refIds.has(item.id)).map(({item,tags:other,names,hair})=>{
    const perRef=prepared.map(ref=>{
      if(matchCharacter&&ref.names.length&&!ref.names.some(name=>names.includes(name)))return 0;
      const tags=ref.tags;
      let common=0,total=ref.total;for(const tag of tags)if(other.has(tag))common+=weights.get(tag);
      for(const tag of other)if(!tags.has(tag))total+=weights.get(tag);
      return common/(total||1)*(matchHair?hairAffinity(ref.hair,hair):1);
    });
    // Multiple samples must agree; one good match cannot conceal unrelated samples.
    return {id:item.id,score:perRef.reduce((sum,score)=>sum+score,0)/perRef.length};
  });
  return scores.filter(item=>item.score>=minScore&&item.score>0).sort((a,b)=>b.score-a.score).slice(0,limit);
}

export function layoutArtworks(items, width, count, compact = false, gap = 9) {
  const cardWidth = Math.max(1, (width-gap*(count-1))/count), heights = Array(count).fill(0);
  const positions = items.map(item => {
    const column = heights.indexOf(Math.min(...heights));
    const height = compact ? cardWidth*.78 : cardWidth/(item.tileRatio || item.width/item.height || 1);
    const position = { item, left: column*(cardWidth+gap), top: heights[column], width: cardWidth, height };
    heights[column] += height+gap;
    return position;
  });
  return { positions, height: Math.max(0, ...heights)-gap };
}

