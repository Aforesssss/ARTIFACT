import {useState} from 'react';
import {IconX,IconUser,IconPlus} from '@tabler/icons-react';
import Choice from './Choice';
import {useI18n} from './i18n.js';
export default function QuickArtworkActions({art,profiles,names,onAssign,onAdd,onLearn,onClose,busyOutside}){
 const {t,tr}=useI18n();
 const [name,setName]=useState(''),[profileId,setProfileId]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const run=async action=>{setBusy(true);setError('');try{await action();onClose();}catch(e){setError(tr(e.message));}finally{setBusy(false);}};
 const locked=busy||busyOutside;
 return <div className="modal-backdrop"><section className="quick-artwork-dialog" role="dialog" aria-modal="true" aria-label={t('Персонаж и набор','Character & style set')} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();if(!busy)onClose();}}}>
  <header><h2>{t('Персонаж и набор','Character & style set')}</h2><button aria-label={t('Закрыть быстрые действия','Close quick actions')} disabled={busy} onClick={onClose}><IconX size={18}/></button></header>
  <div className="quick-artwork-preview"><img src={art.src} alt=""/><span>{art.name}</span></div>
  <section><label>{t('Имя персонажа','Character name')}<Choice label={t('Выбрать имя персонажа','Choose character name')} value={name} options={[["",t("Выбрать из списка","Pick from list")],...names.map(item=>[item,item])]} onChange={setName}/></label><input aria-label={t('Быстрое имя персонажа','Quick character name')} placeholder={t('Или новое имя…','Or enter a new name…')} value={name} onChange={e=>setName(e.target.value)}/><button disabled={locked||!name.trim()} onClick={()=>run(()=>onAssign(art,name))}><IconUser size={16}/> {t('Назначить этому арту','Assign to this image')}</button><button disabled={locked} onClick={()=>{onClose();onLearn(art,name);}}>{t('Добавить в образцы персонажа…','Add to character samples…')}</button></section>
  <section><label>{t('Набор рисовки','Style set')}<Choice label={t('Добавить в набор рисовки','Add to style set')} value={profileId} options={[["",t("Выбрать набор","Choose a set")],...profiles.filter(p=>p.kind==='style').map(p=>[p.id,t(`${p.name} · ${p.positiveIds.length} образцов`,`${p.name} · ${p.positiveIds.length} samples`)])]} onChange={setProfileId}/></label><button disabled={locked||!profileId||!window.artifact} onClick={()=>run(()=>onAdd(art,profileId))}><IconPlus size={16}/> {t('Добавить и обновить поиск','Add & refresh matches')}</button><small>{t('Сохранит образец в выбранном наборе. Другие наборы не изменятся.','Saves this sample into the selected style set. Other sets stay unchanged.')}</small></section>
  {error&&<p role="alert">{error}</p>}
 </section></div>;
}
