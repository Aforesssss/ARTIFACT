import {Steps,Segments,Switch,Row,Back,Pick} from './PanelControls';
import Choice from './Choice';
import {useState,useEffect,useRef} from 'react';
import {IconTags,IconPalette,IconAdjustmentsHorizontal,IconX,IconPlus,IconPhoto,IconInfoCircle} from '@tabler/icons-react';
import {useI18n} from './i18n.js';
export default function DiscoverControls({loading=false,mode,onMode,references,onRemove,onChoose,onAdd,canAdd,similarity,onSimilarity,limit,onLimit,matchHair,onMatchHair,matchCharacter,onMatchCharacter,hasCharacter,textureMin,onTextureMin,onPrepare,missing,onCharacters,missingCharacters,busy,status,onCancel,onExternal,profiles=[],profileId,onProfile,onLearn,onLearnCharacter,onReset}) {
 const {t}=useI18n();
 const panel=useRef(null);
 const [prepare,setPrepare]=useState(false),[allSamples,setAllSamples]=useState(false);
 useEffect(()=>setAllSamples(false),[profileId]);
 const visibleReferences=allSamples?references:references.slice(0,6);
 return <section className="discover-toolbar compact-discover" aria-label={t('Настройки поиска похожих','Similarity search settings')}>
  <div className="discover-compact-row"><div className="discover-heading"><h1>Discover</h1><div className="pill-set">{[['Similar',t('По тегам','By tags'),t('Ищет арты с похожими тегами, сюжетом и деталями (WD Tagger)','Finds artworks with similar tags, subjects, and details (WD Tagger)')],['Visual',t('По рисовке','By style'),t('Ищет похожую визуальную манеру и текстуру (CLIP) или по вашему набору рисовки','Finds similar art style & texture (CLIP) or matches your saved style set')]].map(([value,label,hint])=><button key={value} title={hint} className={mode===value?'chosen':''} aria-pressed={mode===value} onClick={()=>onMode(value)}>{value==="Visual"?<IconPalette size={17}/>:<IconTags size={17}/>}{label}</button>)}</div></div>
   <div className="visual-samples">{visibleReferences.map(art=><button key={art.id} aria-label={profileId?t(`Открыть набор образцов: ${art.name}`,`Open sample set: ${art.name}`):t(`Убрать образец: ${art.name}`,`Remove sample: ${art.name}`)} title={profileId?t("Редактировать образцы сохранённого набора","Edit samples in saved set"):art.name} onClick={()=>profileId?onLearn():onRemove(art.id)}><img loading='lazy' decoding='async' src={art.src} alt=""/><span>{profileId?<IconInfoCircle size={12}/>:"×"}</span></button>)}{references.length>6&&<button className="samples-summary" onClick={()=>setAllSamples(v=>!v)} aria-expanded={allSamples}>{allSamples?t("Свернуть","Collapse"):t(`+${references.length-6} · всего ${references.length}`,`+${references.length-6} · total ${references.length}`)}</button>}<button disabled={!references.length} onClick={onReset} title={t("Очистить текущие образцы","Clear current samples")} aria-label={t("Очистить текущие образцы","Clear current samples")}>×</button><button onClick={onChoose} title={t("Выбрать или сменить образец","Choose or change sample")} aria-label={t("Выбрать образец","Choose sample")}><IconPhoto size={17}/></button><button disabled={!canAdd} aria-label={t("Добавить образец","Add sample")} title={t("Добавить образец","Add sample")} onClick={onAdd}><IconPlus size={17}/></button></div>
  <div className="profile-discover-row"><button onClick={onLearnCharacter}>{t('Набор персонажа','Character set')}</button>{mode==='Visual'&&<><button onClick={onLearn}>{t('Набор рисовки','Style set')}</button><Choice label={t('Набор рисовки','Style set')} value={profileId} onChange={onProfile} options={[["",t("Общий поиск рисовки","General visual search")],...profiles.map(p=>[p.id,p.name])]}/></>}</div>
   <button className="discover-options-button" title={t("Настроить поиск","Search options")} aria-label={t("Настроить поиск","Search options")} popoverTarget="discover-options" aria-controls="discover-options" onClick={()=>setPrepare(false)}><IconAdjustmentsHorizontal size={17}/>{t('Настроить','Options')}</button>
  </div>
  <div ref={panel} popover="auto" id="discover-options" className="discover-options" aria-label={t('Настройки Discover','Discover options')}>
    <header>{prepare?<Back label={t('Подготовка','Preparation')} onClick={()=>setPrepare(false)}/>:<strong>{t('Поиск похожих','Find similar')}</strong>}
      <button aria-label={t('Закрыть настройки','Close options')} popoverTarget="discover-options" popoverTargetAction="hide"><IconX/></button></header>
    {prepare?<div className="prep28">
      {onExternal&&<button disabled={busy} onClick={()=>{panel.current.hidePopover();onExternal()}}>{t('Образец из файла','Sample from file')}</button>}
      {mode==='Visual'&&<button disabled={busy||!window.artifact||!missing} onClick={onPrepare}>{t('Подготовить текстуру','Prepare texture')} · {missing}</button>}
      <button disabled={busy||!window.artifact||!missingCharacters} onClick={onCharacters}>{t('Распознать персонажей','Detect characters')} · {missingCharacters}</button>
    </div>:<>
      <Steps label={t('Минимум сходства','Min similarity')} value={similarity} onChange={onSimilarity}/>
      {mode==='Visual'&&!profileId&&<Steps label={t('Текстура','Texture')} value={textureMin} min={50} onChange={onTextureMin}/>}
      <Segments label={t('Количество результатов','Result count')} value={limit} options={[[24,'24'],[48,'48'],[100,'100'],['all',t('Все','All')]]} onChange={onLimit}/>
      <Switch label={t('Цвет волос','Hair color')} value={matchHair} onChange={onMatchHair}/>
      {hasCharacter&&<Switch label={t('Тот же персонаж','Same character')} value={matchCharacter} onChange={onMatchCharacter}/>}
      <Row icon={IconPhoto} label={t('Файлы и подготовка','Files & preparation')} onClick={()=>setPrepare(true)}/>
    </>}
  </div>
  {status?.running&&(status.visualOnly||status.charactersOnly)&&<div className="discover-progress">{status.charactersOnly?t('Персонажи','Characters'):t('Текстура','Texture')}: {status.processed||0} / {status.total||0} <button onClick={onCancel}>{t('Остановить','Stop')}</button></div>}
  {loading&&<p role="status" className="discover-progress">{t('Подбираю изображения… Можно продолжать работу.','Matching images… You can keep browsing.')}</p>}
  {!references.length&&<small className="discover-hint">{mode==='Visual'?t('По рисовке: выберите образец или сохранённый набор рисовки — CLIP найдёт работы в похожей художественной манере.','By style: choose a reference image or saved style set — CLIP will find works with a similar artistic style.'):t('По тегам: выберите образец (или нажмите ПКМ → «Искать похожие») — подберёт арты со схожими тегами и деталями.','By tags: pick a sample (or right-click an image → Find similar) to match works with similar tags and details.')}</small>}
  {mode==='Visual'&&!profileId&&missing>0&&!busy&&<small>{t('Для обновлённого поиска подготовьте текстуры: «Настроить» → «Файлы и подготовка». Сохранённые теги останутся.','Prepare textures for enhanced visual search: Options → Files & preparation. Saved tags stay untouched.')}</small>}
 </section>;
}
