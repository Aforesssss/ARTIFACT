import { useEffect, useRef } from 'react';
import { useI18n } from './i18n.js';
import './demo-gallery.css';

// Deliberately isolated: only static local images, in-memory selections and native dialog APIs.
const studies = [
  { title: 'Orbit', src: './assets/01-orbit.png', detailRu: 'Орбита', detailEn: 'Orbit geometric study' },
  { title: 'Arc', src: './assets/02-arc.png', detailRu: 'Дуга', detailEn: 'Arc geometric study' },
  { title: 'Phase', src: './assets/03-phase.png', detailRu: 'Фаза', detailEn: 'Phase geometric study' }
];

export default function DemoGallery({ onExit }) {
  const { t, isEn } = useI18n();
  const panel = useRef(null);
  useEffect(() => {
    const dialog = panel.current;
    const previouslyFocused = document.activeElement;
    dialog.showModal();
    return () => { dialog.close(); previouslyFocused?.focus?.(); };
  }, []);
  return <dialog ref={panel} className="demo-room" aria-labelledby="demo-heading"
    onCancel={event => {event.preventDefault();onExit();}}
    onKeyDown={event => {event.stopPropagation(); if(event.key === 'Escape'){event.preventDefault();onExit();}}}>
    <header className="demo-room-head"><span className="demo-badge">{t('Демо-режим','Demo mode')}</span>
      <button autoFocus type="button" className="demo-exit" onClick={onExit}>{t('Выйти из демо','Exit demo')}</button></header>
    <h2 id="demo-heading">{t('Три этюда','Three studies')}</h2>
    <p>{t('Посмотрите на работы. В вашу библиотеку ничего не добавится.','Preview built-in sample images. Nothing is added to your library.')}</p>
    <div className="demo-studies">{studies.map(({title,src,detailRu,detailEn}) => <figure key={title}>
      <img src={src} alt={isEn ? detailEn : detailRu} width="540" height="360"/><figcaption>{title}</figcaption>
    </figure>)}</div>
    <footer>{t('Геометрические этюды ARTIFACT · CC0','ARTIFACT geometric studies · CC0')}</footer>
  </dialog>;
}
