import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {IconCheck,IconChevronDown} from '@tabler/icons-react';
import {filterChoices} from './choice-search.mjs';
import {useI18n} from './i18n.js';
export default function Choice({value,options,onChange,label,disabled=false,searchable=false}){
 const {t}=useI18n();
 const normalized=options.map(option=>Array.isArray(option)?{value:option[0],label:option[1]}:{value:option,label:String(option)});
 const canSearch=searchable||normalized.length>12,id=useId(),button=useRef(null),menu=useRef(null),input=useRef(null);
 const [open,setOpen]=useState(false),[active,setActive]=useState(0),[position,setPosition]=useState({}),[query,setQuery]=useState('');
 const filtered=filterChoices(normalized,query),selected=normalized.find(option=>String(option.value)===String(value));
 useLayoutEffect(()=>{if(!open)return;const rect=button.current.getBoundingClientRect(),height=Math.min(340,filtered.length*35+12+(canSearch?50:0)),room=innerHeight-rect.bottom-12,up=room<Math.min(height,180);setPosition({left:Math.max(8,Math.min(rect.left,innerWidth-Math.max(rect.width,220)-8)),width:Math.max(rect.width,220),maxHeight:up?Math.min(340,rect.top-12):Math.max(90,Math.min(340,room)),...(up?{bottom:innerHeight-rect.top+5}:{top:rect.bottom+5})});},[open,filtered.length,canSearch]);
 useEffect(()=>{if(!open)return;const outside=e=>{if(!button.current?.contains(e.target)&&!menu.current?.contains(e.target))setOpen(false);};const scroll=e=>{if(menu.current?.contains(e.target))return;setOpen(false);};document.addEventListener('pointerdown',outside);window.addEventListener('resize',scroll);document.addEventListener('scroll',scroll,true);return()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('resize',scroll);document.removeEventListener('scroll',scroll,true);};},[open]);
 useEffect(()=>{if(open&&canSearch)input.current?.focus();},[open,canSearch]);
 useEffect(()=>{if(open)menu.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({block:'nearest'});},[active,open]);
 const choose=index=>{const option=filtered[index];if(!option)return;onChange(option.value);setOpen(false);button.current?.focus();};
 const toggle=()=>{if(disabled)return;setQuery('');setActive(Math.max(0,normalized.findIndex(option=>String(option.value)===String(value))));setOpen(current=>!current);};
 const keys=e=>{if(['ArrowDown','ArrowUp','Home','End','Enter','Escape'].includes(e.key)){e.preventDefault();e.stopPropagation();if(e.key==='Escape'){setOpen(false);button.current?.focus();return;}if(!open){toggle();return;}if(e.key==='Enter'){choose(active);return;}if(filtered.length)setActive(index=>e.key==='Home'?0:e.key==='End'?filtered.length-1:e.key==='ArrowDown'?(index+1)%filtered.length:(index-1+filtered.length)%filtered.length);}else if(e.key==='Tab'&&e.target===input.current){e.preventDefault();e.stopPropagation();setOpen(false);button.current?.focus();}else if(e.key===' '&&e.target===button.current){e.preventDefault();e.stopPropagation();open?choose(active):toggle();}};
 return <div className="choice"><button ref={button} role="combobox" aria-label={label} aria-expanded={open} aria-controls={open?id:undefined} aria-activedescendant={open&&filtered.length?`${id}-${active}`:undefined} aria-haspopup="listbox" disabled={disabled} className={open?'choice-open':''} onClick={toggle} onKeyDown={keys}><span>{selected?.label??t('Выбрать','Select')}</span><IconChevronDown size={15}/></button>
  {open&&createPortal(<div ref={menu} className={`choice-menu chooser28 ${canSearch?'choice-searchable':''}`} style={position} onClick={e=>e.stopPropagation()}>
   {canSearch&&<input ref={input} className="choice-search" aria-label={`${t('Поиск','Search')}: ${label}`} placeholder={t('Поиск…','Search…')} value={query} onChange={e=>{setQuery(e.target.value);setActive(0);}} onKeyDown={keys}/>}
   <div id={id} role="listbox" aria-label={label}>{filtered.map((option,index)=><div key={String(option.value)} id={`${id}-${index}`} data-index={index} role="option" aria-selected={String(option.value)===String(value)} className={index===active?'choice-active':''} onPointerMove={()=>setActive(index)} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(index)}><span>{option.label}</span>{String(option.value)===String(value)&&<IconCheck size={15}/>}</div>)}</div>
   {!filtered.length&&<p className="choice-empty">{t('Совпадений нет','No matches')}</p>}
  </div>,document.body)}
 </div>;
}
