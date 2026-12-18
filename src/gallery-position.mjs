export function anchoredScroll(previous,next,top){
 if(!previous||top<=0)return 0;
 const byId=new Map(next.positions.map(p=>[p.item.id,p]));
 const anchor=previous.positions.find(p=>p.top+p.height>top&&byId.has(p.item.id));
 if(!anchor)return top;
 return Math.max(0,byId.get(anchor.item.id).top+(top-anchor.top));
}
