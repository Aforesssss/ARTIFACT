const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const sharp = require('sharp');

const HASH_VERSION = 'decoded-rgba-v1';
const COPY_VERSION='visual-copy-v1';
async function copySignature(file,metadata){
  if(metadata.pages>1)return null;
  const gray=await sharp(file).rotate().flatten({background:'#fff'}).resize(9,8,{fit:'fill'}).grayscale().raw().toBuffer();
  let bits='';for(let y=0;y<8;y++)for(let x=0;x<8;x++)bits+=gray[y*9+x]>gray[y*9+x+1]?'1':'0';
  const dhash=BigInt('0b'+bits).toString(16).padStart(16,'0');
  const {data,info}=await sharp(file).rotate().flatten({background:'#fff'}).resize(32,32,{fit:'fill'}).blur(.6).toColourspace('srgb').removeAlpha().raw().toBuffer({resolveWithObject:true});
  if(info.channels!==3)throw Error('Unexpected visual copy tensor');
  const rotated=metadata.orientation>=5&&metadata.orientation<=8;
  const ratio=metadata.autoOrient?metadata.autoOrient.width/metadata.autoOrient.height:rotated?metadata.height/metadata.width:metadata.width/metadata.height;
  return {version:COPY_VERSION,dhash,ratio,rgb:data.toString('base64')};
}
async function fingerprint(item) {
  const before = await fs.promises.stat(item.path);
  const cached=item.fingerprint?.version===HASH_VERSION&&item.fingerprint.mtime===before.mtimeMs&&item.fingerprint.bytes===before.size?item.fingerprint:null;
  if(cached&&cached.copyVersion===COPY_VERSION)return cached;
  if(cached){const copy=await copySignature(item.path,await sharp(item.path).metadata());const after=await fs.promises.stat(item.path);if(before.size!==after.size||before.mtimeMs!==after.mtimeMs)throw Error('File changed during duplicate scan');return {...cached,copy,copyVersion:COPY_VERSION};}
  const bytes = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(item.path)) bytes.update(chunk);
  // No resize, lossy thumbnail, or perceptual threshold: compare every decoded pixel.
  // Animated images use byte equality only; the first frame cannot establish equality.
  const metadata = await sharp(item.path).metadata();
  let pixels = null;
  if (!(metadata.pages > 1)) {
    const hash = crypto.createHash('sha256');
    const decoded=sharp(item.path, { limitInputPixels: 150000000 }).rotate().toColourspace('srgb').ensureAlpha().raw();
    decoded.once('info',info=>hash.update(`${info.width}:${info.height}:${info.channels}:`));
    for await (const chunk of decoded) hash.update(chunk);
    pixels = hash.digest('hex');
  }
  const after = await fs.promises.stat(item.path);
  if (before.mtimeMs !== after.mtimeMs || before.size !== after.size) throw Error('File changed during duplicate scan');
  const copy=await copySignature(item.path,metadata),end=await fs.promises.stat(item.path);if(end.size!==after.size||end.mtimeMs!==after.mtimeMs)throw Error('File changed during duplicate scan');
  return { version: HASH_VERSION, mtime: end.mtimeMs, bytes: end.size, file: bytes.digest('hex'), pixels,copy,copyVersion:COPY_VERSION };
}

async function phoneFingerprint(item,sha256) {
  const copy=await copySignature(item.path,await sharp(item.path).metadata());
  if(!copy)return null;
  const stat=await fs.promises.lstat(item.path);
  if(!stat.isFile()||stat.isSymbolicLink()||stat.mtimeMs!==item.mtime||stat.size!==item.bytes)return null;
  // A full scan still fills in the decoded pixel hash.
  return {version:'phone-visual-v1',mtime:item.mtime,bytes:item.bytes,file:sha256,copy,copyVersion:COPY_VERSION};
}

function matchingVisualCopies(item,items) {
  return items.filter(candidate=>candidate.id!==item.id&&!candidate.private&&
    candidate.fingerprint?.mtime===candidate.mtime&&candidate.fingerprint?.bytes===candidate.bytes&&
    sameVisualCopy(item,candidate)).map(({id,path,mtime,bytes})=>({id,path,mtime,bytes}));
}

function sameVisualCopy(a,b){
 const x=a.fingerprint?.copy,y=b.fingerprint?.copy;if(x?.version!==COPY_VERSION||y?.version!==COPY_VERSION||Math.abs(x.ratio-y.ratio)>Math.max(x.ratio,y.ratio)*.015)return false;
 let distance=0;const counts=[0,1,1,2,1,2,2,3,1,2,2,3,2,3,3,4];
 for(let i=0;i<16;i++){distance+=counts[parseInt(x.dhash[i],16)^parseInt(y.dhash[i],16)];if(distance>6)return false;}
 const p=Buffer.from(x.rgb,'base64'),q=Buffer.from(y.rgb,'base64');if(p.length!==3072||q.length!==3072)return false;
 let error=0,square=0;for(let i=0;i<p.length;i++){const delta=p[i]-q[i];error+=Math.abs(delta);square+=delta*delta;}
 return error/p.length<=4&&Math.sqrt(square/p.length)<=7;
}
function visualCopyGroups(items){
 const available=items.filter(item=>!item.private&&item.fingerprint?.mtime===item.mtime&&item.fingerprint?.bytes===item.bytes&&item.fingerprint?.copy?.version===COPY_VERSION),groups=[],buckets=new Map();
 for(const item of available){
  const hash=item.fingerprint.copy.dhash,candidates=new Set();
  for(let part=0;part<8;part++){const key=`${part}:${hash.slice(part*2,part*2+2)}`;for(const index of buckets.get(key)||[])candidates.add(index);}
  let selected=null;for(const index of candidates){const group=groups[index];if(group.every(other=>sameVisualCopy(item,other))){selected=index;break;}}
  if(selected===null){selected=groups.length;groups.push([]);}groups[selected].push(item);
  for(let part=0;part<8;part++){const key=`${part}:${hash.slice(part*2,part*2+2)}`;if(!buckets.has(key))buckets.set(key,new Set());buckets.get(key).add(selected);}
 }
 return groups.filter(group=>group.length>1).map(group=>group.map(item=>item.id));
}

function duplicateGroups(items) {
  const parent = new Map(items.map(item => [item.id, item.id]));
  const find = id => { let root=id; while(parent.get(root)!==root)root=parent.get(root); while(parent.get(id)!==id){const next=parent.get(id);parent.set(id,root);id=next;}return root; };
  const hashes = new Map();
  for (const item of items) {
    const hash = item.fingerprint;
    if (!hash || hash.version !== HASH_VERSION || hash.mtime !== item.mtime || hash.bytes !== item.bytes) continue;
    for (const key of [`file:${hash.file}`, ...(hash.pixels ? [`pixels:${hash.pixels}`] : [])]) {
      if (hashes.has(key)) parent.set(find(item.id),find(hashes.get(key)));
      else hashes.set(key,item.id);
    }
  }
  const groups=new Map();
  for(const item of items){const root=find(item.id);if(!groups.has(root))groups.set(root,[]);groups.get(root).push(item.id);}
  return [...groups.values()].filter(ids=>ids.length>1);
}

async function trashIndexed(library, snapshots, trash) {
  const report={removed:[],missing:[],errors:[]};
  for (const snapshot of snapshots) {
    try {
      const current=library.get(snapshot.id);
      if(!current){const archived=library.detached(snapshot.id);if(archived&&archived.path===snapshot.path&&archived.mtime===snapshot.mtime&&archived.bytes===snapshot.bytes&&await require('./missing-files.cjs').confirmedMissing(snapshot.path)){report.missing.push(snapshot.id);continue;}}
      if(!current || current.path!==snapshot.path || current.mtime!==snapshot.mtime || current.bytes!==snapshot.bytes) throw Error('Library entry changed; review the selection again');
      const file=path.resolve(current.path), stat=await fs.promises.lstat(file);
      if(!stat.isFile() || stat.isSymbolicLink())throw Error('Only regular indexed image files can be moved to the Recycle Bin');
      if(stat.size!==current.bytes || stat.mtimeMs!==current.mtime)throw Error('File changed on disk; reindex and review it again');
      await trash(file);
      library.detach(current.id);
      report.removed.push(current.id);
    }catch(error){
      if(error.code==='ENOENT'&&await require('./missing-files.cjs').confirmedMissing(snapshot.path)){
        const current=library.get(snapshot.id);
        if(current&&current.path===snapshot.path&&current.mtime===snapshot.mtime&&current.bytes===snapshot.bytes){library.detach(current.id);report.missing.push(current.id);continue;}
      }
      report.errors.push({id:snapshot.id,path:snapshot.path,message:error.message});
    }
  }
  return report;
}
module.exports={fingerprint,duplicateGroups,visualCopyGroups,sameVisualCopy,matchingVisualCopies,phoneFingerprint,trashIndexed};
