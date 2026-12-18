export function preferredCopy(members){return [...members].sort((a,b)=>Number(!!b.favorite)-Number(!!a.favorite)||(b.rating||0)-(a.rating||0)||(b.width*b.height)-(a.width*a.height)||(b.bytes||0)-(a.bytes||0)||String(a.id).localeCompare(String(b.id)))[0]?.id;}
export function copySelection(groups,items){const map=new Map(items.map(item=>[item.id,item]));return groups.flatMap(ids=>{const members=ids.map(id=>map.get(id)).filter(item=>item&&!item.private),keep=preferredCopy(members);return members.filter(item=>item.id!==keep).map(item=>item.id);});}

