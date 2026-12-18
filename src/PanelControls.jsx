import {IconCheck,IconChevronLeft,IconChevronRight,IconMinus,IconPlus} from '@tabler/icons-react';
import {useI18n} from './i18n.js';

export function Steps({label,value,min=0,max=100,step=5,onChange,disabled=false,suffix=''}) {
  const {t}=useI18n();
  return <div className="steps28"><span>{label}</span>
    <div><button type="button" aria-label={`${t('Уменьшить','Decrease')} — ${label}`} disabled={disabled||value<=min} onClick={()=>onChange(Math.max(min,value-step))}><IconMinus/></button>
      <output>{value}{suffix}</output>
      <button type="button" aria-label={`${t('Увеличить','Increase')} — ${label}`} disabled={disabled||value>=max} onClick={()=>onChange(Math.min(max,value+step))}><IconPlus/></button></div>
  </div>;
}
export function Segments({label,value,options,onChange,disabled=false}) {
  return <div className="segments28" role="group" aria-label={label}>{options.map(([id,text])=>
    <button type="button" key={id} disabled={disabled} aria-pressed={value===id} onClick={()=>onChange(id)}>{text}</button>)}</div>;
}
export function Switch({label,value,onChange,disabled=false}) {
  return <button className="switch28" type="button" role="switch" aria-checked={value} disabled={disabled} onClick={()=>onChange(!value)}>{label}<i/></button>;
}
export function Row({icon:Icon,label,detail,onClick}){
  return <button type="button" className="row28" onClick={onClick}><Icon/><span>{label}</span><small>{detail}</small><IconChevronRight/></button>;
}
export function Back({label,onClick}){
  return <button type="button" className="back28" onClick={onClick}><IconChevronLeft/>{label}</button>;
}
export function Pick({options,value,onChange,disabled=false,label}){
  return <div className="pick28" role="group" aria-label={label}>{options.map(([id,text])=><button type="button" key={id} disabled={disabled} aria-pressed={id===value} onClick={()=>onChange(id)}>{text}{id===value&&<IconCheck/>}</button>)}</div>;
}
