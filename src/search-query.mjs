import {characterNames,characterSearchTerms} from '../electron/character-names.mjs';
const normalize=text=>String(text??'').toLocaleLowerCase().replaceAll('_',' ').replace(/\s+/g,' ').trim();
const synonyms={
 nature:['outdoors','forest','tree','trees','grass','mountain','lake','scenery','garden','flower','sky'],природа:['outdoors','forest','tree','trees','grass','mountain','lake','scenery','garden','flower','sky'],
 forest:['forest','tree','trees','woods'],лес:['forest','tree','trees','woods'],tree:['tree','trees'],дерево:['tree','trees'],деревья:['tree','trees'],
 city:['city','cityscape','building','buildings','street','urban'],город:['city','cityscape','building','buildings','street','urban'],
 dark:['night','dark','shadow','dim lighting','low light','black background'],темный:['night','dark','shadow','dim lighting','low light','black background'],тёмный:['night','dark','shadow','dim lighting','low light','black background'],
 dragon:['dragon','dragons'],дракон:['dragon','dragons'],пляж:['beach','shore','ocean','sea'],beach:['beach','shore','ocean','sea'],
 red:['red'],красный:['red'],blue:['blue'],синий:['blue'],black:['black'],черный:['black'],чёрный:['black'],white:['white'],белый:['white'],green:['green'],зелёный:['green'],зеленый:['green'],purple:['purple'],фиолетовый:['purple'],pink:['pink'],розовый:['pink'],orange:['orange'],оранжевый:['orange'],yellow:['yellow'],желтый:['yellow'],жёлтый:['yellow'],
};
const colors=new Set(['red','blue','black','white','green','purple','pink','orange','yellow']);
const cache=new WeakMap();
function record(art){
 if(cache.has(art))return cache.get(art);
 const names=characterNames(art),tags=[...new Set([...(art.tags||[]),...(art.autoTags||[])].filter(t=>!(art.rejectedTags||[]).includes(t)))].map(normalize);
 const nameTerms=names.flatMap(characterSearchTerms).map(normalize);
 const result={text:normalize(`${art.name} ${art.file} ${art.format} ${nameTerms.join(' ')} ${tags.join(' ')} ${(art.styles||[]).join(' ')}`),tags,names:nameTerms,palette:art.palette};cache.set(art,result);return result;
}
export function prepareSearchRecord(art){record(art);}
export function queryTerms(query){return [...String(query||'').matchAll(/"([^"]+)"|([^\s"]+)/g)].map(m=>normalize(m[1]||m[2])).filter(t=>!['персонаж','character'].includes(t));}
export function matchesQuery(art,query){
 const terms=Array.isArray(query)?query:queryTerms(query);if(!terms.length)return true;
 const data=record(art);
 return terms.every(term=>{
  const alternatives=synonyms[term]||[term];
  return alternatives.some(word=>data.text.includes(word)||colors.has(word)&&(data.palette?data.palette.some(c=>c.color===word&&c.share>=.12):art.color===word));
 });
}
export function searchSuggestions(query,names,tags,lang='ru'){
 const en=lang==='en';
 const match=String(query).match(/(?:^|\s)([^\s"]+)$/);if(!match)return [];
 const fragment=normalize(match[1]);if(!fragment)return [];
 const prefix=query.slice(0,query.length-match[1].length);
 const presets=en?['nature','dark','black','city','forest','dragon']:['nature','dark','black','city','forest','dragon','природа'];
 const options=[
  ...names.map(value=>({value,label:value,kind:en?'Character':'Персонаж',terms:characterSearchTerms(value)})),
  ...presets.map(value=>({value,label:value,kind:en?'Scene / color':'Сцена / цвет',terms:[value]})),
  ...tags.map(value=>({value,label:value,kind:en?'Tag':'Тег',terms:[value]}))
 ];
 const seen=new Set();return options.filter(o=>o.terms.some(t=>normalize(t).split(' ').some(w=>w.startsWith(fragment)))).filter(o=>{if(seen.has(o.value))return false;seen.add(o.value);return true;}).slice(0,8).map(o=>({...o,query:`${prefix}${o.value.includes(' ')?`"${o.value}"`:o.value} `}));
}
