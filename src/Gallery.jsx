import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { layoutArtworks } from './library';
import {anchoredScroll} from './gallery-position.mjs';
import {useI18n} from './i18n.js';
export default function Gallery({ items, count, compact, floating=false, renderCard, resetKey = "" }) {
  const {t}=useI18n();
  const element = useRef(null);
  const [viewport, setViewport] = useState({ width: 600, height: 800, top: 0 });
  useLayoutEffect(() => {
    const node = element.current;
    let frame=0;
    const update = () => {if(frame)return;frame=requestAnimationFrame(()=>{frame=0;const next={width:node.clientWidth-(floating?0:8),height:node.clientHeight,top:node.scrollTop};setViewport(previous=>previous.width===next.width&&previous.height===next.height&&previous.top===next.top?previous:next);});};
    const observer = new ResizeObserver(update); observer.observe(node); update();
    node.addEventListener('scroll', update, { passive: true });
    return () => { observer.disconnect(); node.removeEventListener('scroll', update);cancelAnimationFrame(frame); };
  }, [floating]);
  const previous = useRef(null);
  const layout = useMemo(() => layoutArtworks(items, viewport.width, count, compact, floating?6:9), [items, viewport.width, count, compact, floating]);
  useLayoutEffect(()=>{
    const node=element.current,old=previous.current;
    const reset=!old||old.resetKey!==resetKey;
    node.scrollTop=reset?0:anchoredScroll(old.layout,layout,node.scrollTop);
    setViewport(v=>v.top===node.scrollTop?v:{...v,top:node.scrollTop});
    previous.current={layout,resetKey};
  },[layout,resetKey]);
  return <div className="gallery-scroll" ref={element} tabIndex={0} aria-label={t('Галерея изображений','Art gallery')}>
    <div className="virtual-gallery" style={{ height: Math.max(0,layout.height), position: 'relative' }}>
      {layout.positions.filter(p => p.top+p.height >= viewport.top-500 && p.top <= viewport.top+viewport.height+500).map(p => <div key={p.item.id} style={{ position: 'absolute', left: p.left, top: p.top, width: p.width, height: p.height }}>{renderCard(p.item)}</div>)}
    </div><div className="gallery-count">{t(`Показано изображений: ${items.length} · ${items.length ? 'Прокрутите, чтобы посмотреть больше' : 'Совпадений нет — сбросьте фильтры или добавьте папку'}`,`Showing ${items.length} images · ${items.length ? 'Scroll to explore' : 'No matches — clear filters or import a folder'}`)}</div>
  </div>;
}
