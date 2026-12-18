import {Steps,Segments,Switch,Row,Back,Pick} from './PanelControls';
import {useState} from 'react';
import Choice from './Choice';
import {IconBookmarkPlus,IconPalette,IconUser,IconPhoto,IconSearch,IconAdjustments,IconX} from '@tabler/icons-react';
import {useI18n} from './i18n.js';

const styles=['illustration','photography','3d','concept art','comics','anime','realistic','cinematic','pixel art','sketch','painting','watercolor','oil painting','line art','ink','minimalist'];
const resolutions=['4K+','2K','1080p','720p','< 720p'];
const colors=[['blue','#45b9ff'],['pink','#dd6fc7'],['purple','#a15ef1'],['red','#ed4c55'],['orange','#f7a33e'],['yellow','#f2cb35'],['green','#65d565'],['white','#f2f4fa'],['black','#080c16'],['gray','#81899a']];

function SaveSmartCollection({onSave}) {
  const {t}=useI18n();
  const [open,setOpen]=useState(false);
  const [name,setName]=useState('');
  const [saving,setSaving]=useState(false);
  if(!open)return <button className="save-smart" onClick={()=>setOpen(true)}><IconBookmarkPlus size={16}/> {t('Сохранить как умную коллекцию','Save as smart collection')}</button>;
  return <form className="inspector-inline-form" onSubmit={async event=>{
    event.preventDefault();
    if(!name.trim()||saving)return;
    setSaving(true);
    try{if(await onSave(name.trim())){setName('');setOpen(false);}}
    finally{setSaving(false);}
  }}>
    <input aria-label={t('Название умной коллекции','Smart collection name')} placeholder={t('Название коллекции','Collection name')} value={name} maxLength={80} autoFocus onChange={e=>setName(e.target.value)}/>
    <button disabled={!name.trim()||saving}>{t('Сохранить','Save')}</button>
    <button type="button" aria-label={t('Отменить сохранение коллекции','Cancel saving collection')} disabled={saving} onClick={()=>setOpen(false)}><IconX size={16}/></button>
  </form>;
}

export default function Filters({values,onChange,onClear,active,names=[],styleProfiles=[],onSaveSmart,styleMessage}) {
 const {t}=useI18n();
 const [page,go]=useState('');
 const [query,search]=useState('');
 const [limit,more]=useState(40);
 const quickFilters=[
   ['contentRating',t('Контент','Content'),[['All',t('Любой','Any')],['SFW','SFW'],['Suggestive',t('Без наготы','Suggestive')],['NSFW','18+'],['Unrated',t('Без метки','Unrated')]]],
   ['orientation',t('Ориентация','Orientation'),[['All',t('Все','All')],['Portrait',t('Портрет','Portrait')],['Landscape',t('Альбом','Landscape')],['Square',t('Квадрат','Square')],['9:16','9:16']]],
   ['rating',t('Оценка','Rating'),[[0,t('Любая','Any')],[3,'3★+'],[4,'4★+'],[5,'5★']]],
 ];
 const matching=page==='people'?names.filter(n=>n.toLowerCase().includes(query.trim().toLowerCase())):[];
 const pages=[
   ['main',IconAdjustments,t('Основные','General'),quickFilters.filter(([key,,opts])=>values[key]!==opts[0][0]).map(([key,,opts])=>opts.find(([id])=>id===values[key])?.[1]).join(' · ')],
   ['people',IconUser,t('Персонаж','Character'),values.characterFilter==='__unnamed__'?t('Без имени','Unnamed'):values.characterFilter],
   ['style',IconPalette,t('Рисовка и стиль','Art style'),styleProfiles.find(p=>p.id===values.styleTemplateId)?.name||(values.style==='All'?'':values.style)],
   ['size',IconPhoto,t('Размер и цвет','Size & color'),[values.resolution==='All'?'':values.resolution,values.colorFilter?t('Цвет','Color'):''].filter(Boolean).join(' · ')],
   ['tags',IconSearch,t('Теги','Tags'),values.search]
 ];
 return <div className="minimal-filters hub28">
  {!page?<><header><h2>{active?t('Выбрано · '+active,'Active · '+active):t('Фильтры','Filters')}</h2>{active>0&&<button onClick={onClear} aria-label={t('Сбросить фильтры','Reset filters')}>{t('Сбросить','Reset')}</button>}</header>
   {pages.map(([id,icon,label,detail])=><Row key={id} icon={icon} label={label} detail={detail} onClick={()=>{search('');more(40);go(id)}}/>)}
   {onSaveSmart&&<SaveSmartCollection onSave={onSaveSmart}/>}</>:<Back label={pages.find(([id])=>id===page)[2]} onClick={()=>go('')}/>}
  {page==='people'&&<><input aria-label={t('Поиск персонажа','Search character')} placeholder={t('Начните вводить имя','Start typing a name')} value={query} onChange={e=>{search(e.target.value);more(40)}}/>
   <Pick value={values.characterFilter} options={[["",t("Любой персонаж","Any character")],["__unnamed__",t("Без имени","Unnamed")],...matching.slice(0,limit).map(n=>[n,n])]} onChange={v=>onChange('characterFilter',v)}/>{matching.length>limit&&<button className="save-smart" onClick={()=>more(limit+40)}>{t('Показать ещё','Show more')}</button>}</>}
  {page==='main'&&<>
  {quickFilters.map(([key,title,options])=><section key={key}><h3>{title}</h3>
    <div className="inspector-pills" role="group" aria-label={t(`Фильтр: ${title}`,`Filter: ${title}`)}>
      {options.map(([value,label])=><button type="button" key={value} aria-pressed={values[key]===value} onClick={()=>onChange(key,value)}>{label}</button>)}
    </div>
  </section>)}
  </>}
  {page==='style'&&<>
  <section><label>{t('Набор рисовки','Style set')}<Choice searchable label={t('Фильтр набора рисовки','Style set filter')} value={values.styleTemplateId} options={[["",t("Любая рисовка","Any art style")],...styleProfiles.map(p=>[p.id,p.name])]} onChange={value=>onChange('styleTemplateId',value)}/></label>
    <p className="filter-inline-hint">{t('Наборы рисовки обучаются на ваших примерах в разделе Discover → «По рисовке».','Custom style sets are trained from your examples in Discover → By style.')}</p>
    {values.styleTemplateId&&<><Steps label={t('Сходство от','Min similarity')} value={values.styleTemplateScore} onChange={v=>onChange('styleTemplateScore',v)}/>
    <Switch label={t('Показывать образцы','Include examples')} value={values.includeStyleExamples} onChange={v=>onChange('includeStyleExamples',v)}/>
    {styleMessage&&<small className="collection-style-message" role="status">{styleMessage}</small>}</>}
  </section>
  <section><h3>{t('Визуальный стиль (CLIP)','Visual style (CLIP)')}</h3><p className="filter-inline-hint">{t('Стили автоматически предлагает локальная модель CLIP при анализе артов. Поправить их можно в карточке на вкладке «Информация».','Visual styles are suggested automatically by local CLIP during analysis. You can edit them anytime in the Info tab.')}</p><Segments label={t('Фильтр: Стиль','Filter: Style')} value={values.style} options={[['All',t('Любой','Any')],...styles.map(x=>[x,x])]} onChange={v=>onChange('style',v)}/></section>
  </>}
  {page==='size'&&<>
  <section><h3>{t('Разрешение','Resolution')}</h3><Segments label={t('Разрешение','Resolution')} value={values.resolution} options={[["All",t("Любое","Any")],...resolutions.map(x=>[x,x])]} onChange={v=>onChange('resolution',v)}/></section>
  <section><h3>{t('Цвет','Color')}</h3><div className="color-row">{colors.map(([color,value])=><button key={color} title={color} aria-label={`${color} color`} aria-pressed={values.colorFilter===color} className={values.colorFilter===color?'selected':''} style={{'--swatch':value,background:value}} onClick={()=>onChange('colorFilter',values.colorFilter===color?'':color)}/>)}</div>{values.colorFilter&&<Steps label={t('Площадь от','Min coverage')} min={5} max={50} step={1} suffix="%" value={Math.round(values.colorShare*100)} onChange={v=>onChange('colorShare',v/100)}/>}</section></>}
  {page==='tags'&&<input aria-label={t('Поиск по тегам','Search by tags')} placeholder={t('Название или тег…','Title or tag…')} value={values.search} onChange={e=>onChange('search',e.target.value)}/>}
 </div>;
}
