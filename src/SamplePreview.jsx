import {useEffect,useRef} from 'react';import {IconX} from '@tabler/icons-react';
import {useI18n} from './i18n.js';
export default function SamplePreview({art,onClose}){
 const {t}=useI18n();
 const close=useRef(null);
 useEffect(()=>{const previous=document.activeElement;close.current?.focus();return()=>previous?.isConnected&&previous.focus();},[]);
 return <div className="profile-preview-backdrop" onClick={onClose}><section className="profile-preview" role="dialog" aria-modal="true" aria-label={t('Просмотр образца','Sample preview')} onClick={e=>e.stopPropagation()} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();onClose();}if(e.key==='Tab'){e.preventDefault();close.current?.focus();}}}><header><div><strong>{art.name}</strong><small>{art.width} × {art.height}</small></div><button ref={close} aria-label={t('Закрыть просмотр образца','Close sample preview')} onClick={onClose}><IconX size={22}/></button></header><img src={art.original||art.src} alt={art.name} onError={e=>{if(e.currentTarget.getAttribute('src')!==art.src)e.currentTarget.src=art.src;}}/></section></div>;
}
