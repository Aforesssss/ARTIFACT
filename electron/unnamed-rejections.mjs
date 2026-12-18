import {characterKey,characterNames} from './character-names.mjs';
export function rejectUnnamed(library,ids,name){
 const key=characterKey(name),unique=[...new Set(Array.isArray(ids)?ids:[])];
 if(!key||key.length>100||!unique.length||unique.length>1000||unique.some(id=>typeof id!=='string'))throw Error('Выберите персонажа и от 1 до 1000 изображений');
 const items=unique.map(id=>library.get(id));if(items.some(item=>!item||item.private||characterNames(item).length))throw Error('Выбор изменился. Обновите подборку без имени.');
 library.db.exec('BEGIN IMMEDIATE');try{
  for(const item of items)library.put({...item,rejectedCharacters:[...new Set([...(item.rejectedCharacters||[]).map(characterKey),key])]});
  for(const profile of library.profiles().filter(p=>p.kind==='character'&&characterKey(p.name)===key))library.putProfile({...profile,negativeIds:[...new Set([...profile.negativeIds,...unique])].slice(0,2000),needsRetrain:true,auto:false});
  library.db.exec('COMMIT');
 }catch(error){library.db.exec('ROLLBACK');throw error;}
 return {updated:unique.length};
}
