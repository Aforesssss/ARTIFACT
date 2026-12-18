import {useMemo,useState} from 'react';
import {IconPlus,IconSearch,IconUser,IconChevronRight} from '@tabler/icons-react';
import {characterKey,characterNames} from '../electron/character-names.mjs';
import {useI18n} from './i18n.js';

export default function CharactersPage({items,profiles,onOpen,onNew,onUnnamed}){
  const {t,lang}=useI18n();
  const [query,search]=useState('');
  const [savedOnly,filter]=useState(false);
  const [limit,more]=useState(48);
  const rows=useMemo(()=>{
    const people=new Map(), visible=new Map();
    for(const art of items){
      if(art.private)continue;
      visible.set(art.id,art);
      for(const name of characterNames(art)){
        if(!people.has(name))people.set(name,{name,count:0,cover:art});
        people.get(name).count++;
      }
    }
    for(const profile of profiles){
      if(profile.kind!=='character')continue;
      const key=characterKey(profile.name);
      const row=people.get(key)||{count:0};
      const cover=visible.get(profile.positiveIds?.find(id=>visible.has(id)));
      people.set(key,{...row,cover:cover||row.cover,name:profile.name,profile});
    }
    return [...people.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,lang));
  },[items,profiles,lang]);
  const term=query.trim().toLocaleLowerCase();
  const shown=rows.filter(row=>(!savedOnly||row.profile)&&row.name.toLocaleLowerCase().includes(term));
  return <section className="people-page">
    <header className="page-title"><div><h1>{t('Персонажи','Characters')}</h1><p className="section-hint">{t('Каталог персонажей библиотеки и обучаемые наборы образцов, по которым ARTIFACT находит того же героя на новых артах.','Directory of characters in your library and trainable sample sets that help ARTIFACT find the same character on new artworks.')}</p></div>
      <button className="new-item" onClick={onNew}><IconPlus/>{t('Новый набор','New set')}</button>
    </header>
    <div className="people-bar">
      <label><IconSearch/><input placeholder={t('Найти по имени','Find by name')} aria-label={t('Поиск персонажей','Search characters')} value={query} onChange={e=>{search(e.target.value);more(48)}}/></label>
      <button aria-pressed={!savedOnly} onClick={()=>filter(false)}>{t('Все','All')} · {rows.length}</button>
      <button aria-pressed={savedOnly} onClick={()=>filter(true)}>{t('С наборами','With sets')}</button>
    </div>
    <div className="people-scroll">
      <div className="people-grid">{shown.slice(0,limit).map(row=>
        <button key={row.name} onClick={()=>onOpen(row)}>
          {row.cover?<img src={row.cover.src} loading="lazy" alt=""/>:<IconUser/>}
          <span><strong>{row.name}</strong><small>{row.profile?t('Набор образцов','Sample set'):t('Из библиотеки','From library')} · {row.count}</small></span><IconChevronRight/>
        </button>)}</div>
      {shown.length>limit&&<button className="more-people" onClick={()=>more(limit+48)}>{t('Показать ещё','Show more')}</button>}
      {!shown.length&&<div className="blank-state"><IconUser/><h2>{term?t('Нет совпадений','No matches'):savedOnly?t('Нет сохранённых наборов','No saved sets'):t('Здесь появятся персонажи','Characters will appear here')}</h2>
      {term?<button onClick={()=>search('')}>{t('Очистить поиск','Clear search')}</button>:<button onClick={onUnnamed}>{t('Разобрать изображения без имени','Review unnamed images')}</button>}</div>}
    </div>
  </section>;
}
