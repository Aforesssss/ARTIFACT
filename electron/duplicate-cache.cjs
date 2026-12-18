const {createHash}=require('node:crypto');
const {duplicateGroups,visualCopyGroups}=require('./file-actions.cjs');
function duplicateView(items, previousKey) {
  const hash=createHash('sha256');
  for(const {id,private:hidden,mtime,bytes,fingerprint} of items) {
    if(hidden || !fingerprint || fingerprint.mtime!==mtime || fingerprint.bytes!==bytes) continue;
    const copy=fingerprint.copy;
    hash.update(JSON.stringify([id,mtime,bytes,fingerprint.version,fingerprint.file,fingerprint.pixels,
      copy?.version,copy?.dhash,copy?.ratio,copy?.rgb?.length]));
    if(typeof copy?.rgb==='string')hash.update(copy.rgb);
  }
  const key=hash.digest('hex');
  return {key,result:key===previousKey?null:{
    duplicateGroups:duplicateGroups(items.filter(item=>!item.private)),
    visualCopies:visualCopyGroups(items)
  }};
}
// Keep the synchronous helper available to callers that already own a snapshot.
function createDuplicateCache(){
  let key,result;
  return items=>{
    const next=duplicateView(items,key);
    key=next.key;
    if(next.result)result=next.result;
    return result;
  };
}
module.exports={createDuplicateCache,duplicateView};
