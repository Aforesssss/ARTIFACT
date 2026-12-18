import {useId,useMemo,useState} from 'react';
import {IconSearch,IconX} from '@tabler/icons-react';
import {searchSuggestions} from './search-query.mjs';
import {useI18n} from './i18n.js';
export default function SearchBox({value,onChange,names,tags,inputRef,scoped=false}){
 const {t,lang}=useI18n();
 const [focused,setFocused]=useState(false),[active,setActive]=useState(0),[dismissed,setDismissed]=useState(false),id=useId();
 const options=useMemo(()=>searchSuggestions(value,names,tags,lang),[value,names,tags,lang]),open=focused&&!dismissed&&!!options.length;
 const choose=option=>{onChange(option.query);setDismissed(true);inputRef.current?.focus();};
 return <div className="universal-search"><div className="search-box"><IconSearch size={21} stroke={1.7}/><input ref={inputRef} role="combobox" aria-label={t('Поиск по библиотеке','Search library')} aria-autocomplete="list" aria-expanded={open} aria-controls={open?id:undefined} aria-activedescendant={open?`${id}-${Math.min(active,options.length-1)}`:undefined} placeholder={scoped?t("Поиск по тегам (с фильтрами)…","Search tags (filtered)…"):t("Поиск по тегам, персонажам и именам","Search tags, characters, and filenames")} value={value} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} onChange={e=>{onChange(e.target.value);setActive(0);setDismissed(false);}} onKeyDown={e=>{if(e.key==='Escape'){setDismissed(true);e.stopPropagation();}else if(open&&['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();setActive(i=>(i+(e.key==='ArrowDown'?1:-1)+options.length)%options.length);}else if(open&&e.key==='Enter'){e.preventDefault();choose(options[Math.min(active,options.length-1)]);}}}/>{value&&<button aria-label={t('Очистить поиск','Clear search')} onClick={()=>{onChange('');inputRef.current?.focus();}}><IconX size={16}/></button>}</div>
 {open&&<div className="search-suggestions" id={id} role="listbox" aria-label={t('Подсказки поиска','Search suggestions')}>{options.map((option,index)=><div key={`${option.kind}:${option.value}`} role="option" aria-selected={active===index} id={`${id}-${index}`} className={active===index?'active':''} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(option)}><span>{option.label}</span><small>{option.kind}</small></div>)}<p>{t('Ищет по тегам, именам и персонажам (слова через пробел уточняют выдачу). Для поиска по описанию сцены нажмите «По смыслу (CLIP)» справа.','Matches tags, filenames, and characters (space-separated words narrow results). For scene descriptions, click Semantic (CLIP) on the right.')}</p></div>}
 </div>;
}
