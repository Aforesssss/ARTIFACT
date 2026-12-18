const aliases={
 'робин':'nico robin','никоробин':'nico robin',
 'хэнкок':'boa hancock','ханкок':'boa hancock','боахэнкок':'boa hancock',
 'ута':'uta one piece','uta':'uta one piece',
 'кафка':'kafka (honkai: star rail)','kafka':'kafka (honkai: star rail)',
 'химеко':'himeko (honkai: star rail)','химека':'himeko (honkai: star rail)',
 'нами':'nami (one piece)','nami':'nami (one piece)',
 'клоринда':'clorinde (genshin impact)','clorinde':'clorinde (genshin impact)',
 'иньлинь':'yinlin (wuthering waves)','иньлин':'yinlin (wuthering waves)','инлин':'yinlin (wuthering waves)','yinlin':'yinlin (wuthering waves)',
 'чанли':'changli (wuthering waves)','чангли':'changli (wuthering waves)','changli':'changli (wuthering waves)',
 'джинши':'jinhsi (wuthering waves)','цзиньси':'jinhsi (wuthering waves)','jinhsi':'jinhsi (wuthering waves)',
 'камелия':'camellya (wuthering waves)','камеллиа':'camellya (wuthering waves)','camellya':'camellya (wuthering waves)',
 'рейджу':'vinsmoke reiju','рейджю':'vinsmoke reiju','reiju':'vinsmoke reiju',
 'арлекино':'arlecchino (genshin impact)','арлекина':'arlecchino (genshin impact)','arlecchino':'arlecchino (genshin impact)',
 'firefly':'firefly (honkai: star rail)','светлячок':'firefly (honkai: star rail)',
 'robinhonkaistarrail':'robin (honkai: star rail)','робинхонкайстаррейл':'robin (honkai: star rail)',
 'acheron':'acheron (honkai: star rail)','achron':'acheron (honkai: star rail)','ахерон':'acheron (honkai: star rail)',
 'blackswan':'black swan (honkai: star rail)','черныйлебедь':'black swan (honkai: star rail)','чёрныйлебедь':'black swan (honkai: star rail)',
 'yaemiko':'yae miko','яэмико':'yae miko',
};
const compact=value=>value.replace(/[^\p{L}\p{N}]/gu,'');
const canonical=new Map(Object.values(aliases).map(name=>[compact(name),name]));
export function characterKey(name){const clean=String(name??'').trim().toLowerCase().replaceAll('_',' ').replace(/\s+/g,' ');return aliases[compact(clean)]||aliases[clean]||canonical.get(compact(clean))||clean;}
export function characterSearchTerms(name){const key=characterKey(name);return [String(name).toLowerCase(),key,...Object.keys(aliases).filter(alias=>aliases[alias]===key)];}
export function characterNames(art){
  const rejected=new Set((art.rejectedCharacters||[]).map(characterKey));
  const learned=(art.profileCharacters||[]).filter(item=>item.mtime===art.mtime&&item.bytes===art.bytes).map(item=>item.name);
  const names=art.manualCharacters??art.characters??[...(art.ai?.tagger?.characters||[]),...learned];
  return [...new Set(names.map(characterKey).filter(name=>name&&(!rejected.has(name)||art.manualCharacters!=null)))];
}
