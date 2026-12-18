import {IconX} from '@tabler/icons-react';
import {useI18n} from './i18n.js';
export default function ActiveFilters({tokens,search,onChange,onClear,onSearchEverywhere}){
 const {t}=useI18n();
 if(!tokens.length&&!search.trim())return null;
 return <div className="active-filter-bar" aria-label={t('Активные условия поиска','Active search filters')}><span>{t('Сейчас:','Active:')}</span>{tokens.map(tok=><button key={tok.key} className="filter-token" aria-label={t(`Снять фильтр: ${tok.label}`,`Remove filter: ${tok.label}`)} title={t(`Снять фильтр: ${tok.label}`,`Remove filter: ${tok.label}`)} onClick={()=>onChange(tok.key,tok.reset)}>{tok.label}<IconX size={13}/></button>)}{search.trim()&&<button className="filter-token" aria-label={t('Снять поисковый запрос','Clear search query')} onClick={()=>onChange('search','')}>{t('Поиск','Search')}: {search}<IconX size={13}/></button>}{tokens.length>0&&search.trim()&&<button onClick={onSearchEverywhere}>{t('Искать без фильтров','Search without filters')}</button>}<button className="filters-reset" onClick={onClear}>{t('Сбросить всё','Reset all')}</button></div>;
}
