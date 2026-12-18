import {Steps,Segments,Switch,Row,Back,Pick} from './PanelControls';
import {useMemo,useRef,useState} from 'react';
import Choice from './Choice';
import {IconUser,IconTags,IconFile,IconCheck,IconFolder,IconHeart,IconHeartFilled,IconInfoCircle,IconPlus,IconSearch,IconStar,IconStarFilled,IconTrash,IconX,IconZoomIn} from '@tabler/icons-react';
import {artworkTags,artworkCharacters} from './library';
import {characterKey} from './characters';
import {filterChoices} from './choice-search.mjs';
import {useI18n} from './i18n.js';

const styles=['illustration','photography','3d','concept art','comics','anime','realistic','cinematic','pixel art','sketch','painting','watercolor','oil painting','line art','ink','minimalist'];

function CharacterEditor({names,knownNames,onChange}) {
 const {t}=useI18n();
 const [query,setQuery]=useState('');
 const [saving,setSaving]=useState(false);
 const input=useRef(null);
 const options=useMemo(()=>knownNames.filter(name=>!names.includes(name)).map(name=>({value:name,label:name})),[names,knownNames]);
 const suggestions=query.trim()?filterChoices(options,query).slice(0,5):[];
 const save=async next=>{
   if(saving)return false;
   setSaving(true);
   try{return await onChange(next);}
   finally{setSaving(false);}
 };
 const add=async value=>{
   const name=characterKey(value);
   if(!name||names.length>=8)return;
   if(names.includes(name)||await save([...names,name])){
     setQuery('');
     input.current?.focus();
   }
 };
 return <>
   {!!names.length&&<div className="inspector-chips" aria-label={t('Персонажи изображения','Image characters')} role="group">
     {names.map(name=><button type="button" className="character-chip" key={name} title={t(`Удалить имя: ${name}`,`Remove name: ${name}`)}
       aria-label={t(`Удалить имя: ${name}`,`Remove name: ${name}`)} disabled={saving} onClick={()=>save(names.filter(item=>item!==name))}>
       <span>{name}</span><IconX size={13}/>
     </button>)}
   </div>}
   <form className="inspector-inline-form" onSubmit={event=>{event.preventDefault();add(query);}}>
     <input ref={input} aria-label={t('Имя персонажа','Character name')} placeholder={t('Добавить персонажа…','Add character…')} maxLength={100} value={query}
       onChange={event=>setQuery(event.target.value)}/>
     <button aria-label={t('Добавить персонажа','Add character')} title={t('Добавить персонажа','Add character')} disabled={!query.trim()||saving||names.length>=8}><IconPlus size={16}/></button>
   </form>
   {!!suggestions.length&&names.length<8&&<div className="character-suggestions" role="group" aria-label={t('Подсказки имени','Name suggestions')}>
     {suggestions.map(({value,label})=><button type="button" key={value} disabled={saving} onClick={()=>add(value)}>{label}</button>)}
   </div>}
 </>;
}

function CollectionEditor({art,collections,onChange,onCreate}) {
 const {t}=useI18n();
 const [draft,setDraft]=useState(null);
 const [saving,setSaving]=useState(false);
 const current=art.collectionIds||[];
 const manual=collections.filter(item=>!item.rule);
 const save=async action=>{
   if(saving)return false;
   setSaving(true);
   try{return await action();}
   finally{setSaving(false);}
 };
 return <section className="info-section">
   <div className="inspector-section-heading"><h3>{t('Коллекции','Collections')}</h3>
     {onCreate&&draft===null&&<button type="button" aria-label={t('Создать ручную коллекцию','Create manual collection')} title={t('Создать ручную коллекцию','Create manual collection')} onClick={()=>setDraft('')}><IconPlus size={16}/></button>}
   </div>
   {!!manual.length&&<div className="inspector-chips" role="group" aria-label={t('Ручные коллекции','Manual collections')}>
     {manual.map(({id,name})=>{
       const selected=current.includes(id);
       return <button type="button" key={id} className="collection-chip" aria-pressed={selected} disabled={saving} title={name}
         onClick={()=>save(()=>onChange(selected?current.filter(value=>value!==id):[...current,id]))}>
         {selected&&<IconCheck size={13}/>}<span>{name}</span>
       </button>;
     })}
   </div>}
   {draft!==null&&<form className="inspector-inline-form" onSubmit={async event=>{
     event.preventDefault();
     if(draft.trim()&&await save(()=>onCreate(draft.trim(),art)))setDraft(null);
   }}>
     <input aria-label={t('Название ручной коллекции','Manual collection name')} placeholder={t('Название коллекции','Collection name')} maxLength={80} autoFocus value={draft} onChange={e=>setDraft(e.target.value)}/>
     <button disabled={!draft.trim()||saving}>{t('Создать','Create')}</button>
     <button type="button" aria-label={t('Отменить создание коллекции','Cancel collection creation')} disabled={saving} onClick={()=>setDraft(null)}><IconX size={16}/></button>
   </form>}
 </section>;
}

export default function ArtworkInfo({artwork:art,collections=[],onEdit,onReveal,onCandidates,knownNames=[],onOpen,onLearn,
 showPreview=true,onFavorite,onSimilar,onTrash,busy,onCreateCollection}) {
 const {t}=useI18n();
 const [page,go]=useState('');
 const names=artworkCharacters(art);
 const edit=changes=>onEdit(art.id,changes);
 const ratings=[['SFW',t('Обычный','SFW · General')],['Suggestive',t('Откровенный без наготы','Suggestive')],['NSFW',t('18+ · нагота','18+ · NSFW')],['Unrated',t('Не определено','Unrated')]];
 const pageLabels={character:t('Персонаж','Character'),tags:t('Теги','Tags'),collections:t('Коллекции','Collections'),properties:t('Свойства','Properties')};
 const actions=[
   [t('Открыть изображение','Open image'),IconZoomIn,onOpen,false],
   [art.favorite?t('Убрать из избранного','Remove from favorites'):t('В избранное','Add to favorites'),art.favorite?IconHeartFilled:IconHeart,onFavorite,false],
   [t('Искать похожие','Find similar'),IconSearch,onSimilar,art.private],
   [t('Показать в папке','Show in folder'),IconFolder,onReveal,!window.artifact||!art.path],
   [t('Перенести оригинал в корзину…','Move original to Trash…'),IconTrash,onTrash,busy||!window.artifact||art.demo],
 ];
 return <div className="artwork-info hub28">
  {!page&&<><header>{showPreview&&<><button className="info-preview" aria-label={t('Открыть выбранное изображение','Open selected image')} onClick={()=>onOpen?.(art)}><img src={art.src} alt={art.name}/></button>
   <div className="inspector-art-actions" role="group" aria-label={t('Действия с изображением','Image actions')}>{actions.filter(([, , action])=>action).map(([label,Icon,action,disabled])=><button type="button" key={label} aria-label={label} title={label}
     disabled={disabled} onClick={()=>action(art)}><Icon size={17}/></button>)}</div></>}
   <h2>{art.name}</h2><p>{art.width.toLocaleString()} × {art.height.toLocaleString()} · {art.format}{art.size&&' · '+art.size}</p>
  </header>
  <section className="info-section inspector-rating"><h3>{t('Оценка','Rating')}</h3>
   <div className="inspector-stars" role="group" aria-label={t('Оценка изображения','Image rating')}>
     {[1,2,3,4,5].map(value=>{
       const Icon=art.rating>=value?IconStarFilled:IconStar;
       const active=art.rating===value;
       return <button type="button" key={value} aria-label={t(`Оценка ${value} из 5`,`Rate ${value} out of 5`)} aria-pressed={active}
         title={active?t('Сбросить оценку','Clear rating'):t(`Оценка ${value} из 5`,`Rate ${value} out of 5`)} className={art.rating>=value?'filled':undefined}
         onClick={()=>edit({rating:active?0:value})}><Icon size={19}/></button>;
     })}
   </div>
  </section>
  <Row icon={IconUser} label={t('Персонаж','Character')} detail={names.join(', ')||t('Добавить','Add')} onClick={()=>go('character')}/>
  <Row icon={IconTags} label={t('Теги','Tags')} detail={artworkTags(art).length} onClick={()=>go('tags')}/>
  <Row icon={IconFolder} label={t('Коллекции','Collections')} detail={art.collectionIds?.length||0} onClick={()=>go('collections')}/>
  <Row icon={IconFile} label={t('Свойства','Properties')} onClick={()=>go('properties')}/></>}
  {page&&<Back label={pageLabels[page]||page} onClick={()=>go('')}/>}
  {page==='character'&&<>  <section className="info-section"><h3>{t('Персонаж','Character')} <span title={t('Ручное имя относится к этому изображению. Набор из подтверждённых примеров может назначать имя сильным совпадениям','A manual name applies to this image. A sample set of confirmed examples can auto-tag strong matches.')}><IconInfoCircle size={14}/></span></h3>
   <CharacterEditor key={art.id} names={names} knownNames={knownNames} onChange={characters=>edit({characters})}/>
   <div className="character-status">
     {!names.length&&<small>{art.characterReady?t('Не распознан уверенно','Not confidently recognized'):t('Распознавание не подготовлено','Recognition not prepared')}</small>}
     {names.length>0&&art.manualCharacters===undefined&&art.profileCharacters?.some(label=>label.mtime===art.mtime&&label.bytes===art.bytes)&&<small>{t('По вашему набору','From your sample set')}</small>}
     <button hidden={!names.length} disabled={!names.length} title={t('Найти кандидатов и назначить имя выбранным изображениям','Find candidates and assign this name to selected artworks')} onClick={()=>onCandidates?.(art)}><IconSearch size={15}/> {t('Найти ещё','Find more')}</button>
   </div>
   {onLearn&&<button className="learn-character" onClick={()=>onLearn(art)}>{t('Обучить по примерам','Train from examples')}</button>}
   {!!art.characterSuggestions?.length&&!names.length&&<details><summary>{t('Подсказки AI · требуют проверки','AI suggestions · review needed')}</summary><div className="tag-list">{art.characterSuggestions.map(item=><button key={item.name} onClick={()=>edit({characters:[characterKey(item.name)]})}>{item.name}</button>)}</div></details>}
  </section>
</>}
  {page==='collections'&&<CollectionEditor key={art.id} art={art} collections={collections} onChange={collectionIds=>edit({collectionIds})} onCreate={onCreateCollection}/>}
  {page==='tags'&&<section className="info-section info-tags-fold"><form className="tag-editor" onSubmit={event=>{event.preventDefault();const input=event.currentTarget.elements.namedItem('tag');if(input.value.trim())edit({tags:[...(art.tags||[]),input.value.trim().toLowerCase()]});input.value='';}}><input name="tag" aria-label={t('Новый тег','New tag')} placeholder={t('Добавить тег…','Add tag…')}/><button title={t('Добавить тег','Add tag')}><IconPlus size={16}/></button></form><div className="tag-list">{artworkTags(art).map(tag=><button key={tag} title={t('Удалить тег','Remove tag')} onClick={()=>edit(names.includes(tag)?{characters:names.filter(name=>name!==tag)}:(art.tags||[]).includes(tag)?{tags:art.tags.filter(item=>item!==tag)}:{rejectedTags:[...(art.rejectedTags||[]),tag],autoTags:(art.autoTags||[]).filter(item=>item!==tag)})}>{tag}<IconX size={11}/></button>)}</div></section>}
  {page==='properties'&&<>  <section className="info-section"><label className="info-select-label">{t('Контент','Content')}<Choice label={t('Контент изображения','Content rating')} value={art.contentRating||'Unrated'} options={ratings} onChange={value=>edit({contentRating:value})}/></label></section>
  <details className="info-section"><summary>{t('Стили','Styles')}</summary><div className="info-checks">{styles.map(style=><label key={style}><input type="checkbox" checked={(art.styles??artworkTags(art)).includes(style)} onChange={event=>{const current=(art.styles??artworkTags(art)).filter(s=>styles.includes(s));edit({styles:event.target.checked?[...current,style]:current.filter(s=>s!==style)});}}/>{style}</label>)}</div></details>
  <details className="info-section"><summary>{t('Файл','File')}</summary><p className="source-path">{art.path||art.file}</p></details>
  <button className="info-private" onClick={()=>edit({private:!art.private})}>{art.private?t('Убрать из приватного','Unhide from Private'):t('Скрыть в приватном разделе','Move to Private')}</button>
 </>}
 </div>;
}
