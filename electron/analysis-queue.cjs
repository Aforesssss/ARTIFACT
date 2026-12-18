class AnalysisQueue {
 constructor(items=[]){this.items=[];this.keys=new Set();this.append(items);}
 append(items){let added=0;for(const item of items){const key=JSON.stringify([item.id,item.mtime,item.bytes]);if(this.keys.has(key))continue;this.keys.add(key);this.items.push(item);added++;}return added;}
}
module.exports={AnalysisQueue};
