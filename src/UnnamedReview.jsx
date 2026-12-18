import {Steps,Segments,Switch,Pick} from './PanelControls';
import {useEffect,useMemo,useRef,useState} from 'react';
import Choice from './Choice';import {IconEye} from '@tabler/icons-react';import Gallery from './Gallery';import SamplePreview from './SamplePreview';import {selectArtworks} from './library';import {hiddenCandidates} from './review-health.mjs';
import UnnamedPacks from './UnnamedPacks';
import {characterNames,characterKey} from '../electron/character-names.mjs';
import {useI18n} from './i18n.js';

export default function UnnamedReview({items,revision,onDone,onLearn}){
 const {t}=useI18n();
 const tabs=[['packs',t('Группы без имени','Unnamed groups')],['name',t('По известному персонажу','By known character')]];
 const [mode,setMode]=useState('packs'),[name,setName]=useState('');
 const changeTab=event=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  event.preventDefault();
  const next=event.key==='Home'?'packs':event.key==='End'?'name':mode==='packs'?'name':'packs';
  setMode(next);
  event.currentTarget.querySelector('#unnamed-tab-'+next)?.focus();
 };
 return <section className="unnamed-page" aria-labelledby="unnamed-title">
  <header className="unnamed-page-heading"><div><h1 id="unnamed-title">{t('Без имени','Unnamed')}</h1><p className="section-hint">{t('Арты без указанного персонажа: группирует похожие в пачки и предлагает кандидатов по уже известным героям. Имя ставится только после вашего подтверждения.','Artworks without a character tag: groups similar pieces and suggests candidates for known characters. Names are only saved after your confirmation.')}</p></div>
   <div className="unnamed-tabs" role="tablist" aria-label={t('Способ разбора без имени','Unnamed review mode')} onKeyDown={changeTab}>
    {tabs.map(([id,label])=><button key={id} type="button" id={`unnamed-tab-${id}`} role="tab"
      aria-selected={id===mode} tabIndex={id===mode?0:-1} aria-controls={`unnamed-panel-${id}`} onClick={()=>setMode(id)}>{label}</button>)}
   </div>
  </header>
  {tabs.map(([id])=><div key={id} role="tabpanel" id={`unnamed-panel-${id}`} aria-labelledby={`unnamed-tab-${id}`} hidden={mode!==id} className="unnamed-panel">
   {mode===id&&(!window.artifact?<p className="unnamed-desktop-note">{t('Разбор по локальной библиотеке доступен в приложении ARTIFACT для Windows.','Local library character review is available in the ARTIFACT Windows desktop app.')}</p>:
    id==='packs'?<UnnamedPacks items={items} onDone={onDone} onNamed={value=>{setName(characterKey(value));setMode('name');}}/>:
      <NamedUnnamedReview items={items} revision={revision} name={name} setName={setName} onDone={onDone} onLearn={onLearn}/>)}
  </div>)}
 </section>;
}
function NamedUnnamedReview({items,revision,name,setName,onDone,onLearn}){
 const {t}=useI18n();
 const [findName,searchName]=useState('');
 const [nameLimit,setNameLimit]=useState(24);
 const [data,setData]=useState(null),[detail,setDetail]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[page,setPage]=useState(0),[selected,setSelected]=useState([]),[preview,setPreview]=useState(null),[showAmbiguous,setShowAmbiguous]=useState(true),[minimum,setMinimum]=useState(0),[view,setView]=useState('suggested'),[query,setQuery]=useState(''),[pageSize,setPageSize]=useState(40),[version,setVersion]=useState(0);
 const alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const byId=useMemo(()=>new Map(items.map(i=>[i.id,i])),[items]);
 useEffect(()=>{let stale=false;window.artifact.unnamedGroups({summaryOnly:true}).then(result=>{if(stale)return;setData(result);if(!result.groups.length)setLoading(false);setName(n=>result.groups.some(g=>g.name===n)?n:result.groups.find(g=>g.source==='profile'&&g.samples)?.name||result.groups[0]?.name||'');}).catch(e=>{if(!stale){setError(e.message);setLoading(false);}});return()=>{stale=true;};},[version,revision,setName]);
 useEffect(()=>{if(!name)return;let stale=false;setLoading(true);setError('');setDetail(null);setSelected([]);window.artifact.unnamedCharacter(name).then(result=>{if(!stale)setDetail(result);}).catch(e=>{if(!stale)setError(e.message);}).finally(()=>{if(!stale)setLoading(false);});return()=>{stale=true;};},[name,version,revision]);
 const group=detail?.name===name?detail:null;
 const queue=useMemo(()=>selectArtworks(items,{characterFilter:'__unnamed__',search:query,sort:'Relevance'}),[items,query]),available=useMemo(()=>new Set(queue.map(a=>a.id)),[queue]);
 const ranked=useMemo(()=>(group?.matches||[]).filter(m=>m.score*100>=minimum&&(showAmbiguous||!m.ambiguous)),[group,minimum,showAmbiguous]);
 const matches=useMemo(()=>view==='all'?queue.map(a=>({id:a.id})):view==='rejected'?(group?.rejectedIds||[]).filter(id=>available.has(id)).map(id=>({id})):ranked.filter(m=>available.has(m.id)),[view,queue,group,available,ranked]);
 const hidden=hiddenCandidates(group?.matches||[],minimum,showAmbiguous),pages=Math.max(1,Math.ceil(matches.length/pageSize)),current=Math.min(page,pages-1),shown=matches.slice(current*pageSize,(current+1)*pageSize),shownById=new Map(shown.map(m=>[m.id,m])),locked=busy||loading;
 const toggle=id=>setSelected(ids=>ids.includes(id)?ids.filter(x=>x!==id):[...ids,id]);
 const mark=async(rejected,ids=selected)=>{if(!name||!ids.length||locked)return;setBusy(true);setError('');try{if(rejected)await window.artifact.rejectUnnamed(ids,name);else await window.artifact.assignCharacter(ids,name,{unnamedOnly:true});await onDone();if(alive.current){setSelected([]);setVersion(v=>v+1);}}catch(e){if(alive.current)setError(e.message);}finally{if(alive.current)setBusy(false);}};
 const changeView=value=>{setView(value);setPage(0);setSelected([]);};
 const covers=useMemo(()=>{
   const map=new Map();
   for(const art of items)if(!art.private)for(const key of characterNames(art))if(!map.has(key))map.set(key,art);
   return map;
 },[items]);
 const people=(data?.groups||[]).filter(g=>g.name.toLowerCase().includes(findName.trim().toLowerCase()));
 return <section className="profile-studio unnamed-review" aria-label={t('Разбор изображений без имени','Review unnamed images')}><div className="profile-studio-body"><div className="unnamed-work">
 <div className="people28"><input placeholder={t('Найти персонажа','Find character')} aria-label={t('Предложенный персонаж','Suggested character')} value={findName} onChange={e=>{searchName(e.target.value);setNameLimit(24)}}/>
 <div>{people.slice(0,nameLimit).map(g=>{
   const cover=covers.get(characterKey(g.name));
   return <button key={g.name} aria-pressed={name===g.name} onClick={()=>{setName(g.name);setPage(0);setSelected([])}}>
     {cover&&<img alt="" src={cover.src}/>}{g.name}</button>
 })}{!people.length&&<small>{t('Нет совпадений','No matches')}</small>}{people.length>nameLimit&&<button onClick={()=>setNameLimit(n=>n+24)}>{t('Ещё','More')}</button>}</div></div>
 <Segments label={t('Показать','Show')} value={view} options={[["suggested",t("Кандидаты","Candidates")],["all",t("Все без имени","All unnamed")],["rejected",t("Отклонённые","Rejected")]]} onChange={changeView}/>
 <div className="profile-filter-row"><input aria-label={t('Поиск без имени','Search unnamed')} value={query} placeholder={t('Теги или название…','Tags or title…')} onChange={e=>{setQuery(e.target.value);setPage(0);setSelected([]);}}/></div>
 <p role="status">{loading?t('Подбираю выбранного персонажа…','Matching selected character…'):t(`Кандидатов: ${matches.length} · всего без имени: ${data?.total??queue.length}`,`Candidates: ${matches.length} · total unnamed: ${data?.total??queue.length}`)}</p>
 {view==='suggested'&&hidden.total>0&&<div className="profile-stage-help"><span>{t(`Скрыто условиями: ${hidden.total}.`,`Hidden by threshold: ${hidden.total}.`)}</span><button onClick={()=>{setMinimum(0);setShowAmbiguous(true);setPage(0);}}>{t('Показать весь подбор','Show all candidates')}</button></div>}{error&&<p role="alert">{error}</p>}{group?.warnings.map(w=><p className="profile-stage-help" key={w}>{w}</p>)}
 {shown.length>0&&<div className="profile-selection-row"><button disabled={locked||!shown.length} onClick={()=>setSelected(shown.map(m=>m.id))}>{t(`Выбрать страницу (${shown.length})`,`Select page (${shown.length})`)}</button><button disabled={!selected.length} onClick={()=>setSelected([])}>{t('Снять выбор','Clear selection')}</button><button disabled={locked||!name||!selected.length} onClick={()=>mark(false)}>{t('Подтвердить имя','Confirm name')}: {selected.length}</button><button disabled={locked||!name||!selected.length||view==='rejected'} onClick={()=>mark(true)}>{t('Не этот персонаж','Not this character')}: {selected.length}</button></div>}
 {shown.length>0&&<Gallery resetKey={JSON.stringify([name,view,query,current,pageSize,minimum,showAmbiguous,version])} items={shown.map(m=>byId.get(m.id)).filter(Boolean)} count={5} compact={false} renderCard={art=>{const match=shownById.get(art.id);return <div className={`profile-art ${selected.includes(art.id)?'positive':''}`} role="button" tabIndex={0} aria-label={t(`Выбрать: ${art.name}`,`Select: ${art.name}`)} aria-pressed={selected.includes(art.id)} onClick={()=>!locked&&toggle(art.id)} onKeyDown={e=>{if(e.target===e.currentTarget&&['Enter',' '].includes(e.key)){e.preventDefault();if(!locked)toggle(art.id);}}}><img loading="lazy" decoding="async" src={art.src} alt={art.name}/><span>{selected.includes(art.id)?'✓ ':''}{match.score!==undefined?t(`${Math.round(match.score*100)} баллов`,`${Math.round(match.score*100)}%`):view==='rejected'?t('Отклонено','Rejected'):t('Без имени','Unnamed')}</span><button className="unnamed-preview" aria-label={t(`Посмотреть: ${art.name}`,`Preview: ${art.name}`)} title={t('Посмотреть арт','Preview artwork')} onClick={e=>{e.stopPropagation();setPreview(art);}}><IconEye size={17}/></button><div className="unnamed-card-actions"><button disabled={locked||!name} aria-label={t(`Назначить имя: ${art.name}`,`Assign name: ${art.name}`)} title={t('Подтвердить имя','Confirm name')} onClick={e=>{e.stopPropagation();mark(false,[art.id]);}}>✓</button><button disabled={locked||!name||view==='rejected'} aria-label={t(`Отклонить персонажа: ${art.name}`,`Reject character: ${art.name}`)} title={t('Не этот персонаж','Not this character')} onClick={e=>{e.stopPropagation();mark(true,[art.id]);}}>×</button></div>{match.ambiguous&&<small>{t('Проверьте по образцам','Check against samples')}</small>}</div>;}}/>}
 {!loading&&!shown.length&&<div className="blank-state unnamed-empty"><h2>{name||t("Подбор по имени","Match by name")}</h2><p>{query?t('По вашему поиску совпадений нет.','No matches for your search.'):t('Кандидатов с текущими условиями нет.','No candidates match the current threshold.')}</p>{query&&<button onClick={()=>setQuery('')}>{t('Очистить поиск','Clear search')}</button>}<button onClick={()=>{setMinimum(0);setShowAmbiguous(true);setView('all');setPage(0);}}>{t('Все без имени — назначить вручную','All unnamed — assign manually')}</button></div>}
 {shown.length>0&&<footer className="profile-pagination"><button disabled={!current||locked} onClick={()=>setPage(current-1)}>←</button><span>{current+1}/{pages}</span><Choice label={t('Размер страницы без имени','Unnamed page size')} value={pageSize} options={[[40,t('40 на странице','40 per page')],[100,t('100 на странице','100 per page')]]} onChange={v=>{setPageSize(Number(v));setPage(0);setSelected([]);}}/><button disabled={current>=pages-1||locked} onClick={()=>setPage(current+1)}>→</button></footer>}
 </div><aside><h3>{name||t('Выберите персонажа','Select a character')}</h3><div className="unnamed-examples"><div>{(group?.sampleIds||[]).slice(0,12).map(id=>{const art=byId.get(id);return art&&<button key={id} title={art.name} aria-label={t(`Посмотреть образец: ${art.name}`,`Preview sample: ${art.name}`)} onClick={()=>setPreview(art)}><img loading="lazy" src={art.src} alt={art.name}/></button>;})}</div></div><button disabled={locked||!name} onClick={()=>onLearn?.(name)}>{t('Открыть образцы и отклонения','Open samples & rejections')}</button>{view==='suggested'&&<>
 <strong>{t('Сходство от','Min similarity')}</strong><Segments label={t('Минимум сходства','Minimum similarity')} value={minimum} options={[[0,t('Любое','Any')],[50,'50'],[65,'65'],[80,'80']]} onChange={v=>{setMinimum(v);setPage(0);setSelected([])}}/>
 <Switch label={t('Больше совпадений','Show ambiguous matches')} value={showAmbiguous} onChange={v=>{setShowAmbiguous(v);setPage(0);setSelected([])}}/>
 <small>{t('Баллы показывают сходство. Имя назначается только после подтверждения.','Scores indicate visual similarity. Names are only assigned after your confirmation.')}</small></>}
 <button disabled={locked} onClick={()=>setVersion(v=>v+1)}>{t('Обновить подборку','Refresh candidates')}</button></aside></div>{preview&&<SamplePreview art={preview} onClose={()=>setPreview(null)}/>}</section>;
}
