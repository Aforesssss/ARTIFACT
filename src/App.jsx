import {applyLibraryDelta} from '../electron/library-view-delta.mjs';
import {hairAffinity} from '../electron/hair-colors.mjs';
import {prepareSearchRecord} from './search-query.mjs';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {visualInputKey,styleReviewKey} from './visual-input-key.mjs';
import {
  IconPin, IconAdjustments, IconBell, IconBook, IconBrain, IconCheck, IconChevronDown, IconChevronLeft,
  IconChevronRight, IconCircleCheck, IconCompass, IconDeviceDesktop,
  IconDots, IconDownload, IconFolder, IconHeart, IconHeartFilled,
  IconLock, IconPhoto, IconPlus, IconSearch, IconSettings, IconSparkles,
  IconUpload, IconX, IconZoomIn, IconStarFilled, IconMinus, IconSquare, IconAdjustmentsHorizontal, IconTrash, IconCopy, IconMenu2, IconUser, IconUserQuestion, IconChecks, IconListCheck, IconPalette,
} from "@tabler/icons-react";

import CharactersPage from "./CharactersPage";
import Gallery from "./Gallery";
import DemoGallery from "./DemoGallery";
import GuideDialog from "./GuideDialog";
import ContextMenu from "./ContextMenu";
import AIInsights from "./AIInsights";
import Viewer from "./Viewer";
import Collections from "./Collections";
import DiscoverControls from "./DiscoverControls";
import Filters from "./Filters";
import ArtworkInfo from "./ArtworkInfo";
import Choice from "./Choice";
import ProfileStudio from "./ProfileStudio";
import UnnamedReview from "./UnnamedReview";
import SearchBox from "./SearchBox";
import ArtCleanup from "./ArtCleanup";
import ActiveFilters from "./ActiveFilters";
import SettingsPanel from "./SettingsPanel";
import PhoneIntake from "./PhoneIntake";
import {filterTokens} from "./filter-tokens.mjs";
import {collectionMembers,collectionStyleMessage} from "./collection-members.mjs";
import {useStyleTemplateReviews} from "./useStyleTemplateReviews";
import {styleTemplateSelection} from "./style-template.mjs";
import {learningDraft} from "./profile-workflow.mjs";
import {MAX_POSITIVE_EXAMPLES} from "../electron/profile-limits.mjs";
import QuickArtworkActions from "./QuickArtworkActions";
import DuplicateReview,{copySelection} from "./DuplicateReview";
import {characterKey} from "./characters";
import { selectArtworks, imageColor, artworkTags, artworkCharacters, tagMatches, artworkHair, sameCharacter } from "./library";
import { useI18n } from "./i18n.js";

const starterArtworks = [
  ["01-orbit", "Orbit", "blue"], ["02-arc", "Arc", "orange"], ["03-phase", "Phase", "purple"]
].map(([file,name,color],k)=>({ id:k+1, name,file:file+".png",src:"./assets/"+file+".png",width:540,height:360,tileRatio:1.5,size:"PNG",bytes:0,demo:true,format:"PNG",tags:["geometry",color],color,rating:0,private:false,favorite:false,category:"Illustration" }));

const styleOptions=["illustration","photography","3d","concept art","comics","anime","realistic","cinematic","pixel art","sketch","painting","watercolor","oil painting","line art","ink","minimalist"];

function ArtworkCard({ artwork, selected, onSelect, onFavorite, onOpen, onContextMenu, onAddSample, sampleAdded, picking, checked, onCheck, score, actionsBusy, addSampleTitle }) {
  const { t } = useI18n();
  const caption=artworkCharacters(artwork).join(", ")||artwork.name;
  return (
    <div role="button" tabIndex={0} className={`art-card ${selected ? "selected" : ""}`} aria-pressed={picking?checked:undefined} onContextMenu={onContextMenu?event=>onContextMenu(event,artwork):undefined} onDoubleClick={picking?undefined:onOpen} onKeyDown={event => { if(event.target!==event.currentTarget)return;if(['Enter',' '].includes(event.key)){event.preventDefault();if(picking)onCheck(artwork.id);else{onSelect(artwork);if(event.key==='Enter')onOpen?.();}} }} style={{ "--tile-ratio": artwork.tileRatio || (artwork.width / artwork.height) }} onClick={() => picking?onCheck(artwork.id):onSelect(artwork)} aria-label={`Open ${artwork.name}`}>
      <img loading="eager" decoding="async" src={artwork.src} alt={artwork.name} onError={event => { event.currentTarget.alt = `File unavailable: ${artwork.name}`; }} />
      <span className="card-hover"><span title={caption}>{caption}</span><span>{artwork.width.toLocaleString()} × {artwork.height.toLocaleString()}</span></span>
      <button className="card-favorite" onClick={(event) => { event.stopPropagation(); onFavorite(artwork.id); }} aria-label={artwork.favorite ? t("Убрать из избранного","Remove from favorites") : t("В избранное","Add to favorites")}>
        {artwork.favorite ? <IconHeartFilled size={20} /> : <IconHeart size={20} />}
      </button>
      {artwork.private && <span className="private-mark"><IconLock size={13} /> {t("Приватное","Private")}</span>}
      {picking && <label className="card-check" onClick={event=>event.stopPropagation()}><input aria-label={t(`Отметить ${artwork.name}`,`Select ${artwork.name}`)} type="checkbox" checked={checked} onChange={()=>onCheck(artwork.id)}/></label>}
      {score!==undefined&&<span className="match-score">{t(`${Math.round(score*100)} баллов`,`${Math.round(score*100)}%`)}</span>}
      {onAddSample&&!picking&&<button className="card-add-sample" title={sampleAdded?t('Уже в образцах','Already in samples'):addSampleTitle||t('Добавить к образцам','Add to samples')} aria-label={t(`Добавить к образцам: ${artwork.name}`,`Add to samples: ${artwork.name}`)} disabled={sampleAdded||actionsBusy} onClick={event=>{event.stopPropagation();onAddSample(artwork);}}>{sampleAdded?<IconCheck size={16}/>:<IconPlus size={16}/>}</button>}
    </div>
  );
}

const noArtwork={id:null,name:'',width:0,height:0,format:'',size:'',tags:[],private:true};

function App() {
  const { lang, isEn, locale, toggleLang, t, tr } = useI18n();
  const dockItems = useMemo(() => [
    ["Library", t("Галерея","Gallery"), IconPhoto, t("Вся библиотека изображений с поиском и фильтрами","All indexed artworks with search and filters")],
    ["Favorites", t("Избранное","Favorites"), IconHeart, t("Работы, отмеченные сердечком","Artworks marked with a heart")],
    ["Discover", "Discover", IconCompass, t("Поиск похожих работ по тегам (WD) или по рисовке и стилю (CLIP)","Find similar artworks by tags (WD) or art style (CLIP)")],
    ["characters", t("Персонажи","Characters"), IconUser, t("Каталог персонажей и обучаемые наборы образцов","Character directory and trainable sample sets")],
    ["Без имени", t("Без имени","Unnamed"), IconUserQuestion, t("Очередь артов без персонажа: автогруппы и подбор кандидатов","Unnamed artworks queue: auto-groups and candidate suggestions")],
    ["Collections", t("Коллекции","Collections"), IconFolder, t("Ручные и умные коллекции по сохранённым фильтрам","Manual and smart collections based on saved filters")],
  ], [t]);
  const extraItems = useMemo(() => [
    ["Разбор артов", t("Разбор артов","Art cleanup"), IconSparkles],
    ["Дубликаты", t("Дубликаты","Duplicates"), IconCopy],
    ["Private", t("Приватное","Private"), IconLock],
    ["Settings", t("Настройки","Settings"), IconSettings],
  ], [t]);
  const contentOptions = useMemo(() => [
    ["All", t("Любой","All")],
    ["SFW", t("Обычный · SFW","SFW · General")],
    ["Suggestive", t("Откровенный без наготы","Suggestive")],
    ["NSFW", t("18+ · NSFW","18+ · NSFW")],
    ["Unrated", t("Не определено","Unrated")],
  ], [t]);
  const [demoOpen,setDemoOpen]=useState(false);
  const [guideOpen,setGuideOpen]=useState(false);
  const [menuHintDismissed,setMenuHintDismissed]=useState(()=>{try{return localStorage.getItem('artifact-menu-hint-seen')==='1';}catch{return false;}});
  const dismissMenuHint=()=>{setMenuHintDismissed(true);try{localStorage.setItem('artifact-menu-hint-seen','1');}catch{}};
  const [artworks, setArtworks] = useState(()=>window.artifact?[]:starterArtworks);
  const [selectedId, setSelectedId] = useState(()=>window.artifact?null:starterArtworks[0].id);
  const artworksById=useMemo(()=>new Map(artworks.map(art=>[art.id,art])),[artworks]);
  const selected=artworksById.get(selectedId)||artworks[0]||noArtwork;
  const {unnamedCount,missingTexture,missingCharacters}=useMemo(()=>{
    const counts={visibleCount:0,favoriteCount:0,unnamedCount:0,missingTexture:0,missingCharacters:0};
    for(const art of artworks){
      if(art.ai&&!art.characterReady)counts.missingCharacters++;
      if(art.private)continue;
      counts.visibleCount++;
      if(art.favorite)counts.favoriteCount++;
      if(!artworkCharacters(art).length)counts.unnamedCount++;
      if(!art.demo&&!art.hasTexture)counts.missingTexture++;
    }
    return counts;
  },[artworks]);
  const setSelected = art => setSelectedId(art.id);
  const [libraryReady,setLibraryReady]=useState(!window.artifact),[startupError,setStartupError]=useState('');
  const [style, setStyle] = useState("All");
  const [characterFilter,setCharacterFilter]=useState(""),[quickArt,setQuickArt]=useState(null),[profileUpdating,setProfileUpdating]=useState(false);
  const [cleanupSeed,setCleanupSeed]=useState([]);
  const [tasteProfiles,setTasteProfiles]=useState([]),[tasteSamples,setTasteSamples]=useState([]),[styleTemplateId,setStyleTemplateId]=useState(""),[styleTemplateScore,setStyleTemplateScore]=useState(75),[includeStyleExamples,setIncludeStyleExamples]=useState(true);
  const [importOpen, setImportOpen] = useState(()=>new URLSearchParams(location.search).get('phone')==='1');
  const [importTab,setImportTab]=useState(()=>new URLSearchParams(location.search).get('phone')==='1'?'phone':'folder'),[intakeIds,setIntakeIds]=useState(null);
  const [scanProgress, setScanProgress] = useState(null);
  const [scanReport, setScanReport] = useState(null);
  const [viewerOpen, setViewerOpen] = useState(()=>new URLSearchParams(location.search).get('screen')==='Viewer');
  const [roots, setRoots] = useState([]);
  const [collections,setCollections]=useState([]);
  const [collectionId,setCollectionId]=useState("");
  const [discoverMode,setDiscoverMode]=useState("Similar");
  const [externalSamples,setExternalSamples]=useState([]);
  const [visualMatches,setVisualMatches]=useState([]),[visualLoading,setVisualLoading]=useState(false);
  const [tagResults,setTagResults]=useState([]),[tagLoading,setTagLoading]=useState(false);const tagCache=useRef(null);
  const [learningFromUnnamed,setLearningFromUnnamed]=useState(false);
  const [unnamedRevision,setUnnamedRevision]=useState(0);
  const [profiles,setProfiles]=useState([]),[learning,setLearning]=useState(null),[styleProfileId,setStyleProfileId]=useState("");
  const [visualSamples,setVisualSamples]=useState(()=>new URLSearchParams(location.search).get('screen')==='Discover'&&!window.artifact?[starterArtworks[0].id]:[]);
  const [similarity,setSimilarity]=useState(30);
  const [resultLimit,setResultLimit]=useState(24);
  const [matchHair,setMatchHair]=useState(true);
  const [matchCharacter,setMatchCharacter]=useState(false);
  const [textureMin,setTextureMin]=useState(75);
  const [samplePicker,setSamplePicker]=useState(false);
  const [sampleAdd,setSampleAdd]=useState(false);
  const [sampleQuery,setSampleQuery]=useState("");
  const [sampleFavorite,setSampleFavorite]=useState(false);
  const [sampleContent,setSampleContent]=useState('All');
  const [sampleStyle,setSampleStyle]=useState('All');
  const [sampleCollection,setSampleCollection]=useState('');
  const [picking,setPicking]=useState(false);
  const [checkedIds,setCheckedIds]=useState([]);
  const [contextMenu,setContextMenu]=useState(null);
  const closeContextMenu=useCallback(()=>setContextMenu(null),[]);
  const openContextMenu=(event,art)=>{
    event.preventDefault();
    setContextMenu({id:art.id,x:event.clientX,y:event.clientY,trigger:event.currentTarget});
  };
  const [deleteReview,setDeleteReview]=useState(false),[duplicateTransfer,setDuplicateTransfer]=useState(null);
  const closeDeleteReview=()=>{setDeleteReview(false);setDuplicateTransfer(null);};
  const [deleting,setDeleting]=useState(false);
  const [duplicateGroups,setDuplicateGroups]=useState([]);
  const [visualCopies,setVisualCopies]=useState([]);
  const [duplicateMode,setDuplicateMode]=useState(()=>new URLSearchParams(location.search).get("screen")==="Copies"?"visual":"exact");
  const [duplicateStatus,setDuplicateStatus]=useState(null);
  const [dataDirectory, setDataDirectory] = useState("");
  const [aiInstalled, setAIInstalled] = useState(false);
  const [aiStatus, setAIStatus] = useState(null);
  const [autoAI, setAutoAI] = useState(false);
  const [colorShare, setColorShare] = useState(.12);
  const [contentRating,setContentRating]=useState("All");
  const [panelVisible,setPanelVisible]=useState(false);

  const [characterReview,setCharacterReview]=useState(null);
  const [characterChoice,setCharacterChoice]=useState("");
  const [characterResults,setCharacterResults]=useState([]);
  const [characterChecked,setCharacterChecked]=useState([]);
  const [characterBusy,setCharacterBusy]=useState(false);
  const [paletteUpdating,setPaletteUpdating]=useState(false);
  const [tagDraft, setTagDraft] = useState("");
  const folderPicker = useRef(null);
  const [activeNav,setActiveNav]=useState(()=>{
    const params=new URLSearchParams(location.search);
    if(params.get('review')==='unnamed')return 'Без имени';
    switch(params.get('screen')){
      case 'Discover':return 'Discover';
      case 'Copies':return 'Дубликаты';
      case 'Taste':return 'Разбор артов';
      default:return 'Library';
    }
  });
  const [rightTab, setRightTab] = useState("Filters");
  const [search, setSearch] = useState("");
  const [semantic,setSemantic]=useState(false),[clipQuery,setClipQuery]=useState("");
  const [clipResult,setClipResult]=useState(null),[clipBusy,setClipBusy]=useState(false);
  const semanticActive=semantic&&activeNav==="Library";
  const runClipSearch=async event=>{
    event.preventDefault();
    const query=clipQuery.trim();
    if(!query||clipBusy)return;
    setClipBusy(true);
    setClipResult(null);
    try{setClipResult({query,matches:await window.artifact.clipSearch(query)});}
    catch(error){setClipResult({query,error:tr(error.message.replace(/^Error invoking remote method '[^']+': Error: /,''))});}
    finally{setClipBusy(false);}
  };
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("Recently Added");
  const [orientation, setOrientation] = useState("All");
  const [resolution, setResolution] = useState("All");
  const [colorFilter, setColorFilter] = useState("");
  const [rating, setRating] = useState(0);
  const [contentType, setContentType] = useState("All");
  const [columnCount,setColumnCount]=useState(6);
  const [notice, setNotice] = useState("");
  const filePicker = useRef(null);
  const searchInput = useRef(null);
  const qaShown=useRef(false);
  useEffect(()=>{if(new URLSearchParams(location.search).get("screen")!=="Profiles"||qaShown.current||!artworks.length||window.artifact&&artworks[0].demo)return;qaShown.current=true;setLearning(profiles.find(p=>p.kind==="character")||{kind:"character",name:"Новый персонаж",positiveIds:artworks.slice(0,3).map(item=>item.id),auto:false});},[artworks,profiles]);
  useEffect(()=>{
    if(!viewerOpen&&!importOpen&&!samplePicker&&!deleteReview&&!characterReview&&!learning&&!quickArt)return;
    const dialogs=[...document.querySelectorAll('[role="dialog"]')],dialog=dialogs.at(-1);if(!dialog)return;
    const previous=document.activeElement;
    const focusable=()=>[...dialog.querySelectorAll('button,input,select,[tabindex="0"]')].filter(node=>!node.disabled&&node.getClientRects().length);
    (viewerOpen?dialog.querySelector('[aria-label="Close viewer"]'):dialog.querySelector('input:not([type="checkbox"])')||focusable()[0])?.focus();
    const trap=event=>{if(event.key!=='Tab')return;const nodes=focusable();if(!nodes.length)return;const first=nodes[0],last=nodes.at(-1);if(event.shiftKey&&(document.activeElement===first||!dialog.contains(document.activeElement))){event.preventDefault();last.focus();}else if(!event.shiftKey&&(document.activeElement===last||!dialog.contains(document.activeElement))){event.preventDefault();first.focus();}};
    document.addEventListener('keydown',trap);return()=>{document.removeEventListener('keydown',trap);if(previous?.isConnected)previous.focus();};
  },[viewerOpen,importOpen,samplePicker,deleteReview,characterReview,learning,quickArt]);

  useEffect(() => {
    const onShortcut = (event) => {
      if (event.key === "Escape") { setViewerOpen(false); setImportOpen(false);setSamplePicker(false);if(!characterBusy)setCharacterReview(null);if(!deleting)closeDeleteReview(); }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if(!learning&&!characterReview&&!quickArt)searchInput.current?.focus();
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, [deleting,characterBusy,learning,quickArt]);

  useEffect(()=>{
    let index=0,handle,stopped=false;
    const schedule=window.requestIdleCallback?fn=>window.requestIdleCallback(fn):fn=>setTimeout(fn,25);
    const cancel=window.cancelIdleCallback?window.cancelIdleCallback.bind(window):clearTimeout;
    const warm=()=>{const start=performance.now();while(!stopped&&index<artworks.length&&performance.now()-start<6)prepareSearchRecord(artworks[index++]);if(!stopped&&index<artworks.length)handle=schedule(warm);};
    handle=schedule(warm);return()=>{stopped=true;cancel(handle);};
  },[artworks]);
  const filteredSearch=useDeferredValue(semanticActive?"":search);
  const references=useMemo(()=>visualSamples.map(id=>artworksById.get(id)||externalSamples.find(item=>item.id===id)).filter(Boolean),[visualSamples,artworksById,externalSamples]);
  const selectedCollection=collections.find(item=>item.id===collectionId);
  const samplePickerCollection=collections.find(item=>item.id===sampleCollection);
  const neededStyles=useMemo(()=>{
    const visibleCollections=activeNav==='Collections'?(collectionId?[selectedCollection]:collections):[];
    const relevant=samplePicker?[...visibleCollections,samplePickerCollection]:visibleCollections;
    return [...new Set([styleTemplateId,...relevant.map(collection=>collection?.rule?.styleTemplateId)].filter(Boolean))];
  },[activeNav,collectionId,selectedCollection,collections,samplePicker,samplePickerCollection,styleTemplateId]);
  const discoverProfile=profiles.find(profile=>profile.id===styleProfileId);
  const discoverVisualActive=activeNav==='Discover'&&discoverMode==='Visual';
  const usesVisual=neededStyles.length>0||discoverVisualActive;
  const visualKey=useMemo(()=>usesVisual?visualInputKey(artworks):'',[artworks,usesVisual]);
  const discoverProfileKey=useMemo(()=>discoverVisualActive?styleReviewKey(discoverProfile,artworksById):'',
    [discoverVisualActive,discoverProfile,artworksById]);
  const styleReviews=useStyleTemplateReviews(neededStyles,profiles,artworksById,visualKey);
  const liveStyle=styleReviews.get(styleTemplateId);
  const styleTemplateIds=useMemo(()=>styleTemplateSelection(liveStyle?.profile,liveStyle?.matches||[],
    {minimum:styleTemplateScore,includeExamples:includeStyleExamples}),[liveStyle,styleTemplateScore,includeStyleExamples]);
  const templateItems=useMemo(()=>!styleTemplateId?artworks:artworks.filter(item=>styleTemplateIds.has(item.id)),[artworks,styleTemplateId,styleTemplateIds]);
  const eligible=useMemo(()=>selectArtworks(templateItems,{characterFilter,style,search:filteredSearch,colorFilter,colorShare,orientation,resolution,rating,contentType,contentRating,sort:'Relevance'}),[templateItems,characterFilter,style,filteredSearch,colorFilter,colorShare,orientation,resolution,rating,contentType,contentRating]);
  const eligibleById=useMemo(()=>new Map(eligible.map(item=>[item.id,item])),[eligible]);
  const hasCharacter=references.some(ref=>artworkCharacters(ref).length>0);
  useEffect(()=>{
    if(activeNav!=="Discover"||discoverMode!=="Similar"){setTagLoading(false);return;}
    const cached=tagCache.current;
    if(cached&&cached.items===eligible&&cached.refs===references&&cached.hair===matchHair&&cached.character===matchCharacter){setTagResults(cached.matches);setTagLoading(false);return;}
    if(!references.length){setTagResults([]);setTagLoading(false);return;}
    let worker,stale=false;setTagLoading(true);setTagResults([]);
    const timer=setTimeout(()=>{
      worker=new Worker(new URL('./tag-search-worker.mjs',import.meta.url),{type:'module'});
      worker.onmessage=event=>{if(stale)return;if(event.data.error)setNotice(event.data.error);else{setTagResults(event.data.matches);tagCache.current={items:eligible,refs:references,hair:matchHair,character:matchCharacter,matches:event.data.matches};}setTagLoading(false);worker.terminate();};
      worker.onerror=()=>{if(!stale){setNotice(t('Не удалось выполнить поиск по тегам. Повторите поиск.','Tag search failed. Please try again.'));setTagLoading(false);}worker.terminate();};
      const project=i=>({id:i.id,private:i.private,tags:i.tags,autoTags:i.autoTags,rejectedTags:i.rejectedTags,characters:i.characters,manualCharacters:i.manualCharacters,profileCharacters:i.profileCharacters,rejectedCharacters:i.rejectedCharacters,mtime:i.mtime,bytes:i.bytes});
      worker.postMessage({items:eligible.map(project),references:references.map(project),matchHair,matchCharacter});
    },150);
    return()=>{stale=true;clearTimeout(timer);worker?.terminate();};
  },[activeNav,discoverMode,eligible,references,matchHair,matchCharacter]);
  const visualEligible=useMemo(()=>{
    const refHair=matchHair?references.map(artworkHair):[];
    const results=[];
    for(const match of visualMatches){
      const art=eligibleById.get(match.id);
      if(!art||!match.prepared||(!styleProfileId&&match.texture<textureMin/100))continue;
      if(matchCharacter&&!references.every(ref=>sameCharacter(ref,art)))continue;
      if(!refHair.length){results.push(match);continue;}
      const hair=artworkHair(art);
      const factor=Math.min(...refHair.map(ref=>hairAffinity(ref,hair)));
      results.push({...match,score:match.score*factor});
    }
    return refHair.length?results.sort((a,b)=>b.score-a.score):results;
  },[visualMatches,eligibleById,references,matchHair,matchCharacter,textureMin,styleProfileId]);
  const matches=useMemo(()=>activeNav!=="Discover"?[]:(discoverMode==="Visual"?visualEligible:tagResults).filter(match=>match.score>=similarity/100).slice(0,resultLimit==="all"?Infinity:resultLimit),[activeNav,discoverMode,visualEligible,tagResults,similarity,resultLimit]);
  const checkedSet=useMemo(()=>new Set(checkedIds),[checkedIds]);
  const matchScores=useMemo(()=>new Map(matches.map(m=>[m.id,m.score])),[matches]);
  const sourceItems=useMemo(()=>activeNav==="Discover"?matches.map(match=>artworksById.get(match.id)).filter(Boolean):activeNav==="Дубликаты"?(duplicateMode==="exact"?duplicateGroups:visualCopies).flatMap(ids=>ids.map(id=>artworksById.get(id)).filter(Boolean)):activeNav==="Без анализа"?artworks.filter(item=>!item.ai&&!item.demo):templateItems,[artworks,artworksById,templateItems,activeNav,matches,duplicateGroups,duplicateMode,visualCopies]);
  const currentDuplicateGroups=duplicateMode==="exact"?duplicateGroups:visualCopies;
  const collectionItems=useMemo(()=>activeNav==="Collections"&&collectionId?collectionMembers(sourceItems,selectedCollection,styleReviews):sourceItems,[activeNav,collectionId,sourceItems,selectedCollection,styleReviews]);
  const intakeItems=useMemo(()=>{if(!intakeIds||activeNav!=="Library")return collectionItems;const ids=new Set(intakeIds);return collectionItems.filter(item=>ids.has(item.id));},[collectionItems,intakeIds,activeNav]);
  const visibleClip=clipResult?.query===clipQuery.trim()?clipResult:null;
  const clipItems=useMemo(()=>{
    if(!semanticActive||!clipQuery.trim())return intakeItems;
    const available=new Map(intakeItems.map(item=>[item.id,item]));
    return (visibleClip?.matches||[]).map(match=>available.get(match.id)).filter(Boolean);
  },[intakeItems,semanticActive,clipQuery,visibleClip]);
  const filtered = useMemo(() => selectArtworks(clipItems, { activeNav, characterFilter, style, search:filteredSearch, colorFilter, colorShare, orientation, resolution, rating, contentType, contentRating, sort:activeNav==="Discover"||semanticActive&&clipQuery.trim()?"Relevance":sort }), [clipItems, semanticActive,clipQuery,activeNav, characterFilter, style, filteredSearch, colorFilter, colorShare, orientation, resolution, rating, contentType, contentRating, collectionId,sort]);
  const filteredIds=useMemo(()=>new Set(filtered.map(item=>item.id)),[filtered]);
  const viewerItems=activeNav==="Дубликаты"?sourceItems.filter(item=>!item.private):filtered;
  useEffect(() => { if (activeNav!=="Дубликаты"&&filtered.length && !filteredIds.has(selectedId)) setSelectedId(filtered[0].id); }, [filtered,filteredIds,selectedId,activeNav]);
  const knownNames=useMemo(()=>[...new Set(artworks.filter(item=>activeNav==='Private'?item.private:!item.private).flatMap(artworkCharacters))].sort(),[artworks,activeNav]);
  const commonTags=useMemo(()=>{const counts=new Map();for(const art of artworks.filter(item=>activeNav==='Private'?item.private:!item.private))for(const tag of artworkTags(art))counts.set(tag,(counts.get(tag)||0)+1);return [...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([tag])=>tag);},[artworks,activeNav]);
  const refreshSequence=useRef(0),streamVersion=useRef(0),streamUpdates=useRef(new Map()),librarySnapshot=useRef({});
  const refreshLibrary = async () => {
    const request=++refreshSequence.current,version=streamVersion.current;
    const base=librarySnapshot.current;
    const data = await window.artifact.list(base.revision);
    if(request!==refreshSequence.current)return;
    let items=data.items??base.items??[];
    if(data.itemDelta)items=applyLibraryDelta(items,data.itemDelta);
    librarySnapshot.current={revision:data.revision,items};
    const updates=new Map([...streamUpdates.current].filter(([,entry])=>entry.version>version).map(([id,entry])=>[id,entry.item]));
    data.items=items.map(item=>{const next=updates.has(item.id)?updates.get(item.id):item;updates.delete(item.id);return next;}).filter(Boolean);data.items.unshift(...[...updates.values()].filter(Boolean));
    for(const [id,entry] of streamUpdates.current)if(entry.version<=version)streamUpdates.current.delete(id);
    setProfiles(data.profiles||[]);setTasteProfiles(data.tasteProfiles||[]);setTasteSamples(data.tasteSamples||[]);setDuplicateGroups(data.duplicateGroups||[]);setVisualCopies(data.visualCopies||[]);setCollections(data.collections||[]);setRoots(data.roots); setDataDirectory(data.directory); setAIInstalled(data.aiInstalled);if(data.aiPaused)setAIStatus(current=>current?.running?current:{...current,cancelled:true,pending:data.pendingAnalysis}); setAutoAI(data.autoAI); setColumnCount(data.columnCount||6);
    setArtworks(data.items);setSelectedId(current=>data.items.some(item=>item.id===current)?current:data.items[0]?.id);setStartupError('');setLibraryReady(true);
  };
  useEffect(() => {
    if (window.artifact) {
      refreshLibrary().catch(error => {setStartupError(error.message);setNotice(error.message);});
      const stopScan=window.artifact.onProgress(value=>{setScanProgress(value);if(!value.running)refreshLibrary().catch(error=>setNotice(error.message));});
      const stopPalette=window.artifact.onPaletteProgress(setPaletteUpdating);
      const stopDuplicates=window.artifact.onDuplicatesProgress(setDuplicateStatus);
      const stopAI=window.artifact.onAIProgress(value=>{setAIStatus(value); if(value.running===false) refreshLibrary().catch(error=>setNotice(error.message));});
      const stopUpdates=window.artifact.onLibraryUpdated(value=>{if(value.message)setNotice(value.message);if(value.removedIds?.length){const removed=new Set(value.removedIds),version=++streamVersion.current;for(const id of removed)streamUpdates.current.set(id,{item:null,version});setArtworks(current=>current.filter(item=>!removed.has(item.id)));setCheckedIds(current=>current.filter(id=>!removed.has(id)));}if(value.items){const version=++streamVersion.current;for(const item of value.items)streamUpdates.current.set(item.id,{item,version});setArtworks(current=>{const updated=new Map(value.items.map(item=>[item.id,item]));const existing=current.filter(item=>!item.demo).map(item=>{const replacement=updated.get(item.id);updated.delete(item.id);return replacement||item;});return [...updated.values(),...existing];});}else refreshLibrary().catch(error=>setNotice(error.message));});
      return ()=>{stopScan();stopAI();stopUpdates();stopPalette();stopDuplicates();};
    }
  }, []);
  useEffect(() => {
    // Demonstration crops have real dimensions; semantic tags remain manual samples.
    if (window.artifact || artworks !== starterArtworks) return;
    Promise.all(starterArtworks.map(async art => {
      const response = await fetch(art.src); const blob = await response.blob();
      const bitmap = await createImageBitmap(blob); const width = bitmap.width, height = bitmap.height; const color = imageColor(bitmap); bitmap.close();
      return { ...art, width, height, color, format: 'PNG', bytes: blob.size, size: `${(blob.size/1048576).toFixed(2)} MB`, file: art.src.split('/').pop(), demo: true };
    })).then(items => setArtworks(current => current === starterArtworks ? items : current)).catch(error => setNotice(error.message));
  }, []);
  const editArtwork = async (id, changes) => {
    try {
      const saved=window.artifact&&!artworksById.get(id)?.demo
        ?await window.artifact.edit(id,changes):null;
      if(saved)streamUpdates.current.set(id,{item:saved,version:++streamVersion.current});
      const edited=Object.fromEntries(Object.entries(changes).map(([field,value])=>[field,saved?.[field]??value]));
      if(Array.isArray(changes.characters))edited.manualCharacters=saved?.manualCharacters??changes.characters;
      setArtworks(items=>items.map(art=>art.id===id?{...art,...edited}:art));
      return true;
    } catch (error) { setNotice(t(`Не удалось сохранить: ${error.message}`,`Could not save: ${error.message}`));return false; }
  };
  const installAI = async () => {
    try { setAIStatus({installing:true}); const result=await window.artifact.installAI();setAIInstalled(result.installed);setAIStatus(null); }
    catch(error){setAIStatus({error:error.message});}
  };
  const analyzeAI = async (id,force=false) => {
    try {setAIStatus({running:true,processed:0,total:0});const report=await window.artifact.analyzeAI(id,force);setAIStatus(report);await refreshLibrary();}
    catch(error){setAIStatus({error:error.message});}
  };
  const changeAutoAI = async enabled => {try {await window.artifact.autoAI(enabled);setAutoAI(enabled);}catch(error){setNotice(error.message);}};
  const togglePanel=async()=>{const next=!panelVisible;setPanelVisible(next);try{await window.artifact?.panel(next);}catch(error){setNotice(error.message);}};
  const openPanel=tab=>{setRightTab(tab);setPanelVisible(true);window.artifact?.panel(true).catch(error=>setNotice(error.message));};
  const removeFolder=async root=>{try{const result=await window.artifact.removeRoot(root);if(result){await refreshLibrary();setNotice(t(`Убрано из индекса: ${result.removed} изображений. Оригиналы не изменены.`,`Removed ${result.removed} images from the index. Original files are unchanged.`));}}catch(error){setNotice(error.message);}};
  useEffect(()=>{
    if(activeNav!=="Discover"||discoverMode!=="Visual"||!window.artifact){setVisualLoading(false);return;}
    let stale=false;setVisualLoading(true);setVisualMatches([]);
    const timer=setTimeout(()=>{
      (styleProfileId?window.artifact.scanProfile(styleProfileId,false).then(result=>{if(!stale&&result.message)setNotice(result.message);return (result.matches||[]).map(match=>({...match,prepared:true,texture:1}));}):window.artifact.similarVisual(visualSamples))
      .then(items=>{if(!stale)setVisualMatches(items);}).catch(error=>{if(!stale)setNotice(error.message);}).finally(()=>{if(!stale)setVisualLoading(false);});
    },300);
    return()=>{stale=true;clearTimeout(timer);};
  },[activeNav,discoverMode,visualSamples,styleProfileId,visualKey,discoverProfileKey]);
  const buildVisualIndex=async()=>{try{setAIStatus({running:true,visualOnly:true});const report=await window.artifact.buildVisualIndex();setAIStatus(report);await refreshLibrary();}catch(error){setAIStatus({error:error.message});}};
  const buildCharacters=async()=>{try{setAIStatus({running:true,charactersOnly:true});const report=await window.artifact.buildCharacters();setAIStatus(report);await refreshLibrary();}catch(error){setAIStatus({error:error.message});}};
  const externalSample=async()=>{setStyleProfileId("");try{const item=await window.artifact.searchSample();if(item){setExternalSamples(items=>[...items.slice(-7),item]);setVisualSamples([item.id]);}}catch(error){setNotice(error.message);}};
  const addSample=art=>{if(styleProfileId){addToStyle(art,styleProfileId).catch(error=>setNotice(error.message));return;}setStyleProfileId("");if(art.private)return;if(visualSamples.includes(art.id))return;if(visualSamples.length>=40){setNotice(t('Можно добавить до 40 образцов','Up to 40 samples can be added'));return;}setVisualSamples(ids=>[...ids,art.id]);};
  const revealArt=art=>window.artifact&&art.path?window.artifact.reveal(art.id).catch(error=>setNotice(error.message)):null;
  const reviewTrash=art=>{setDuplicateTransfer(null);setCheckedIds([art.id]);setDeleteReview(true);};
  const findCharacter=async art=>{setCharacterReview(art);setCharacterChoice(artworkCharacters(art)[0]||'');setCharacterChecked(artworkCharacters(art).length?[]:[art.id]);setCharacterResults([]);setCharacterBusy(true);try{const result=window.artifact?await window.artifact.characterCandidates(art.id):tagMatches(artworks,[art],{minScore:0,limit:100});setCharacterResults(result);}catch(error){setNotice(error.message);}finally{setCharacterBusy(false);}};
  const openLearning=(kind='character',art=selected,ids=null,nameOverride)=>{setViewerOpen(false);setCharacterReview(null);setLearning(learningDraft({kind,art,ids,profiles,styleProfileId,visualSamples,items:artworks,nameOverride:kind==='character'?(nameOverride??artworkCharacters(art)[0]??''):''}));};
  const profileDone=async(profile,result,preserve=false)=>{if(window.artifact)await refreshLibrary();if(profile?.kind==='style'){setStyleProfileId(profile.id);setVisualSamples(profile.positiveIds);setDiscoverMode('Visual');setMatchHair(false);setMatchCharacter(false);if(!preserve)setSimilarity(60);setVisualMatches((result.matches||[]).map(match=>({...match,prepared:true,texture:1})));setActiveNav('Discover');if(!preserve)clearFilters();}if(profile?.kind==='character')setNotice(t(`Набор ${profile.name}: автоимён ${result.assigned||0}, кандидатов ${result.matches?.length||0}`,`Set ${profile.name}: ${result.assigned||0} auto-named, ${result.matches?.length||0} candidates`));};
  const addToStyle=async(art,id)=>{if(profileUpdating)throw Error(t("Набор уже обновляется","Set is already updating"));if(!window.artifact)throw Error(t('Наборы сохраняются в desktop-приложении','Sample sets are saved in the desktop app'));setProfileUpdating(true);try{const result=await window.artifact.addProfileSamples(id,[art.id]);await profileDone(result.profile,result,activeNav==="Discover");setNotice(t(`Добавлено в набор рисовки ${result.profile.name}`,`Added to style set ${result.profile.name}`));}finally{setProfileUpdating(false);}};
  const quickAssign=async(art,name)=>{const key=characterKey(name);if(window.artifact&&!art.demo){await window.artifact.assignCharacter([art.id],key);await refreshLibrary();}else await editArtwork(art.id,{characters:[...new Set([...artworkCharacters(art),key])]});setNotice(t(`Имя назначено: ${key}`,`Assigned name: ${key}`));};
  const quickLearn=(art,name)=>{const key=characterKey(name||artworkCharacters(art)[0]||'');const p=profiles.find(p=>p.kind==='character'&&p.name===key);if(p&&p.positiveIds.length>=MAX_POSITIVE_EXAMPLES&&!p.positiveIds.includes(art.id)){setNotice(t("В наборе уже 200 образцов. Уберите лишние в окне набора.","This set already has 200 samples. Remove some in the sample studio."));return;}setLearning(p?{...p,positiveIds:[...new Set([...p.positiveIds,art.id])].slice(0,MAX_POSITIVE_EXAMPLES),negativeIds:p.negativeIds.filter(id=>id!==art.id)}:{kind:'character',name:key,positiveIds:[art.id]});};
  const applyCharacter=async()=>{const name=characterKey(characterChoice);if(!name||!characterChecked.length)return;setCharacterBusy(true);try{if(window.artifact&&!characterReview.demo){await window.artifact.assignCharacter(characterChecked,name);await refreshLibrary();}else{setArtworks(items=>items.map(item=>characterChecked.includes(item.id)?{...item,characters:[...new Set([...artworkCharacters(item),name])]}:item));}setNotice(t(`Имя добавлено: ${characterChecked.length} изображений`,`Assigned name to ${characterChecked.length} images`));setCharacterReview(null);}catch(error){setNotice(error.message);}finally{setCharacterBusy(false);}};

  const changeFilter=(key,value)=>({style:setStyle,orientation:setOrientation,resolution:setResolution,colorFilter:setColorFilter,colorShare:setColorShare,rating:setRating,search:setSearch,contentRating:setContentRating,characterFilter:setCharacterFilter,styleTemplateId:setStyleTemplateId,styleTemplateScore:setStyleTemplateScore,includeStyleExamples:setIncludeStyleExamples}[key]?.(value));
  const pickSample=art=>{setStyleProfileId("");setVisualSamples(ids=>sampleAdd?[...new Set([...ids,art.id])].slice(0,40):[art.id]);setSamplePicker(false);};
  const findSimilar=art=>{setStyleProfileId("");if(art.private){setNotice(t("Приватные изображения не участвуют в Discover","Private images are excluded from Discover"));return;}setActiveNav("Discover");setVisualSamples([art.id]);clearFilters();setPicking(false);setCheckedIds([]);};
  const toggleChecked=id=>setCheckedIds(ids=>ids.includes(id)?ids.filter(value=>value!==id):[...ids,id]);
  const scanDuplicates=async()=>{try{setDuplicateStatus({running:true,processed:0});const result=await window.artifact.findDuplicates();setDuplicateGroups(result.groups);setVisualCopies(result.visualCopies||[]);setDuplicateStatus(result);setNotice(t(`Точных групп: ${result.groups.length}; визуальных копий: ${result.visualCopies?.length||0}. Ошибок: ${result.errors.length}`,`Exact groups: ${result.groups.length}; visual copies: ${result.visualCopies?.length||0}. Errors: ${result.errors.length}`));}catch(error){setDuplicateStatus({running:false,error:error.message});setNotice(error.message);}};
  const trashSelection=async()=>{try{setDeleting(true);const result=await window.artifact.trash(checkedIds,duplicateTransfer);if(result){setCheckedIds(result.errors.map(item=>item.id));await refreshLibrary();setNotice(t(`В корзину: ${result.removed.length}.${result.survivorId?" Разметка перенесена.":""}${result.missing?.length?` Уже удалены с диска, убраны из библиотеки: ${result.missing.length}.`:""} Ошибок: ${result.errors.length}${result.errors[0]?`. ${result.errors[0].path}: ${result.errors[0].message}`:""}`,`Moved to Trash: ${result.removed.length}.${result.survivorId?" Metadata transferred.":""}${result.missing?.length?` Already missing from disk, removed from index: ${result.missing.length}.`:""} Errors: ${result.errors.length}${result.errors[0]?`. ${result.errors[0].path}: ${result.errors[0].message}`:""}`));closeDeleteReview();}}catch(error){setNotice(error.message);}finally{setDeleting(false);}};
  useEffect(()=>{setCheckedIds(ids=>ids.filter(id=>artworksById.has(id)));},[artworksById]);
  const createCollection=async(name,rule)=>{
    let created;
    try{
      created=window.artifact?await window.artifact.createCollection(name,rule):{id:crypto.randomUUID(),name,rule};
    }catch(error){setNotice(error.message);return null;}
    setCollections(items=>items.some(item=>item.id===created.id)?items:[...items,created]);
    if(window.artifact)await refreshLibrary().catch(error=>setNotice(error.message));
    return created;
  };
  const createCollectionForArt=async(name,art)=>{
    const collection=await createCollection(name,null);
    if(!collection)return false;
    if(!await editArtwork(art.id,{collectionIds:[...(art.collectionIds||[]),collection.id]})){
      setNotice(t(`Коллекция «${collection.name}» создана. Добавить изображение не удалось.`,`Collection "${collection.name}" created, but adding the image failed.`));
    }
    return true;
  };
  const renameCollection=async(id,name,rule)=>{try{if(window.artifact){await window.artifact.renameCollection(id,name,rule);await refreshLibrary();}else setCollections(items=>items.map(item=>item.id===id?{...item,name,...(rule!==undefined?{rule}:{})}:item));}catch(error){setNotice(error.message);}};
  const deleteCollection=async id=>{try{if(window.artifact){await window.artifact.deleteCollection(id);await refreshLibrary();}else setCollections(items=>items.filter(item=>item.id!==id));}catch(error){setNotice(error.message);}};
  const updateFavorite=id=>{
    const art=artworksById.get(id);
    if(art)return editArtwork(id,{favorite:!art.favorite});
  };
  const runFolderImport = async (reindex = false) => {
    if (!window.artifact) { folderPicker.current?.click(); return; }
    try {
      setScanReport(null);
      const report = await (reindex ? window.artifact.reindex() : window.artifact.importFolder());
      if (!report) return;
      setScanReport(report); await refreshLibrary(); clearFilters(); setActiveNav('Library');
      setNotice(t(`${report.cancelled ? 'Сканирование остановлено' : 'Сканирование завершено'}: добавлено ${report.added}, без изменений ${report.skipped}, ошибок ${report.errors.length}. Оригиналы остаются на месте.`,`${report.cancelled ? 'Scan stopped' : 'Scan finished'}: ${report.added} indexed, ${report.skipped} unchanged, ${report.errors.length} errors. Originals stay in place.`));
    } catch (error) { setNotice(t(`Ошибка импорта: ${error.message}`,`Import failed: ${error.message}`)); }
  };
  const clearFilters = () => { setIntakeIds(null); setStyleTemplateId(""); setCharacterFilter(""); setCategory("All"); setStyle("All"); setSearch("");setClipQuery(""); setOrientation("All"); setResolution("All"); setColorFilter(""); setRating(0); setContentType("All"); setContentRating("All"); };
  const chooseNav = (label) => {
    setTools(false);
    closeContextMenu();
    setIntakeIds(null);setActiveNav(label);setCollectionId("");setPicking(false);setCheckedIds([]);if(label==="Discover"){clearFilters();if(!visualSamples.length&&!selected.private)setVisualSamples([selected.id]);}if(label==="Дубликаты"||label==="Разбор артов")clearFilters();
    if (label==="Settings") setNotice("");
    else setNotice("");
  };
  const addLocalFiles = async (event) => {
    const files = [...(event.target.files || [])].filter((file) => file.type.startsWith("image/"));
    const additions = await Promise.all(files.map((file, index) => new Promise((resolve) => {
      const src = URL.createObjectURL(file);
      const probe = new Image();
      probe.onload = () => resolve({ id: crypto.randomUUID(), name: file.name.replace(/\.[^.]+$/, ""), file: file.name, src, width: probe.naturalWidth, height: probe.naturalHeight, size: `${(file.size / 1024 / 1024).toFixed(1)} MB`, format: file.name.split(".").pop().toUpperCase().replace("JPEG", "JPG"), tags: [], color: imageColor(probe), addedAt: Date.now(), bytes: file.size, demo: true, rating: 0, private: false, favorite: false, shape: probe.naturalWidth === probe.naturalHeight ? "square" : probe.naturalWidth > probe.naturalHeight ? "landscape" : "portrait", category: "Other", place: "imported" });
      probe.onerror = () => { URL.revokeObjectURL(src); resolve(null); };
      probe.src = src;
    })));
    const valid = additions.filter(Boolean);
    if (valid.length) { setArtworks((items) => [...valid, ...items]); setActiveNav("Library"); setNotice(`${valid.length} image${valid.length === 1 ? "" : "s"} added for this session. Originals stay where they are.`); setSelected(valid[0]); }
    event.target.value = "";
  };
  const openImport = () => {setImportTab("folder");setImportOpen(true);};
  const openPhone = () => {setImportTab("phone");setImportOpen(true);};
  const showIntake=async ids=>{try{await refreshLibrary();clearFilters();setCollectionId("");setActiveNav("Library");setIntakeIds(ids);setImportOpen(false);}catch(error){setNotice(error.message);}};
  const filterChips=filterTokens({characterFilter,style,orientation,resolution,colorFilter,rating,contentType,contentRating,styleTemplateId},{profiles,contentOptions,lang});
  const isPeople=activeNav==="characters";
  const isUnnamed=activeNav==="Без имени";
  const inspectorShown=!isPeople&&!isUnnamed&&panelVisible&&(activeNav!=="Settings"||rightTab==="AI Insights");
  const activeFilters = [!!styleTemplateId,!!characterFilter,category !== "All", style !== "All", !!search.trim(), orientation !== "All", resolution !== "All", !!colorFilter, !!rating, contentType !== "All", contentRating !== "All"].filter(Boolean).length;

  const filterValues={styleTemplateId,styleTemplateScore,includeStyleExamples,characterFilter,style,orientation,resolution,colorFilter,colorShare,rating,search,contentRating};
  const ruleSearch=semanticActive?'':search.trim();
  const saveSmartCollection=async name=>{
    const rule={search:ruleSearch,favorite:activeNav==='Favorites',rating,characterFilter,
      style,contentRating,orientation,resolution,colorFilter,colorShare,styleTemplateId,styleTemplateScore,includeStyleExamples};
    const collection=await createCollection(name,rule);
    if(collection)setNotice(t(`Умная коллекция «${collection.name}» создана`,`Smart collection "${collection.name}" created`));
    return !!collection;
  };
  const canSaveSmart=!!ruleSearch||activeNav==='Favorites'||filterChips.some(token=>token.key!=='contentType');
  const selectedCollectionStatus=collectionStyleMessage(selectedCollection,styleReviews,lang);
  const sampleCollectionStatus=collectionStyleMessage(samplePickerCollection,styleReviews,lang);

  const actionsBusy=aiStatus?.running||scanProgress?.running||duplicateStatus?.running||deleting||profileUpdating;
  const showBatch=activeNav!=="Разбор артов"&&(activeNav!=="Collections"||collectionId);
  const menuArt=contextMenu&&artworksById.get(contextMenu.id);
  const openArtwork=art=>{setSelected(art);setViewerOpen(true);};
  const clearSelection=()=>setCheckedIds([]);
  const learnSelected=kind=>openLearning(kind,artworksById.get(checkedIds[0])||selected,checkedIds);
  const cleanupSelected=()=>{setCleanupSeed(checkedIds);chooseNav("Разбор артов");};
  const reviewSelected=()=>{setDuplicateTransfer(null);setDeleteReview(true);};
  const batchActions=[
    {id:"character",label:t("Набор персонажа","Character set"),icon:IconUser,onClick:()=>learnSelected("character")},
    {id:"style",label:t("Набор рисовки","Style set"),icon:IconPalette,onClick:()=>learnSelected("style")},
    {id:"cleanup",label:t("Похожие для очистки","Find similar for cleanup"),icon:IconSparkles,onClick:cleanupSelected,disabled:checkedIds.length>40},
    {id:"clear",label:t("Снять выбор","Clear selection"),icon:IconX,onClick:clearSelection},
    {id:"trash",label:t("В корзину…","Move to Trash…"),icon:IconTrash,onClick:reviewSelected,danger:true,disabled:!window.artifact||actionsBusy},
  ];
  const menuForBatch=!!(picking&&menuArt&&checkedSet.has(menuArt.id));
  const artworkActions=menuArt&&!menuForBatch?[
    {id:"open",label:t("Открыть изображение","Open image"),icon:IconZoomIn,onClick:()=>openArtwork(menuArt)},
    {id:"favorite",label:menuArt.favorite?t("Убрать из избранного","Remove from favorites"):t("В избранное","Add to favorites"),icon:menuArt.favorite?IconHeartFilled:IconHeart,onClick:()=>updateFavorite(menuArt.id)},
    {id:"character",label:t("Персонаж и набор…","Character & style set…"),icon:IconUser,onClick:()=>setQuickArt(menuArt),disabled:actionsBusy||menuArt.private},
    {id:"collections",label:t("Коллекции","Collections"),icon:IconFolder,submenu:true},
    {id:"similar",label:t("Искать похожие","Find similar"),icon:IconSearch,onClick:()=>findSimilar(menuArt),disabled:menuArt.private},
    {id:"reveal",label:t("Показать в папке","Show in folder"),icon:IconFolder,onClick:()=>revealArt(menuArt),disabled:!window.artifact||!menuArt.path},
    {id:"trash",label:t("Перенести оригинал в корзину…","Move original to Trash…"),icon:IconTrash,onClick:()=>reviewTrash(menuArt),danger:true,disabled:!window.artifact||menuArt.demo||actionsBusy},
  ]:null;
  const manualCollections=menuArt&&!menuForBatch?collections.filter(item=>!item.rule).map(({id,name})=>({id,name,checked:menuArt.collectionIds?.includes(id)||false})):[];
  const toggleMenuCollection=id=>{
    const current=menuArt.collectionIds||[];
    return editArtwork(menuArt.id,{collectionIds:current.includes(id)?current.filter(value=>value!==id):[...current,id]});
  };
  const openUnnamedProfile=name=>{
    const key=characterKey(name);
    const profile=profiles.find(item=>item.kind==='character'&&characterKey(item.name)===key);
    setLearningFromUnnamed(true);
    setLearning(profile||{kind:'character',name,positiveIds:artworks.filter(art=>!art.private&&artworkCharacters(art).includes(key)).slice(0,20).map(art=>art.id)});
  };

  const immersive=["Library","Favorites","Private"].includes(activeNav);
  const hasGrid=!isPeople&&Boolean(showBatch)&&!isUnnamed&&activeNav!=="Settings";
  const searchable=hasGrid;
  const sectionName=extraItems.find(([key])=>key===activeNav)?.[1];
  const [pinned,pin]=useState(()=>localStorage.getItem('inspector-pin')==='yes');
  const overlay=inspectorShown&&immersive&&!pinned;
  const [tools,setTools]=useState(false);
  useEffect(()=>setTools(false),[activeNav]);
  const [autoHide,setAutoHide]=useState(()=>localStorage.getItem('floatingHide')!=='off');
  const shell=useRef(null);
  useEffect(()=>{
    const root=shell.current;
    if(!root)return;
    const show=()=>root.classList.remove('quiet');
    let timer;
    function scroll(e){
      if(!immersive||!autoHide||tools||picking||!e.target.matches('.library-area > .gallery-scroll'))return;
      root.classList.toggle('quiet',e.target.scrollTop>16);
      clearTimeout(timer);
      timer=setTimeout(show,800);
    }
    function move(e){if(e.clientY<76||e.clientY>innerHeight-90)show();}
    function close(e){
      if(e.key==='Escape'||(e.type==='pointerdown'&&!e.target.closest('.action-popover,.float-extra,.gallery-toolbar,.tools-toggle,.clip-toggle')))setTools(false);
    }
    root.addEventListener('scroll',scroll,true);
    root.addEventListener('pointermove',move);
    document.addEventListener('pointerdown',close);
    document.addEventListener('keydown',close);
    return ()=>{
      clearTimeout(timer);show();
      root.removeEventListener('scroll',scroll,true);
      root.removeEventListener('pointermove',move);
      document.removeEventListener('pointerdown',close);
      document.removeEventListener('keydown',close);
    };
  },[libraryReady,immersive,autoHide,tools,picking]);
  if(!libraryReady)return <main className="desktop-shell startup-shell" style={{'--app-background':`url("${new URL('./assets/field.png',document.baseURI).href}")`}}><div className="window-top"><div className="window-drag"/><button aria-label="Close" onClick={()=>window.artifact?.window('close')}><IconX size={15}/></button></div><section className="startup-status" role="status"><img src="./assets/mark.png" alt="ARTIFACT"/><h1>ARTIFACT</h1><p>{startupError?t('Не удалось открыть библиотеку','Could not open library'):t('Открываю твою библиотеку…','Opening your library…')}</p>{startupError&&<><small>{startupError}</small><button onClick={()=>{setStartupError('');refreshLibrary().catch(e=>setStartupError(e.message));}}>{t('Повторить','Retry')}</button></>}</section></main>;
  return (
    <main ref={shell} className={`desktop-shell floating ${immersive?"immersive":"workspace"} ${tools?"tools-open":""} ${picking?"batch-open":""} ${window.artifact ? "native-shell" : ""}`} style={{'--app-background':`url("${new URL('./assets/field.png',document.baseURI).href}")`}}>
      <div className="window-top"><div className="window-drag" /><button className="lang-toggle" title={t("Switch interface to English (EN)","Переключить интерфейс на русский (RU)")} aria-label={t("Переключить язык на английский","Switch language to Russian")} onClick={toggleLang}>{isEn?"EN":"RU"}</button><button className="guide-toggle" title={t("Гайд по разделам, поиску и AI-моделям","Guide to sections, search, and AI models")} aria-label={t("Гайд по ARTIFACT","ARTIFACT Guide")} onClick={()=>{dismissMenuHint();setTools(false);setGuideOpen(true);}}><IconBook size={15}/><span>{t("Гайд","Guide")}</span></button><button className="tools-toggle" title={t("Меню: настройки, импорт, AI-модели и вид галереи","Menu: settings, import, AI models, and gallery view")} aria-label={t("Меню и вид галереи","Menu and gallery view")} aria-expanded={tools} onClick={()=>{dismissMenuHint();setTools(v=>!v);}}><IconDots size={17}/><span>{t("Меню","Menu")}</span>{!aiInstalled&&<span className="menu-dot" aria-hidden="true"/>}</button><button onClick={() => window.artifact?.window("minimize")} aria-label="Minimize"><IconMinus size={13} /></button><button onClick={() => window.artifact?.window("maximize")} aria-label="Maximize"><IconSquare size={11} /></button><button onClick={() => window.artifact?.window("close")} aria-label="Close"><IconX size={15} /></button></div>
      {!menuHintDismissed&&!tools&&!demoOpen&&!guideOpen&&!importOpen&&!viewerOpen&&<aside className="menu-callout" role="note" aria-label={t("Подсказка по меню","Menu hint")}><div className="menu-callout-head"><strong>{t("Настройки, AI-модели и гайд — здесь","Settings, AI models & Guide live here")}</strong><button type="button" className="menu-callout-close" aria-label={t("Скрыть подсказку","Dismiss hint")} onClick={dismissMenuHint}><IconX size={14}/></button></div><p>{t("В кнопке «Меню» (⋯) сверху справа лежат Настройки, Импорт, скачивание локальных AI-моделей и поиск по смыслу CLIP. В «Гайде» разобраны все разделы.","Click Menu (⋯) in the top-right corner for Settings, Import, local AI models, and CLIP semantic search. Open Guide for a quick tour of every section.")}</p><div className="menu-callout-actions"><button type="button" onClick={()=>{dismissMenuHint();setGuideOpen(true);}}>{t("Открыть гайд","Open Guide")}</button><button type="button" onClick={()=>{dismissMenuHint();openPanel("AI Insights");}}>{aiInstalled?t("Вкладка AI","AI tab"):t("Скачать AI-модели","Download AI models")}</button></div></aside>}
      <>{demoOpen && <DemoGallery onExit={()=>setDemoOpen(false)} />}</>
      <>{guideOpen && <GuideDialog installed={aiInstalled} onClose={()=>setGuideOpen(false)} onOpenAI={()=>openPanel("AI Insights")} onOpenSettings={()=>chooseNav("Settings")} onOpenImport={openImport} />}</>
      <div inert={learningFromUnnamed} className={`app-layout ${overlay?"overlay28":inspectorShown?"":"panel-hidden"}`}>
        <section className={`library-area${isUnnamed?" library-unnamed":""}`}>
          <nav className="float-nav" aria-label={t("Разделы","Sections")}>
            {dockItems.map(([key,title,Icon,hint])=>
              <button key={key} title={hint} aria-current={activeNav===key?"page":undefined}
                onClick={()=>chooseNav(key)}>
                <Icon size={21} stroke={1.65}/>{title}
                {key==="Без имени"&&unnamedCount>0?<small title={t("Без имени","Unnamed")}>{unnamedCount.toLocaleString(locale)}</small>:
                 key===activeNav&&["Library","Favorites"].includes(key)&&<small>{filtered.length.toLocaleString(locale)}</small>}
              </button>)}
          </nav>
          {(tools||picking)&&<div className="action-popover">
          {tools&&<><div className="action-popover-hint"><strong>{t("Меню и настройки","Menu & settings")}</strong><span>{t("Импорт, AI-модели, разделы и вид","Import, AI models, tools & view")}</span></div><div className="float-extra" role="group" aria-label={t("Дополнительно","More tools")}>
            <button onClick={()=>{setTools(false);openImport()}} title={t("Подключить папку на ПК или принять фото с телефона","Connect a local folder or receive photos from phone")}><IconUpload/>{t("Импорт","Import")}</button>
            <button className={!aiInstalled?"ai-menu-cta":undefined} title={t("Скачать или настроить локальные модели распознавания картинок (WD и CLIP)","Download or configure local image recognition models (WD & CLIP)")} onClick={()=>{setTools(false);openPanel("AI Insights")}}><IconBrain/>{aiInstalled?t("Локальный AI","Local AI"):t("Скачать AI-модели","Download AI models")}</button>
            {extraItems.map(([key,title,Icon])=><button key={key} aria-pressed={key===activeNav} onClick={()=>chooseNav(key)}><Icon/>{title}</button>)}
            {hasGrid&&<button onClick={()=>{setTools(false);openPanel("Info")}}><IconAdjustments/>{t("Информация","Info")}</button>}
            {activeNav==="Library"&&window.artifact?.clipSearch&&<button aria-pressed={semanticActive} title={t("Поиск по свободному описанию сцены через локальную модель CLIP","Search by free-form scene description using local CLIP")} onClick={()=>{setSemantic(!semanticActive);setTools(false)}}><IconSearch/>{t("По смыслу (CLIP)","Semantic (CLIP)")}</button>}
            <button title={t("Краткое описание всех разделов, поиска и AI-моделей","Overview of all sections, search modes, and AI models")} onClick={()=>{setTools(false);setGuideOpen(true)}}><IconBook/>{t("Гайд","Guide")}</button>
            {immersive&&<label><input type="checkbox" checked={autoHide} onChange={()=>{localStorage.setItem("floatingHide",autoHide?"off":"on");setAutoHide(!autoHide)}}/> {t("Скрывать при прокрутке","Auto-hide on scroll")}</label>}
          </div></>}
          {hasGrid&&<div className="gallery-toolbar" role="group" aria-label={t("Управление галереей","Gallery controls")}>
            <span className="gallery-summary"><strong>{filtered.length}</strong><span> {t("изображений","images")}</span></span>
            <div className="gallery-actions">
              {showBatch&&<button type="button" className="gallery-action" aria-pressed={picking}
                title={picking?t("Закончить выбор","Done selecting"):t("Выбрать несколько","Select multiple")} aria-label={picking?t("Закончить выбор","Done selecting"):t("Выбрать несколько","Select multiple")}
                onClick={()=>{setPicking(!picking);clearSelection();}}><IconListCheck size={16}/><span>{picking?t("Закончить выбор","Done selecting"):t("Выбрать несколько","Select multiple")}</span></button>}
              {showBatch&&picking&&<div className="gallery-batch" role="group" aria-label={t("Массовые действия","Batch actions")}>
                <span className="gallery-checked" aria-live="polite" title={t("Отмечено","Selected")}>✓ {checkedIds.length}</span>
                <button type="button" disabled={!filtered.length} title={t("Отметить результаты","Select all shown")} aria-label={t("Отметить результаты","Select all shown")}
                  onClick={()=>setCheckedIds(filtered.filter(item=>!item.demo).map(item=>item.id))}><IconChecks size={16}/></button>
                {batchActions.map(({id,label,icon:Icon,onClick,disabled,danger})=><button type="button" key={id}
                  title={label} aria-label={label} className={danger?"danger":undefined} disabled={!checkedIds.length||disabled} onClick={onClick}><Icon size={16}/></button>)}
              </div>}
            </div>
            <div className="sort-view">
              <label><select aria-label={t("Сортировка","Sort order")} disabled={activeNav==="Discover"} value={activeNav==="Discover"?"Relevance":sort} onChange={event=>setSort(event.target.value)}>
                {activeNav==="Discover"&&<option value="Relevance">{t("По сходству","By similarity")}</option>}
                <option value="Recently Added">{t("Сначала новые","Newest first")}</option><option value="Name">{t("По имени","By name")}</option><option value="Resolution">{t("По разрешению","By resolution")}</option><option value="File Size">{t("По размеру","By file size")}</option>
              </select><IconChevronDown size={14}/></label>
              <span className="density-label">{columnCount}</span>
              <input className="tile-range" aria-label={t("Количество колонок","Column count")} title={t(`${columnCount} колонок`,`${columnCount} columns`)} type="range" min="5" max="12" step="1" value={columnCount}
                onChange={event=>{const count=Number(event.target.value);setColumnCount(count);window.artifact?.density(count).catch(error=>setNotice(error.message));}}/>
            </div>
          </div>}
          </div>}
          {activeNav==="Private"&&<h1 className="section-name">{sectionName}</h1>}
          {isPeople?<CharactersPage items={artworks} profiles={profiles}
            onNew={()=>openLearning("character",selected,[],"")}
            onOpen={({profile,name})=>profile?setLearning(profile):openLearning("character",selected,null,name)}
            onUnnamed={()=>chooseNav("Без имени")}/>:isUnnamed?<UnnamedReview items={artworks} revision={unnamedRevision} onLearn={openUnnamedProfile} onDone={refreshLibrary}/>:<>
          {searchable&&<header className="topbar">{semanticActive?<form className="universal-search" onSubmit={runClipSearch}><div className="search-box"><input ref={searchInput} aria-label={t("Описание изображения","Image description")} maxLength={300} placeholder={t("Опишите сцену или стиль (CLIP, лучше на англ.)…","Describe a scene, mood, or style (CLIP)…")} value={clipQuery} onChange={e=>setClipQuery(e.target.value)}/><button type="submit" disabled={clipBusy||!clipQuery.trim()}>{t("Найти","Search")}</button></div></form>:<SearchBox scoped={filterChips.length>0} value={search} onChange={setSearch} names={knownNames} tags={commonTags} inputRef={searchInput}/>}
            {activeNav==="Library"&&window.artifact?.clipSearch&&<button type="button" className="search-mode-toggle" aria-pressed={semanticActive} title={semanticActive?t("Вернуться к обычному поиску по тегам, персонажам и именам","Switch back to instant tag, character, and filename search"):t("Включить поиск по смыслу (CLIP) — поиск по описанию сцены и визуальному стилю","Enable Semantic Search (CLIP) — search by free-form scene & visual style")} onClick={()=>setSemantic(v=>!v)}><IconSparkles size={17}/><span>{semanticActive?t("CLIP · по смыслу","CLIP · Semantic"):t("По смыслу (CLIP)","Semantic (CLIP)")}</span></button>}
            <button className="panel-toggle" aria-pressed={inspectorShown&&rightTab==="Filters"} onClick={()=>!inspectorShown||rightTab!=="Filters"?openPanel("Filters"):togglePanel()}><IconAdjustments size={19}/>{t("Фильтры","Filters")}</button></header>}
          {intakeIds&&activeNav==="Library"&&<div className="intake-selection">{t("Новые из последней партии","New from last batch")} · {filtered.length}<button onClick={()=>setIntakeIds(null)}>{t("Показать всю библиотеку","Show full library")}</button></div>}
          {semanticActive&&!aiInstalled&&!clipBusy&&<div className="clip-helper-bar" role="status"><span>{t("Поиск по смыслу работает через локальную модель CLIP. Скачайте модели распознавания один раз — картинки никуда не отправляются.","Semantic search uses the local CLIP model. Download the recognition models once — your images are never uploaded.")}</span><button type="button" onClick={()=>openPanel("AI Insights")}>{t("Скачать модели (AI)","Download models (AI)")}</button></div>}
          {semanticActive&&aiInstalled&&!clipBusy&&!visibleClip?.error&&!clipQuery.trim()&&<div className="clip-helper-bar" role="status"><span>{t("Режим CLIP ищет по смыслу и атмосфере (лучше на англ., например night neon city) среди проанализированных работ.","CLIP mode searches analyzed artworks by scene and mood (e.g. night neon city).")}</span></div>}
          {semanticActive&&(clipBusy||visibleClip?.error||visibleClip?.matches?.length===0)&&<p className="clip-search-status" role={visibleClip?.error?"alert":"status"}>{clipBusy?t("Ищем по описанию…","Searching by description…"):visibleClip.error?tr(visibleClip.error):t("Совпадений нет: для поиска по смыслу нужны арты с выполненным AI-анализом (вкладка AI → «Анализировать»).","No matches: semantic search requires images analyzed by local AI (AI tab → Analyze).")}</p>}
          {searchable&&<ActiveFilters tokens={filterChips} search={semanticActive?"":search} onChange={changeFilter} onClear={clearFilters} onSearchEverywhere={()=>{const query=search;clearFilters();setSearch(query);}}/>}
          {notice && <div className="notice"><IconCircleCheck size={16} /><span>{tr(notice)}</span><button onClick={() => setNotice("")} aria-label="Dismiss"><IconX size={14} /></button></div>}
          {activeNav==="Collections" && collectionId && <div className="section-toolbar"><button onClick={()=>setCollectionId("")}>{t("← Коллекции","← Collections")}</button><h2>{selectedCollection?.name}</h2>{selectedCollectionStatus&&<small role="status" className="collection-style-message">{selectedCollectionStatus}</small>}</div>}
          {activeNav==="Discover" && <DiscoverControls loading={discoverMode==="Visual"?visualLoading:tagLoading} mode={discoverMode} profiles={profiles.filter(p=>p.kind==="style")} profileId={styleProfileId} onProfile={id=>{setStyleProfileId(id);if(id){setVisualSamples(profiles.find(p=>p.id===id)?.positiveIds||[]);setMatchHair(false);setMatchCharacter(false);}}} onLearn={()=>openLearning("style")} onLearnCharacter={()=>openLearning("character")} onMode={mode=>{setDiscoverMode(mode);setMatchHair(mode==="Similar");}} references={references} onReset={()=>{setStyleProfileId("");setVisualSamples([]);}} onRemove={id=>{setStyleProfileId("");setVisualSamples(ids=>ids.filter(value=>value!==id));}} onExternal={window.artifact?externalSample:undefined} onChoose={()=>{setSampleAdd(false);setSampleQuery("");setSamplePicker(true);}} onAdd={()=>{if(styleProfileId){openLearning("style");return;}setSampleAdd(true);setSampleQuery("");setSamplePicker(true);}} canAdd={!!styleProfileId||visualSamples.length<40} similarity={similarity} onSimilarity={setSimilarity} limit={resultLimit} onLimit={setResultLimit} matchHair={matchHair} onMatchHair={setMatchHair} matchCharacter={matchCharacter} onMatchCharacter={setMatchCharacter} hasCharacter={hasCharacter} textureMin={textureMin} onTextureMin={setTextureMin} onCharacters={buildCharacters} missingCharacters={missingCharacters} onPrepare={buildVisualIndex} missing={missingTexture} busy={aiStatus?.running||scanProgress?.running||duplicateStatus?.running} status={aiStatus} onCancel={()=>window.artifact?.cancelAI()}/>}
          {activeNav==="Дубликаты"&&<div className="discover-toolbar"><div className="discover-heading"><h1>{t("Дубликаты","Duplicates")}</h1><div className="pill-set"><button className={duplicateMode==="exact"?"chosen":""} onClick={()=>{setDuplicateMode("exact");setCheckedIds([]);}}>{t("Точные","Exact")}</button><button className={duplicateMode==="visual"?"chosen":""} onClick={()=>{setDuplicateMode("visual");setCheckedIds([]);}}>{t("Визуальные копии","Visual copies")}</button></div></div><p>{duplicateMode==="exact"?t("Совпадение файла или каждого декодированного пикселя.","Identical file or every decoded pixel matches."):t("Тот же арт после изменения размера или сжатия. Возможны ошибки: проверьте каждую пару перед корзиной.","Same artwork after resizing or recompression. Review every pair before moving to Trash.")}</p><button disabled={!window.artifact||duplicateStatus?.running||aiStatus?.running||scanProgress?.running} onClick={scanDuplicates}>{t("Найти дубликаты","Find duplicates")}</button> <button disabled={!currentDuplicateGroups.length} onClick={()=>{setPicking(true);setCheckedIds(copySelection(currentDuplicateGroups,artworks));}}>{t("Отметить копии · оставить по одной","Mark copies · keep one each")}</button>{duplicateStatus?.running&&<p>{t("Проверено","Checked")}: {duplicateStatus.processed||0} / {duplicateStatus.total||0} <button onClick={()=>window.artifact.cancelDuplicates()}>{t("Остановить","Stop")}</button></p>}{!!duplicateStatus?.errors?.length&&<details><summary>{t("Ошибок","Errors")}: {duplicateStatus.errors.length}</summary>{duplicateStatus.errors.map((error,index)=><p key={index}>{error.path}: {error.message}</p>)}</details>}<small>{t(`Групп: ${duplicateMode==="exact"?duplicateGroups.length:visualCopies.length}. Избранное предпочтительно сохраняется. Проверьте отмеченные файлы перед переносом в корзину.`,`Groups: ${duplicateMode==="exact"?duplicateGroups.length:visualCopies.length}. Favorites are kept by default. Review marked files before moving to Trash.`)}</small></div>}
          {activeNav==="Без анализа"&&<div className="discover-toolbar"><h1>{t("Ещё не проанализированы","Not yet analyzed")}</h1><p>{t("Это очередь изображений без сохранённого AI-анализа, а не поиск похожих.","Queue of images without saved local AI analysis.")}</p><button disabled={aiStatus?.running} onClick={()=>analyzeAI()}>{t("Анализировать очередь","Analyze queue")}</button></div>}
          {immersive&&!filtered.length&&!clipBusy&&<div className="empty-gallery">
            {activeFilters||semanticActive?<><IconSearch/><h2>{t("Ничего не найдено","No matches found")}</h2><button onClick={()=>{clearFilters();setSemantic(false)}}>{t("Сбросить поиск и фильтры","Reset search & filters")}</button></>:
              activeNav==="Favorites"?<><IconHeart/><h2>{t("В избранном пока пусто","No favorites yet")}</h2><p>{t("Нажмите сердечко на карточке в галерее.","Click the heart icon on any card in the gallery.")}</p></>:
              activeNav==="Private"?<><IconLock/><h2>{t("Приватных изображений пока нет","No private images yet")}</h2><p>{t("Здесь появятся работы, которые вы скроете из общей галереи.","Images you hide from the main gallery will appear here.")}</p></>:
              <><IconPhoto/><h2>{t("Галерея пока пуста","Your gallery is empty")}</h2><p>{t("Выберите папку с изображениями или загляните в демо. Ничего не сканируется автоматически.","Choose a folder with your images or open the built-in demo. Nothing is scanned automatically.")}</p><div className="demo-start-actions"><button type="button" onClick={openImport}>{t("Добавить папку","Add folder")}</button><button type="button" className="demo-secondary" onClick={()=>setDemoOpen(true)}>{t("Попробовать демо","Try demo")}</button><button type="button" className="demo-secondary" onClick={()=>{dismissMenuHint();setGuideOpen(true);}}>{t("Гайд","Guide")}</button></div></>}
          </div>}
          {activeNav==="Разбор артов"?<ArtCleanup initialReferences={cleanupSeed} items={artworks} samples={tasteSamples} profiles={tasteProfiles} eligible={eligible} count={columnCount} onSaved={refreshLibrary} onSelect={setSelected} onTrash={ids=>{setCheckedIds(ids);setDeleteReview(true);}} busyOutside={aiStatus?.running||scanProgress?.running||duplicateStatus?.running} onPrepare={buildVisualIndex}/>:activeNav === "Settings" ? <SettingsPanel items={artworks} roots={roots} directory={dataDirectory} installed={aiInstalled} automatic={autoAI} status={aiStatus} columns={columnCount} onColumns={value=>{setColumnCount(value);window.artifact?.density(value).catch(error=>setNotice(error.message));}} onAuto={changeAutoAI} onAI={()=>openPanel("AI Insights")} onGuide={()=>setGuideOpen(true)} onCancel={()=>window.artifact?.cancelAI()} onImport={openImport} onPhone={openPhone} onReindex={()=>{setImportOpen(true);runFolderImport(true);}} onRemove={removeFolder} busy={scanProgress?.running||aiStatus?.running}/> : activeNav === "Collections" && !collectionId ? <Collections collections={collections} artworks={artworks} styleReviews={styleReviews} onCreate={createCollection} onOpen={id=>{setCollectionId(id);clearFilters();}} onRename={renameCollection} onDelete={deleteCollection}/> : activeNav==="Дубликаты"?<DuplicateReview onTransfer={window.artifact?(survivorId,ids)=>{setCheckedIds(ids);setDuplicateTransfer({survivorId,mode:duplicateMode});setDeleteReview(true);}:undefined} groups={currentDuplicateGroups.filter(ids=>ids.some(id=>filteredIds.has(id)))} items={artworks} checkedIds={checkedIds} onChecked={ids=>{setCheckedIds(ids);setPicking(true);}} onSelect={setSelected} onOpen={()=>setViewerOpen(true)}/>: <Gallery resetKey={JSON.stringify([activeNav,collectionId,characterFilter,style,filteredSearch,semanticActive,visibleClip?.query,colorFilter,colorShare,orientation,resolution,rating,contentType,contentRating,sort,discoverMode,similarity,resultLimit,styleProfileId,styleTemplateId])} items={filtered} floating count={columnCount} compact={false} renderCard={art => <ArtworkCard artwork={art} selected={selected.id === art.id} onSelect={setSelected} picking={picking} checked={checkedSet.has(art.id)} onCheck={toggleChecked} onContextMenu={openContextMenu} onAddSample={activeNav==="Discover"?addSample:undefined} addSampleTitle={styleProfileId?t(`Добавить в набор ${profiles.find(p=>p.id===styleProfileId)?.name}`,`Add to set ${profiles.find(p=>p.id===styleProfileId)?.name}`):undefined} actionsBusy={actionsBusy} sampleAdded={visualSamples.includes(art.id)} score={activeNav==="Discover"?matchScores.get(art.id):undefined} onFavorite={updateFavorite} onOpen={()=>openArtwork(art)} />} />}
          </>}
          <input ref={folderPicker} type="file" accept="image/*" webkitdirectory="" multiple hidden onChange={addLocalFiles} />
          <input ref={filePicker} type="file" accept="image/*" multiple hidden onChange={addLocalFiles} />
        </section>

        {inspectorShown && <aside className="inspector">
          <div className="inspector-header"><button aria-label={t("Скрыть панель","Hide panel")} title={t("Скрыть панель","Hide panel")} onClick={togglePanel}><IconX size={17}/></button>
            {immersive&&<button className="pin28" aria-pressed={pinned} title={pinned?t('Открепить','Unpin'):t('Закрепить сбоку','Pin sidebar')} aria-label={t("Закрепить сбоку","Pin sidebar")} onClick={()=>{localStorage.setItem('inspector-pin',pinned?'no':'yes');pin(!pinned)}}><IconPin size={16}/></button>}
          </div><div className="inspector-tabs">{["Filters", "Info", "AI Insights"].map((tab) => <button className={rightTab === tab ? "active" : ""} key={tab} onClick={() => setRightTab(tab)}>{{Filters:t('Фильтры','Filters'),Info:t('Информация','Info'),'AI Insights':'AI'}[tab]}</button>)}</div>
          {rightTab==='Filters'&&<Filters names={knownNames} styleProfiles={profiles.filter(p=>p.kind==="style")} values={filterValues} onChange={changeFilter} onClear={clearFilters} active={activeFilters} onSaveSmart={canSaveSmart?saveSmartCollection:undefined} styleMessage={collectionStyleMessage({rule:{styleTemplateId}},styleReviews,lang)}/>}
          {rightTab==='Info'&&!filtered.length&&<div className="inspector-empty"><h3>{t("Нет выбранного изображения","No image selected")}</h3><p>{t("Текущие фильтры не дали результатов.","Current filters returned no matches.")}</p><button onClick={clearFilters}>{t("Сбросить фильтры","Reset filters")}</button></div>}
          {rightTab==='Info'&&filtered.length>0&&<ArtworkInfo artwork={selected} collections={collections} onEdit={editArtwork} onReveal={revealArt} onCandidates={findCharacter} onOpen={openArtwork} onFavorite={art=>updateFavorite(art.id)} onSimilar={findSimilar} onTrash={reviewTrash} busy={actionsBusy} onCreateCollection={createCollectionForArt} onLearn={art=>openLearning("character",art)} knownNames={knownNames}/>}
          {rightTab === "AI Insights" && <AIInsights selected={selected} installed={aiInstalled} status={aiStatus} automatic={autoAI} onAuto={changeAutoAI} onInstall={installAI} onAnalyze={analyzeAI} onCancel={()=>window.artifact?.cancelAI()} onUnanalyzed={()=>{chooseNav("Без анализа");clearFilters();}} />}
        </aside>}
      </div>
      {importOpen && <div className="modal-backdrop"><section className={`import-dialog ${importTab==='phone'?'phone-import-dialog':''}`} role="dialog" aria-modal="true" aria-label={t("Импорт и сканирование","Import and scan")}><button className="dialog-close" onClick={() => setImportOpen(false)} aria-label={t("Закрыть импорт","Close import")}><IconX /></button><div className="import-tabs" role="tablist" aria-label={t("Способ импорта","Import source")}><button role="tab" aria-selected={importTab==='folder'} onClick={()=>setImportTab('folder')}>{t("Папка на компьютере","Folder on PC")}</button><button role="tab" aria-selected={importTab==='phone'} onClick={()=>setImportTab('phone')}>{t("Добавить с телефона","From phone")}</button></div>{importTab==='phone'?<PhoneIntake onShowNew={showIntake} onShowVisualCopies={()=>{setImportOpen(false);chooseNav('Дубликаты');setDuplicateMode('visual');refreshLibrary().catch(error=>setNotice(error.message));}}/>:<><IconFolder size={32}/><h2>{t("Импорт изображений","Import images")}</h2><div className="import-privacy"><p>{t("Подпапки включены. Оригиналы файлов остаются на месте. Метаданные сохраняются в локальной базе, миниатюры рядом с ней.","Subfolders are included. Original files stay in place. Metadata is stored in a local database alongside thumbnails.")}</p><p>{t("AI-модели не предустановлены. Метка Private скрывает работу в галерее, но не шифрует файл на диске.","AI models are not pre-installed. Marking an image Private hides it in the gallery but does not encrypt the file on disk.")}</p></div><button disabled={scanProgress?.running} onClick={() => runFolderImport()}>{t("Выбрать папку","Choose folder")}</button>{!window.artifact && <button onClick={() => filePicker.current?.click()}>{t("Выбрать файлы","Choose files")}</button>}<button disabled={scanProgress?.running || !roots.length} onClick={() => runFolderImport(true)}>{t("Переиндексировать папки","Reindex folders")}</button>{scanProgress?.running && <div className="scan-status"><p>{t(`Проверено ${scanProgress.processed} · добавлено ${scanProgress.added} · без изменений ${scanProgress.skipped}`,`Checked ${scanProgress.processed} · added ${scanProgress.added} · unchanged ${scanProgress.skipped}`)}</p><button onClick={() => window.artifact?.cancel()}>{t("Остановить","Stop")}</button></div>}{scanReport && <div className="scan-status"><p>{scanReport.cancelled ? t('Остановлено. Готовая часть сохранена.','Stopped. Completed items saved.') : t('Готово.','Done.')} {t(`Добавлено ${scanReport.added}; ошибок ${scanReport.errors.length}.`,`Added ${scanReport.added}; errors ${scanReport.errors.length}.`)}</p>{scanReport.errors.map((error,index) => <p key={index}>{error.path}: {error.message}</p>)}</div>}<p className="muted-value">{t("PNG, JPG, WEBP, GIF, BMP. Для новых артов с телефона используйте соседнюю вкладку.","PNG, JPG, WEBP, GIF, BMP. Use the adjacent tab to receive artworks from your phone.")}</p></>}</section></div>}
      {samplePicker&&<div className="modal-backdrop"><section className="review-dialog sample-dialog" role="dialog" aria-modal="true" aria-label={t("Выбрать образец","Choose sample")}><button aria-label={t("Закрыть выбор образца","Close sample picker")} className="dialog-close" onClick={()=>setSamplePicker(false)}><IconX/></button><h2>{t("Выберите образец из библиотеки","Pick a reference image from your library")}</h2><input aria-label={t("Поиск образца","Search sample")} placeholder={t("Название или тег…","Title or tag…")} value={sampleQuery} onChange={event=>setSampleQuery(event.target.value)}/><div className="sample-filters"><label><input type="checkbox" checked={sampleFavorite} onChange={event=>setSampleFavorite(event.target.checked)}/> {t("Избранное","Favorites")}</label><label>{t("Контент","Content")} <Choice label={t("Контент образца","Sample content")} value={sampleContent} onChange={setSampleContent} options={contentOptions}/></label><label>{t("Стиль","Style")} <Choice label={t("Стиль образца","Sample style")} value={sampleStyle} onChange={setSampleStyle} options={["All",...styleOptions]}/></label><label>{t("Коллекция","Collection")} <Choice label={t("Коллекция образца","Sample collection")} value={sampleCollection} onChange={setSampleCollection} options={[["",t("Все","All")],...collections.map(item=>[item.id,item.name])]}/></label><button onClick={()=>{setSampleQuery('');setSampleFavorite(false);setSampleContent('All');setSampleStyle('All');setSampleCollection('');}}>{t("Сбросить","Reset")}</button></div>{sampleCollectionStatus&&<small role="status" className="collection-style-message">{sampleCollectionStatus}</small>}<Gallery resetKey={JSON.stringify([sampleQuery,sampleFavorite,sampleContent,sampleStyle,sampleCollection])} items={selectArtworks(sampleCollection?collectionMembers(artworks,samplePickerCollection,styleReviews):artworks,{search:sampleQuery,activeNav:sampleFavorite?'Favorites':'Library',contentRating:sampleContent,style:sampleStyle})} count={5} compact={false} renderCard={art=><ArtworkCard artwork={art} selected={visualSamples.includes(art.id)} onSelect={()=>pickSample(art)} onFavorite={updateFavorite} onOpen={()=>pickSample(art)}/>}/><p>{t("Щёлкните картинку, чтобы выбрать её. Кнопка «Добавить образец» сохраняет предыдущие образцы.","Click any image to select it. The Add Sample (+) button keeps your existing samples.")}</p></section></div>}
      {characterReview&&<div className="modal-backdrop"><section className="review-dialog character-dialog" role="dialog" aria-modal="true" aria-label={t("Назначить персонажа","Assign character")}><button className="dialog-close" aria-label={t("Закрыть назначение персонажа","Close character assignment")} disabled={characterBusy} onClick={()=>setCharacterReview(null)}><IconX/></button><h2>{t("Персонаж по образцу","Match character by sample")}</h2><div className="character-reference"><img src={characterReview.src} alt=""/><span>{t("Образец","Sample")} · {characterReview.name}<small>{t("Уже подписанные этим именем скрыты из кандидатов.","Images already tagged with this name are hidden.")}</small></span><button disabled={characterBusy} onClick={()=>openLearning("character",characterReview,[...new Set([characterReview.id,...characterChecked])],characterChoice)}>{t("Создать обучаемый набор","Create trainable set")}</button></div><input aria-label={t("Имя для группы","Character name")} value={characterChoice} onChange={event=>setCharacterChoice(event.target.value)} placeholder={t("Имя персонажа","Character name")} list="character-group-names"/><datalist id="character-group-names">{knownNames.map(name=><option key={name} value={name}/>)}</datalist><p>{t("Подборка — кандидаты, не распознанные имена. Отметьте подходящие арты: имя будет добавлено только выбранным. Новая модель и повторное сканирование тегов не нужны.","These are visual candidates, not confirmed names. Check matching images — only selected ones receive the name.")}</p>{characterBusy?<p>{t("Подбираю кандидатов…","Finding candidates…")}</p>:<Gallery items={[...(!artworkCharacters(characterReview).includes(characterKey(characterChoice))?[characterReview]:[]),...characterResults.map(match=>artworksById.get(match.id)).filter(item=>item&&!artworkCharacters(item).includes(characterKey(characterChoice)))]} count={5} compact={false} renderCard={art=><ArtworkCard artwork={art} selected={false} picking checked={characterChecked.includes(art.id)} onCheck={id=>setCharacterChecked(ids=>ids.includes(id)?ids.filter(value=>value!==id):[...ids,id])} onSelect={()=>setCharacterChecked(ids=>ids.includes(art.id)?ids.filter(value=>value!==art.id):[...ids,art.id])} onFavorite={updateFavorite}/>}/>}<div className="review-actions"><span>{t("Выбрано","Selected")}: {characterChecked.length}</span><button disabled={characterBusy} onClick={()=>setCharacterReview(null)}>{t("Отмена","Cancel")}</button><button disabled={characterBusy||!characterChoice.trim()||!characterChecked.length} onClick={applyCharacter}>{t("Добавить имя выбранным","Assign name to selected")}</button></div></section></div>}
      {menuArt&&<ContextMenu key={menuArt.id} anchor={contextMenu} label={menuForBatch?t("Действия с выбранными изображениями","Actions for selected images"):t("Действия с изображением","Image actions")}
        actions={menuForBatch?batchActions:artworkActions} collections={manualCollections} onToggleCollection={toggleMenuCollection} onClose={closeContextMenu}/>}
      {quickArt&&<QuickArtworkActions art={quickArt} profiles={profiles} names={knownNames} onAssign={quickAssign} onAdd={addToStyle} onLearn={quickLearn} onClose={()=>setQuickArt(null)} busyOutside={aiStatus?.running||scanProgress?.running||duplicateStatus?.running}/>}
      {learning&&<ProfileStudio items={artworks} profiles={profiles} returnLabel={learningFromUnnamed?t("Назад к разбору без имени","Back to unnamed review"):undefined} initial={learning} onClose={()=>{setLearning(null);setLearningFromUnnamed(false);}} onDone={async(...args)=>{await profileDone(...args);if(learningFromUnnamed)setUnnamedRevision(value=>value+1);}} busyOutside={profileUpdating||aiStatus?.running||scanProgress?.running||duplicateStatus?.running}/>}
      {deleteReview&&<div className="modal-backdrop"><section className="review-dialog" role="dialog" aria-modal="true" aria-label={t("Просмотр удаления","Review trash")}><button disabled={deleting} aria-label={t("Закрыть просмотр удаления","Close trash review")} className="dialog-close" onClick={closeDeleteReview}><IconX/></button><h2>{t("Перенести оригиналы в корзину","Move originals to Recycle Bin")}</h2><p>{t(`Выбрано: ${checkedIds.length}. Файлы будут убраны из указанных папок и библиотеки. Восстановление — через корзину Windows и переиндексацию.`,`Selected: ${checkedIds.length}. Files will be moved out of their source folders and removed from the library. You can restore them from Windows Recycle Bin and reindex.`)}</p>{duplicateTransfer&&<p>{t("Перенести разметку на","Transfer metadata to")} <strong>{artworksById.get(duplicateTransfer.survivorId)?.name}</strong></p>}<div className="review-files">{checkedIds.map(id=>{const art=artworksById.get(id);return art?<div key={id}><img src={art.src} alt=""/><label><input type="checkbox" checked onChange={()=>toggleChecked(id)}/><strong>{art.name}{art.favorite?t(" · ♥ Избранное"," · ♥ Favorite"):""}</strong><span>{art.path}</span></label></div>:null;})}</div><div className="review-actions"><button disabled={deleting} onClick={closeDeleteReview}>{t("Отмена","Cancel")}</button><button disabled={deleting||!checkedIds.length||checkedIds.length>1000||!window.artifact} onClick={trashSelection}>{deleting?t("Перенос…","Moving…"):t("В корзину Windows","Move to Recycle Bin")}</button></div>{checkedIds.length>1000&&<p>{t("За один раз можно перенести до 1000 файлов. Уменьшите выбор.","Up to 1,000 files can be trashed at once. Please narrow your selection.")}</p>}</section></div>}
      {viewerOpen && selected.id && <Viewer artwork={selected} items={viewerItems} onSelect={setSelected} onEdit={editArtwork} collections={collections} onFavorite={updateFavorite} onReveal={revealArt} onTrash={reviewTrash} onCreateCollection={createCollectionForArt} onSimilar={findSimilar} onCandidates={findCharacter} onLearn={art=>openLearning("character",art)} knownNames={knownNames} busy={aiStatus?.running||scanProgress?.running||duplicateStatus?.running} onClose={()=>setViewerOpen(false)} canNavigate={viewerItems.length>0} onPrevious={()=>{const index=viewerItems.findIndex(art=>art.id===selected.id);setSelected(viewerItems[(index-1+viewerItems.length)%viewerItems.length]);}} onNext={()=>{const index=viewerItems.findIndex(art=>art.id===selected.id);setSelected(viewerItems[(index+1)%viewerItems.length]);}} />}
    </main>
  );
}

export default App;
export { App };









