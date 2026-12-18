import {useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {IconCheck,IconChevronLeft,IconChevronRight,IconFolder} from '@tabler/icons-react';
import {useI18n} from './i18n.js';

function fit(anchor, extent, viewport) {
  const edge=8;
  const start=anchor+extent+edge<=viewport?anchor:anchor-extent;
  return Math.max(edge,Math.min(start,viewport-extent-edge));
}

export default function ContextMenu({anchor,label,actions,collections,onToggleCollection,onClose}) {
  const {t}=useI18n();
  const panel=useRef(null);
  const [showCollections,setShowCollections]=useState(false);
  const [updating,setUpdating]=useState(null);

  const close=(restoreFocus=false)=>{
    onClose();
    if(restoreFocus&&anchor.trigger.isConnected)anchor.trigger.focus({preventScroll:true});
  };

  useLayoutEffect(()=>{
    const menu=panel.current;
    const position=()=>{
      const {width,height}=menu.getBoundingClientRect();
      menu.style.left=fit(anchor.x,width,document.documentElement.clientWidth)+'px';
      menu.style.top=fit(anchor.y,height,document.documentElement.clientHeight)+'px';
    };
    const dismissOutside=event=>{
      if(!(event.target instanceof Node)||!menu.contains(event.target))onClose();
    };
    const dismissOnEscape=event=>{
      if(event.key!=='Escape')return;
      event.stopPropagation();
      onClose();
      if(anchor.trigger.isConnected)anchor.trigger.focus({preventScroll:true});
    };
    position();
    const focusTarget=showCollections?menu.querySelector('button'):menu.querySelector('[role="menuitem"]:not(:disabled)');
    focusTarget?.focus({preventScroll:true});
    window.addEventListener('resize',position);
    document.addEventListener('keydown',dismissOnEscape,true);
    document.addEventListener('pointerdown',dismissOutside,true);
    document.addEventListener('scroll',dismissOutside,true);
    document.addEventListener('wheel',dismissOutside,{capture:true,passive:true});
    return ()=>{
      window.removeEventListener('resize',position);
      document.removeEventListener('keydown',dismissOnEscape,true);
      document.removeEventListener('pointerdown',dismissOutside,true);
      document.removeEventListener('scroll',dismissOutside,true);
      document.removeEventListener('wheel',dismissOutside,true);
    };
  },[anchor,onClose,showCollections]);

  const onKeyDown=event=>{
    if(event.key==='Tab'){
      close(true);
      return;
    }
    if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
    const buttons=[...panel.current.querySelectorAll('button:not(:disabled)')];
    if(!buttons.length)return;
    event.preventDefault();
    const index=buttons.indexOf(document.activeElement);
    const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:
      (index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;
    buttons[next].focus({preventScroll:true});
  };

  return createPortal(
    <div ref={panel} className="art-context-menu" role="menu" aria-label={showCollections?t('Ручные коллекции','Manual collections'):label}
      onContextMenu={event=>event.preventDefault()} onKeyDown={onKeyDown}>
      {showCollections?<><button type="button" role="menuitem" onClick={()=>setShowCollections(false)}><IconChevronLeft size={17}/><span>{t('Коллекции','Collections')}</span></button>
        <hr role="separator"/>
        {collections.length?collections.map(({id,name,checked})=><button key={id} type="button"
          role="menuitemcheckbox" aria-checked={checked} aria-disabled={updating!==null} title={name}
          onClick={async()=>{if(updating!==null)return;setUpdating(id);try{await onToggleCollection(id);}finally{setUpdating(null);}}}>
          {checked?<IconCheck size={17}/>:<IconFolder size={17}/>}<span>{name}</span>
        </button>):<p>{t('Нет ручных коллекций','No manual collections')}</p>}
      </>:<>{actions.map(({id,label,icon:Icon,onClick,disabled,danger,submenu})=><div key={id} role="none">
        {danger&&<hr role="separator"/>}
        <button type="button" role="menuitem" disabled={disabled} className={danger?'danger':undefined}
          aria-haspopup={submenu?'menu':undefined} onClick={()=>{
            if(submenu)setShowCollections(true);
            else{close(true);onClick();}
          }}><Icon size={17}/><span>{label}</span>{submenu&&<IconChevronRight size={14}/>}</button>
      </div>)}</>}
    </div>,document.body
  );
}
