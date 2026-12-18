export function fitImage(bounds,image){if(!image?.width||!image?.height)return 1;return Math.max(.01,Math.min(1,Math.max(1,bounds.width-48)/image.width,Math.max(1,bounds.height-48)/image.height));}

export function viewerStage(bounds,width,height){
  return {width:Math.max(bounds.width,width+48),height:Math.max(bounds.height,height+48)};
}

export function anchoredZoom(bounds,image,scale,nextScale,point,scroll){
  const width=Math.max(1,image.width*scale),height=Math.max(1,image.height*scale);
  const nextWidth=Math.max(1,image.width*nextScale),nextHeight=Math.max(1,image.height*nextScale);
  const before=viewerStage(bounds,width,height),after=viewerStage(bounds,nextWidth,nextHeight);
  const offset=(cursor,position,extent,previousStage,nextExtent,nextStage,viewport)=>{
    const imagePoint=(cursor+position-(previousStage-extent)/2)/extent;
    const desired=(nextStage-nextExtent)/2+imagePoint*nextExtent-cursor;
    return Math.max(0,Math.min(nextStage-viewport,desired));
  };
  return {
    left:offset(point.x,scroll.left,width,before.width,nextWidth,after.width,bounds.width),
    top:offset(point.y,scroll.top,height,before.height,nextHeight,after.height,bounds.height)
  };
}

const shortcuts={escape:'close',arrowleft:'previous',arrowright:'next',f:'favorite',i:'info',g:'film','0':'fit','1':'actual',delete:'trash'};
export function viewerShortcut(event){
  if(event.defaultPrevented||event.isComposing||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return null;
  if(event.target?.isContentEditable||event.target?.closest?.('input,textarea,select,[contenteditable=true],[role=combobox],[role=listbox],[role=option]'))return null;
  const key=event.key.toLowerCase();
  const action=Object.hasOwn(shortcuts,key)?shortcuts[key]:null;
  return event.repeat&&action!=='previous'&&action!=='next'?null:action;
}
