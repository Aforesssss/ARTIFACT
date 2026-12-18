import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {IconX,IconChevronLeft,IconChevronRight,IconZoomIn,IconZoomOut,IconArrowsMaximize,IconInfoCircle,IconHeart,IconHeartFilled,IconFolder,IconTrash,IconSearch,IconLayoutGrid} from '@tabler/icons-react';
import ArtworkInfo from './ArtworkInfo';
import {anchoredZoom,fitImage,viewerShortcut,viewerStage} from './viewer-scale.mjs';
import {useI18n} from './i18n.js';
export default function Viewer({artwork,items,onSelect,onClose,onPrevious,onNext,canNavigate,onEdit,collections,onFavorite,onReveal,onTrash,onCreateCollection,onSimilar,onCandidates,onLearn,knownNames,busy}) {
 const {t}=useI18n();
 const viewport=useRef(null),drag=useRef(null),film=useRef(null),wheelAnchor=useRef(null);
 const [bounds,setBounds]=useState({width:900,height:650}),[zoom,setZoom]=useState(1),[failed,setFailed]=useState(false),[info,setInfo]=useState(false),[filmOpen,setFilmOpen]=useState(false);
 useLayoutEffect(()=>{const node=viewport.current;const observer=new ResizeObserver(()=>setBounds({width:node.clientWidth,height:node.clientHeight}));observer.observe(node);return()=>observer.disconnect();},[]);
 useLayoutEffect(()=>{wheelAnchor.current=null;setZoom(1);setFailed(false);viewport.current.scrollTo(0,0);},[artwork.id]);
 useEffect(()=>{if(filmOpen)film.current?.querySelector('[aria-current="true"]')?.scrollIntoView({inline:'center',block:'nearest'});},[filmOpen,artwork.id]);
 const fit=fitImage(bounds,artwork);
 const width=Math.max(1,artwork.width*fit*zoom),height=Math.max(1,artwork.height*fit*zoom),index=items.findIndex(item=>item.id===artwork.id);
 const canTrash=!!window.artifact&&!busy&&!artwork.demo;
 const previous=items[(index-1+items.length)%items.length],next=items[(index+1)%items.length];
 const previousSrc=previous?.original||previous?.src,nextSrc=next?.original||next?.src;
 const activeSrc=artwork.original||artwork.src;
 const preloaded=useRef(new Map());
 useEffect(()=>{
   const urls=new Set([activeSrc,previousSrc,nextSrc].filter(Boolean));
   for(const url of preloaded.current.keys())if(!urls.has(url))preloaded.current.delete(url);
   for(const url of [previousSrc,nextSrc]){
     if(!url||url===activeSrc||preloaded.current.has(url))continue;
     const image=new Image();
     preloaded.current.set(url,image);
     image.fetchPriority='low';
     image.src=url;
   }
 },[activeSrc,previousSrc,nextSrc]);
 useEffect(()=>{
   const key=event=>{
     const action=viewerShortcut(event);
     if(!action)return;
     event.preventDefault();
     if(action==='close')onClose();
     if(action==='previous'&&canNavigate)onPrevious();
     if(action==='next'&&canNavigate)onNext();
     if(action==='favorite')onFavorite(artwork.id);
     if(action==='info')setInfo(value=>!value);
     if(action==='film')setFilmOpen(value=>!value);
     if(action==='fit')setZoom(1);
     if(action==='actual')setZoom(1/fit);
     if(action==='trash'&&canTrash){onClose();onTrash(artwork);}
   };
   window.addEventListener('keydown',key);
   return()=>window.removeEventListener('keydown',key);
 },[onClose,onPrevious,onNext,canNavigate,onFavorite,artwork,fit,canTrash,onTrash]);
 useLayoutEffect(()=>{
   if(wheelAnchor.current?.zoom!==zoom)return;
   viewport.current.scrollTo(wheelAnchor.current.scroll);
   wheelAnchor.current=null;
 },[zoom]);
 useLayoutEffect(()=>{
   const node=viewport.current;
   const wheel=event=>{
     if(event.ctrlKey||event.metaKey||!event.deltaY||failed)return;
     event.preventDefault();
     const rect=node.getBoundingClientRect(),pending=wheelAnchor.current;
     const current=pending?.zoom??zoom;
     const pixels=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?bounds.height:1);
     const factor=Math.exp(-Math.max(-300,Math.min(300,pixels))*.0017);
     const nextZoom=Math.max(.25,Math.min(Math.max(16,1/fit),current*factor));
     if(nextZoom===current)return;
     const point={x:event.clientX-rect.left,y:event.clientY-rect.top};
     const scroll=pending?.scroll??{left:node.scrollLeft,top:node.scrollTop};
     wheelAnchor.current={zoom:nextZoom,scroll:anchoredZoom(bounds,artwork,fit*current,fit*nextZoom,point,scroll)};
     setZoom(nextZoom);
   };
   node.addEventListener('wheel',wheel,{passive:false});
   return()=>node.removeEventListener('wheel',wheel);
 },[bounds,artwork,fit,zoom,failed]);
 const nearby=items.slice(Math.max(0,index-8),Math.min(items.length,index+9));
 const startPan=event=>{
   if(event.button!==0)return;
   const node=event.currentTarget;
   drag.current={id:event.pointerId,x:event.clientX,y:event.clientY,left:node.scrollLeft,top:node.scrollTop};
 };
 const movePan=event=>{
   const start=drag.current;
   if(!start||start.id!==event.pointerId)return;
   const dx=event.clientX-start.x,dy=event.clientY-start.y;
   const node=event.currentTarget;
   if(!node.hasPointerCapture(event.pointerId)){
     if(Math.hypot(dx,dy)<4)return;
     node.setPointerCapture(event.pointerId);
   }
   node.scrollLeft=start.left-dx;
   node.scrollTop=start.top-dy;
 };
 return <div className={`viewer studio-viewer silver-viewer ${info?'':'info-hidden'}`} role="dialog" aria-modal="true" aria-label={t('Просмотр изображения','Image viewer')}>
  <aside className="viewer-rail"><img src="./assets/mark.png" alt="ARTIFACT"/><button title={t('Вернуться в библиотеку','Back to library')} aria-label={t('Вернуться в библиотеку','Back to library')} onClick={onClose}><IconLayoutGrid/></button><button title={t('Избранное','Favorites')} aria-label={t('Избранное в просмотрщике','Toggle favorite')} onClick={()=>onFavorite(artwork.id)}>{artwork.favorite?<IconHeartFilled/>:<IconHeart/>}</button><button title={t('Искать похожие','Find similar')} aria-label={t('Искать похожие в просмотрщике','Find similar artworks')} disabled={artwork.private} onClick={()=>{onClose();onSimilar(artwork);}}><IconSearch/></button><button title={t('Показать в папке','Show in folder')} disabled={!artwork.path} onClick={()=>onReveal(artwork)}><IconFolder/></button><button title={t('Перенести оригинал в корзину','Move original to Trash')} disabled={busy||artwork.demo||!window.artifact} onClick={()=>{onClose();onTrash(artwork);}}><IconTrash/></button></aside>
  <header className="viewer-toolbar"><div className="viewer-back"><button onClick={onClose}><IconChevronLeft size={18}/> {t('Библиотека','Library')}</button><strong>{artwork.name}</strong></div><div className="viewer-actions"><button title={t('Избранное','Favorite')} aria-label={t('Избранное в просмотрщике','Toggle favorite')} aria-pressed={!!artwork.favorite} onClick={()=>onFavorite(artwork.id)}>{artwork.favorite?<IconHeartFilled size={22}/>:<IconHeart size={22}/>}</button><button aria-label={info?t('Скрыть информацию','Hide info'):t('Показать информацию','Show info')} title={info?t('Скрыть информацию','Hide info'):t('Показать информацию','Show info')} aria-expanded={info} onClick={()=>setInfo(value=>!value)}><IconInfoCircle size={22}/></button><button onClick={onClose} aria-label="Close viewer" title={t('Закрыть','Close')}><IconX size={22}/></button></div></header>
  <div className="viewer-canvas" ref={viewport} onPointerDown={startPan} onPointerMove={movePan}
    onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}
    onPointerLeave={event=>{if(!event.currentTarget.hasPointerCapture(event.pointerId))drag.current=null;}}>
   <div className="viewer-image-stage" style={viewerStage(bounds,width,height)}>{failed?<p>{t('Оригинал недоступен. Проверьте папку или переиндексируйте её.','Original file unavailable. Check the folder or reindex it.')}</p>:<img draggable="false" src={activeSrc} alt={artwork.name} onError={()=>setFailed(true)} onDoubleClick={()=>setZoom(value=>Math.abs(value-1)<.001?1/fit:1)} style={{width,height}}/>}</div>
  </div>
  {info&&<aside className="viewer-info"><div className="viewer-info-heading"><h3>{t('Информация','Info')}</h3><button aria-label={t('Скрыть панель информации','Hide info panel')} title={t('Скрыть панель','Hide panel')} onClick={()=>setInfo(false)}><IconX size={16}/></button></div><div className="viewer-info-tools"><button title={t('Искать похожие','Find similar')} disabled={artwork.private} onClick={()=>{onClose();onSimilar(artwork);}}><IconSearch size={18}/> {t('Похожие','Similar')}</button><button title={t('Показать в папке','Show in folder')} disabled={!artwork.path} onClick={()=>onReveal(artwork)}><IconFolder size={18}/></button><button title={t('Перенести оригинал в корзину','Move original to Trash')} disabled={busy||artwork.demo||!window.artifact} onClick={()=>{onClose();onTrash(artwork);}}><IconTrash size={18}/></button></div><ArtworkInfo artwork={artwork} collections={collections} onEdit={onEdit} onReveal={onReveal} onCandidates={art=>{onClose();onCandidates(art);}} knownNames={knownNames} onCreateCollection={onCreateCollection} showPreview={false} onLearn={onLearn}/></aside>}
  <footer className="viewer-bottom"><button disabled={!canNavigate} aria-label={t('Предыдущее','Previous')} title={t('Предыдущее','Previous')} onClick={onPrevious}><IconChevronLeft/></button><small>{index+1} / {items.length}</small><button disabled={!canNavigate} aria-label={t('Следующее','Next')} title={t('Следующее','Next')} onClick={onNext}><IconChevronRight/></button><span className="viewer-separator"/><button className="viewer-film-toggle" aria-expanded={filmOpen} aria-label={t('Лента изображений','Filmstrip')} title={t('Показать или скрыть ленту','Toggle filmstrip')} onClick={()=>setFilmOpen(value=>!value)}><IconLayoutGrid size={20}/><span>{t('Лента','Filmstrip')}</span></button><span className="viewer-separator"/><button aria-label={t('Уменьшить','Zoom out')} title={t('Уменьшить','Zoom out')} onClick={()=>setZoom(value=>Math.max(.25,value/1.25))}><IconZoomOut size={20}/></button><button className="viewer-percent" title={t('Масштаб 100% — оригинальный размер','100% actual size')} onClick={()=>setZoom(1/fit)}>{Math.round(fit*zoom*100)}%</button><button aria-label={t('Увеличить','Zoom in')} title={t('Увеличить','Zoom in')} onClick={()=>setZoom(value=>Math.min(16,value*1.25))}><IconZoomIn size={20}/></button><span className="viewer-separator"/><button title={t('Вписать изображение','Fit to screen')} aria-label={t('Вписать изображение','Fit to screen')} onClick={()=>setZoom(1)}><IconArrowsMaximize size={20}/></button></footer>
  {filmOpen&&<div ref={film} className="viewer-filmstrip viewer-film-popover" aria-label={t('Миниатюры изображений','Image thumbnails')}>{nearby.map(item=><button key={item.id} aria-label={t(`Открыть в ленте: ${item.name}`,`Open in filmstrip: ${item.name}`)} aria-current={item.id===artwork.id} onClick={()=>onSelect(item)}><img src={item.src} alt={item.name}/></button>)}</div>}
 </div>;
}
