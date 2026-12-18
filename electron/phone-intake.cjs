const fs=require('node:fs');const path=require('node:path');const http=require('node:http');const os=require('node:os');
const {randomBytes,randomInt,randomUUID}=require('node:crypto');
const {migrateIntake,IntakeStore}=require('./phone-store.cjs');const {PhoneHashes}=require('./phone-hashes.cjs');
const {fileFormat,walk}=require('./library.cjs');const {decodeIndexedImage}=require('./image-decoder.cjs');
const {phoneFingerprint}=require('./file-actions.cjs');
const {confirmedMissing}=require('./missing-files.cjs');
const MAX_FILE=100*1024*1024,CHUNK=4*1024*1024,SOURCES=['Telegram','Reddit','X','Другое'];
const secret=()=>randomBytes(32).toString('hex');const shaPattern=/^[a-f0-9]{64}$/;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function problem(message,status=400){return Object.assign(Error(message),{status});}
function privateIPv4(address){const n=address.split('.').map(Number);return n.length===4&&n.every(v=>Number.isInteger(v)&&v>=0&&v<=255)&&(n[0]===10||(n[0]===172&&n[1]>=16&&n[1]<=31)||(n[0]===192&&n[1]===168));}
function addresses(){return Object.entries(os.networkInterfaces()).flatMap(([name,values])=>(values||[]).filter(v=>v.family==='IPv4'&&!v.internal&&privateIPv4(v.address)).map(v=>({name,address:v.address})));}
function safeName(value){let name=path.win32.basename(path.posix.basename(String(value||''))).replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[ .]+$/g,'').slice(0,150);if(!name||/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(name))name=`image-${name||'art'}`;return name;}
function entry(input){const bytes=Number(input.bytes),sha256=String(input.sha256||'');if(!shaPattern.test(sha256)||!Number.isSafeInteger(bytes)||bytes<1||bytes>MAX_FILE)throw problem('Недопустимый размер или отпечаток файла');if(!/\.(png|jpe?g|webp|gif|bmp)$/i.test(String(input.name)))throw problem('Выберите PNG, JPG, WEBP, GIF или BMP');return {sha256,bytes,name:safeName(input.name),source:SOURCES.includes(input.source)?input.source:'Другое'};}
async function body(req,limit){let bytes=0;const chunks=[];for await(const chunk of req){bytes+=chunk.length;if(bytes>limit)throw problem('Запрос слишком большой',413);chunks.push(chunk);}return Buffer.concat(chunks);}
async function jsonBody(req){if(!String(req.headers['content-type']).startsWith('application/json'))throw problem('Ожидался JSON',415);try{return JSON.parse((await body(req,512*1024)).toString());}catch(error){if(error.status)throw error;throw problem('Повреждённый запрос');}}
function publicReport(batch,library){if(!batch)return null;const rows=Object.values(batch.entries||{}),ids=[...new Set(rows.filter(r=>r.status==='added').map(r=>r.imageId))];return {id:batch.id,at:batch.at,checked:rows.filter(r=>r.status!=='pending').length,total:rows.length,added:rows.filter(r=>r.status==='added').length,existing:rows.filter(r=>r.status==='exists').length,visualCopies:rows.filter(r=>r.status==='added'&&r.visualCopy).map(r=>r.name),errors:rows.filter(r=>r.status==='error').map(r=>({name:r.name,message:r.error})),ids,pending:ids.filter(id=>{const i=library.get(id);return i&&(!i.ai||i.ai.mtime!==i.mtime||i.ai.bytes!==i.bytes);}).length};}
class PhoneIntake{
 constructor({library,defaultInbox,clientDirectory,indexFile,onImported,onRemoved,onChange,validateImage=decodeIndexedImage,allowLoopback=false,now=Date.now}){
  this.library=library;this.defaultInbox=defaultInbox;this.clientDirectory=clientDirectory;this.indexFile=indexFile;this.onImported=onImported;this.onRemoved=onRemoved;this.onChange=onChange||(()=>{});this.validateImage=validateImage;this.allowLoopback=allowLoopback;this.now=now;
  this.store=new IntakeStore(library);this.hashes=new PhoneHashes(this.store,()=>this.changed());this.lastBatch=this.store.lastBatch();this.chain=Promise.resolve();this.indexUpdates=new Set();this.seen=new Map();this.pending=new Map();this.sessions=new Map();this.sockets=new Set();this.closed=false;this.watchEnabled=library.setting('phoneWatch')===true;this.root=library.setting('phoneInbox')||'';
 }
 async initialize(){if(this.root){try{await this.ensureRoot();await this.cleanupParts();}catch(error){this.watchError=`Папка приёма недоступна: ${error.message}`;}if(this.watchEnabled)this.startWatch();}this.cleanupInterval=setInterval(()=>this.cleanupParts().catch(error=>{this.watchError=error.message;this.changed();}),3600000);this.cleanupInterval.unref?.();return this;}
 changed(){if(this.closed||this.changeTimer)return;this.changeTimer=setTimeout(()=>{this.changeTimer=null;if(!this.closed)this.onChange(this.state());},200);this.changeTimer.unref?.();}
 state(){return {directory:this.root||this.defaultInbox,configured:!!this.root,watching:this.watchEnabled,addresses:addresses(),preferredAddress:this.store.preference('address'),running:!!this.server,url:this.url||'',pairUrl:this.url&&this.pairSecret?`${this.url}#pair=${this.pairSecret}`:'',expiresAt:this.pairExpires||0,pending:[...this.pending.values()].filter(v=>v.status==='pending'&&v.expires>this.now()).map(({id,name,code})=>({id,name,code})),devices:[...this.sessions.values()].map(v=>({name:v.name})),index:{...this.hashes.state},report:publicReport(this.lastBatch,this.library),transfer:this.transfer,watchError:this.watchError||null};}
 setPreferredAddress(address){if(!(this.allowLoopback&&address==='127.0.0.1')&&!addresses().some(row=>row.address===address))throw problem('Этот адрес не назначен компьютеру');this.store.preference('address',address);this.changed();return this.state();}
 async configure(directory,watching=this.watchEnabled){if(this.server)throw problem('Сначала выключите приём с телефона');const previous={root:this.root,watching:this.watchEnabled};this.watchEnabled=false;this.stopWatch();await this.chain;
  try{this.root=path.resolve(directory||this.defaultInbox);await this.ensureRoot();this.library.setting('phoneInbox',this.root);this.watchEnabled=!!watching;this.library.setting('phoneWatch',this.watchEnabled);this.watchError=null;this.seen.clear();if(this.watchEnabled)this.startWatch();this.changed();return this.state();}
  catch(error){this.root=previous.root;this.watchEnabled=previous.watching;this.watchError=error.message;if(this.watchEnabled&&this.root)this.startWatch();this.changed();throw error;}
 }
 async ensureRoot(){await fs.promises.mkdir(this.root,{recursive:true});this.root=await fs.promises.realpath(this.root);for(const name of [...SOURCES,'.artifact-incoming']){const folder=path.join(this.root,name);await fs.promises.mkdir(folder,{recursive:true});const stat=await fs.promises.lstat(folder);if(stat.isSymbolicLink()||!stat.isDirectory())throw problem('Подпапка приёма должна быть обычной папкой');}}
 async safeFolder(source,root=this.root){const directory=path.join(root,source);const actual=await fs.promises.realpath(directory),relative=path.relative(root,actual),same=process.platform==='win32'?actual.toLowerCase()===directory.toLowerCase():actual===directory;if(relative.startsWith('..')||path.isAbsolute(relative)||!same)throw problem('Папка приёма была перемещена или заменена');return directory;}
 async partsDirectory(){return this.safeFolder('.artifact-incoming');}
 async partFile(hash){if(!shaPattern.test(hash))throw problem('Неверный отпечаток');const root=this.store.upload(hash)?.inbox||this.root;return path.join(await this.safeFolder('.artifact-incoming',root),`${hash}.part`);}
 exclusive(run){const next=this.chain.then(()=>{if(this.closed)throw problem('Приём завершён',503);return run();});this.chain=next.catch(()=>{});return next;}
 async prepare(){return this.hashes.prepare();}
 async ready(){if(!this.hashes.state.ready)throw problem(this.hashes.state.error||'Проверяем существующую коллекцию',425);if(this.indexUpdates.size)await Promise.allSettled([...this.indexUpdates]);}
 rememberIndexed(item){if(this.closed||!this.hashes.worker)return;let task;task=this.hashes.hash(item.path).then(value=>{if(this.closed)return;const current=this.library.get(item.id);if(current?.mtime===value.mtime&&current?.bytes===value.bytes)this.store.hashes([{image_id:item.id,path:item.path,...value}]);}).catch(error=>{if(!this.closed){this.watchError=error.message;this.changed();}}).finally(()=>this.indexUpdates.delete(task));this.indexUpdates.add(task);}
 async findExisting(hash,bytes){for(const row of this.store.matches(hash,bytes)){
  const item=this.library.get(row.image_id);if(!item||item.path!==row.path){this.store.hashes([{image_id:row.image_id,unavailable:true}]);continue;}
  try{const stat=await fs.promises.stat(item.path);if(!stat.isFile())continue;let value=row;if(stat.size!==row.bytes||stat.mtimeMs!==row.mtime){value=await this.hashes.hash(item.path);this.store.hashes([{image_id:item.id,path:item.path,...value}]);}if(value.sha256===hash&&value.bytes===bytes)return item.id;}catch{this.store.hashes([{image_id:row.image_id,unavailable:true}]);}
 }return null;}
 async start(address){if(this.server)return this.state();if(!this.root)await this.configure(this.defaultInbox,true);await this.ensureRoot();await this.cleanupParts();
  if(!(this.allowLoopback&&address==='127.0.0.1')&&!addresses().some(v=>v.address===address))throw problem('Выберите адрес домашней сети');
  const server=http.createServer((req,res)=>this.handle(req,res));server.requestTimeout=120000;server.headersTimeout=15000;server.maxHeadersCount=40;server.maxConnections=12;
  server.on('connection',socket=>{this.sockets.add(socket);socket.on('close',()=>this.sockets.delete(socket));});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,address,()=>{server.removeListener('error',reject);resolve();});});
  server.on('error',error=>{this.watchError=error.message;this.changed();});this.server=server;this.url=`http://${address}:${server.address().port}/`;this.setPreferredAddress(address);this.renewPair();
  this.prepare().catch(error=>{this.watchError=error.message;this.changed();});this.changed();return this.state();
 }
 renewPair(){this.pairSecret=secret();this.pairExpires=this.now()+10*60*1000;this.changed();return this.state();}
 approve(id,allowed){
  const request=this.pending.get(id);
  if(!request||request.status!=='pending'||request.expires<this.now())throw problem('Запрос подключения истёк');
  if(allowed&&this.sessions.size>=4)throw problem('Уже подключены четыре устройства');
  request.status=allowed?'approved':'denied';
  if(allowed){
   request.token=secret();
   this.sessions.set(request.token,{name:request.name});
  }
  this.changed();
  return this.state();
 }
 async stop(){const server=this.server;this.server=null;this.url='';this.pairSecret='';this.pairExpires=0;this.pending.clear();this.sessions.clear();this.transfer=null;for(const socket of this.sockets)socket.destroy();this.sockets.clear();if(server)await new Promise(resolve=>server.close(()=>resolve()));await this.chain;this.changed();return this.state();}
 async cleanupParts(){if(!this.root)return;const folder=await this.partsDirectory();const cutoff=this.now()-7*86400000;
  for(const upload of this.store.uploads())if(upload.updated<cutoff){try{await fs.promises.rm(await this.partFile(upload.sha256),{force:true});this.store.removeUpload(upload.sha256);}catch(error){if(error.code!=='ENOENT')throw error;this.store.removeUpload(upload.sha256);}}
  for(const name of await fs.promises.readdir(folder))if(/^[a-f0-9]{64}\.part$/.test(name)){const file=path.join(folder,name),stat=await fs.promises.lstat(file);if(stat.isFile()&&stat.mtimeMs<cutoff&&!this.store.upload(name.slice(0,64)))await fs.promises.rm(file,{force:true});}
 }
 getBatch(id){const row=id&&this.library.db.prepare('SELECT data FROM intake_batches WHERE id=?').get(id);return row?JSON.parse(row.data):{id:randomUUID(),at:this.now(),entries:{}};}
 saveBatch(batch){this.store.batch(batch);this.lastBatch=batch;this.changed();}
 async manifest(input){await this.ready();if(!Array.isArray(input.files)||input.files.length>500||!input.files.length)throw problem('Выберите от 1 до 500 файлов');
  const batch=this.getBatch(typeof input.batchId==='string'?input.batchId:'');const result=[];
  for(const [i,raw] of input.files.entries()){const key=String(raw.key??i);if(!/^(0|[1-9][0-9]{0,2})$/.test(key))throw problem('Некорректный идентификатор файла');const value=entry(raw);const old=batch.entries[key];if(old&&old.sha256!==value.sha256)throw problem('Список партии изменился');if(!old&&Object.keys(batch.entries).length>=500)throw problem('В одной партии не больше 500 файлов');
   const existing=await this.findExisting(value.sha256,value.bytes);
   if(existing){batch.entries[key]={...value,status:old?.status==='added'?'added':'exists',imageId:existing,visualCopy:old?.visualCopy};result.push({key,status:'exists'});continue;}
   let upload=this.store.upload(value.sha256);if(upload&&upload.bytes!==value.bytes)throw problem('Размер не совпадает с незавершённой передачей');
   const file=await this.partFile(value.sha256);let offset=0;try{const stat=await fs.promises.lstat(file);if(!stat.isFile()||stat.isSymbolicLink())throw problem('Временный файл недоступен');offset=stat.size;if(offset>value.bytes){await fs.promises.truncate(file,0);offset=0;}}catch(error){if(error.code!=='ENOENT')throw error;}
   if(upload?.final_path)offset=value.bytes;
   this.store.saveUpload(upload?{...upload,final_path:upload.final_path}:{...value,inbox:this.root});batch.entries[key]={...value,status:'pending'};result.push({key,status:'upload',offset});
  }this.saveBatch(batch);return {batchId:batch.id,files:result,report:publicReport(batch,this.library)};
 }
 async writeChunk(hash,offset,buffer){if(!shaPattern.test(hash))throw problem('Неверный отпечаток');const upload=this.store.upload(hash);if(!upload)throw problem('Сначала отправьте список файлов',404);if(!Number.isSafeInteger(offset)||offset<0||!buffer.length||buffer.length>CHUNK)throw problem('Некорректная часть файла');
  const file=await this.partFile(hash);let handle;try{try{const check=await fs.promises.lstat(file);if(check.isSymbolicLink()||!check.isFile())throw problem('Временный файл недоступен');}catch(error){if(error.code!=='ENOENT')throw error;}handle=await fs.promises.open(file,'a+');const stat=await handle.stat();if(stat.size!==offset)throw problem('Смещение изменилось. Повторите отправку списка.',409);if(stat.size+buffer.length>upload.bytes)throw problem('Размер файла превышен',413);await handle.writeFile(buffer);await handle.sync();this.store.saveUpload(upload);this.transfer={name:upload.name,received:offset+buffer.length,bytes:upload.bytes};this.changed();return {offset:offset+buffer.length};}finally{await handle?.close();}
 }
 async checkVisualCopy(item,sha256){
  const fingerprint=await phoneFingerprint(item,sha256);
  if(!fingerprint)return false;
  const indexed=this.library.get(item.id);
  if(!indexed||indexed.path!==item.path||indexed.mtime!==item.mtime||indexed.bytes!==item.bytes)return false;
  const previous=indexed.fingerprint;
  const current=previous?.mtime===item.mtime&&previous?.bytes===item.bytes;
  if(!current||!previous.copy){
   this.library.put({...indexed,fingerprint:current?{...previous,copy:fingerprint.copy,copyVersion:fingerprint.copyVersion}:fingerprint});
  }
  const {runWarmSearch}=await import('./warm-search-service.mjs');
  const candidates=await runWarmSearch(this.library,'phone-copies',{item:{id:item.id,fingerprint}});
  for(const candidate of candidates){
   const stat=await fs.promises.lstat(candidate.path).catch(()=>null);
   if(stat?.isFile()&&!stat.isSymbolicLink()&&stat.mtimeMs===candidate.mtime&&stat.size===candidate.bytes)return true;
  }
  return false;
 }
 async commit(input){await this.ready();const hash=String(input.sha256||''),key=String(input.key||''),batch=this.getBatch(input.batchId);const row=batch.entries[key];if(!row||row.sha256!==hash)throw problem('Файла нет в этой партии');
  try{
   const existing=await this.findExisting(hash,row.bytes);if(existing){const status=row.status==='added'?'added':'exists';batch.entries[key]={...row,status,imageId:existing};this.saveBatch(batch);return {status:'exists',report:publicReport(batch,this.library)};}
   const upload=this.store.upload(hash);if(!upload)throw problem('Передача не найдена',404);
   let file=await this.partFile(hash),value;
   // final_path is a crash-recovery checkpoint, never a path supplied by the phone.
   if(upload.final_path){const relative=path.relative(upload.inbox||this.root,upload.final_path);if(relative.startsWith('..')||path.isAbsolute(relative))throw problem('Папка приёма изменилась');file=upload.final_path;}
   value=await this.hashes.hash(file);if(value.sha256!==hash||value.bytes!==row.bytes){if(!upload.final_path)await fs.promises.rm(file,{force:true});this.store.removeUpload(hash);throw problem('Файл не прошёл проверку. Отправьте его заново');}
   const format=await fileFormat(file);await this.validateImage(file);
   if(!upload.final_path){const folder=await this.safeFolder(upload.source,upload.inbox||this.root),extension={PNG:'.png',JPG:'.jpg',WEBP:'.webp',GIF:'.gif',BMP:'.bmp'}[format],base=path.parse(upload.name).name;let target,created=false;
    for(let suffix=0;suffix<10000;suffix++){target=path.join(folder,`${base}${suffix?` (${suffix})`:''}${extension}`);try{await fs.promises.link(file,target);created=true;break;}catch(error){if(error.code==='EEXIST')continue;throw error;}}
    if(!created)throw problem('Не удалось сохранить файл');
    this.store.saveUpload({...upload,final_path:target});await fs.promises.rm(file,{force:true});file=target;
   }
   const item=await this.indexFile(file);if(item.bytes!==value.bytes||item.mtime!==value.mtime)throw problem('Файл изменился во время импорта. Повторите отправку.');this.store.hashes([{image_id:item.id,path:item.path,...value}]);
   const visualCopy=await this.checkVisualCopy(item,hash).catch(()=>false);
   batch.entries[key]={...row,status:'added',imageId:item.id,visualCopy};this.transfer=null;this.saveBatch(batch);this.store.removeUpload(hash);this.seen.set(file,`${item.bytes}:${item.mtime}`);await this.onImported?.(item);return {status:'added',report:publicReport(batch,this.library)};
  }catch(error){batch.entries[key]={...row,status:'error',error:error.message};this.saveBatch(batch);throw error;}
 }
 async handle(req,res){const reply=(status,value,type='application/json; charset=utf-8')=>{if(res.destroyed)return;res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; worker-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});res.end(type.startsWith('application/json')?JSON.stringify(value):value);};
  try{
   if(!this.server)throw problem('Приём выключен',503);const base=new URL(this.url),url=new URL(req.url,this.url);
   if(req.headers.host!==base.host||(req.headers.origin&&req.headers.origin!==base.origin))throw problem('Другой источник запроса',403);
   if(req.method==='GET'&&(url.pathname==='/'||url.pathname.startsWith('/assets/'))){const relative=url.pathname==='/'?'phone.html':url.pathname.slice(1);if(!/^(phone\.html|assets\/[A-Za-z0-9_.-]+\.(js|css))$/.test(relative))throw problem('Страница не найдена',404);const file=path.join(this.clientDirectory,relative);let data;try{data=await fs.promises.readFile(file);}catch{throw problem('Страница передачи не установлена',404);}return reply(200,data,relative.endsWith('.js')?'application/javascript; charset=utf-8':relative.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8');}
   if(req.method==='POST'&&url.pathname==='/api/pair'){
    const input=await jsonBody(req);if(input.secret!==this.pairSecret||!this.pairSecret||this.now()>this.pairExpires)throw problem('QR-код истёк. Обновите его на компьютере',403);
    for(const [id,p] of this.pending)if(p.expires<this.now())this.pending.delete(id);if(this.pending.size>=8)throw problem('Слишком много запросов подключения',429);
    const id=secret(),name=String(input.name||'Android').replace(/[\x00-\x1f]/g,'').slice(0,60),code=String(randomInt(0,1000000)).padStart(6,'0');this.pending.set(id,{id,name,code,status:'pending',expires:this.now()+10*60000});this.changed();return reply(200,{id,code});
   }
   if(req.method==='GET'&&/^\/api\/pair\/[a-f0-9]{64}$/.test(url.pathname)){
    const id=url.pathname.split('/').at(-1),pairing=this.pending.get(id);
    if(!pairing||pairing.expires<this.now())throw problem('Подключение истекло',403);
    if(pairing.status!=='approved')return reply(200,{status:pairing.status});
    this.pending.delete(id);
    return reply(200,{status:'approved',token:pairing.token});
   }
   const token=String(req.headers.authorization||'').replace(/^Bearer /,'');if(!this.sessions.has(token))throw problem('Подтвердите подключение на компьютере',401);
   if(req.method==='GET'&&url.pathname==='/api/status'){const {ready,running,paused,checked,total,error}=this.hashes.state;return reply(200,{index:{ready,running,paused,checked,total,error:error?'Не удалось проверить коллекцию. Подробности на компьютере.':null},chunkSize:CHUNK,maxFile:MAX_FILE});}
   const authorized=action=>this.exclusive(()=>{if(!this.server||!this.sessions.has(token))throw problem('Приём выключен',401);return action();});
   if(req.method==='POST'&&url.pathname==='/api/manifest'){const input=await jsonBody(req);return reply(200,await authorized(()=>this.manifest(input)));}
   if(req.method==='PUT'&&/^\/api\/upload\/[a-f0-9]{64}$/.test(url.pathname)){const buffer=await body(req,CHUNK),hash=url.pathname.split('/').at(-1);return reply(200,await authorized(()=>this.writeChunk(hash,Number(url.searchParams.get('offset')),buffer)));}
   if(req.method==='POST'&&url.pathname==='/api/commit'){const input=await jsonBody(req);return reply(200,await authorized(()=>this.commit(input)));}
   throw problem('Маршрут не найден',404);
  }catch(error){const chunkHash=/^\/api\/upload\/([a-f0-9]{64})/.exec(req.url||'')?.[1];if(chunkHash&&this.lastBatch)try{for(const row of Object.values(this.lastBatch.entries))if(row.sha256===chunkHash&&row.status==='pending')Object.assign(row,{status:'error',error:error.message});this.saveBatch(this.lastBatch);}catch{/* The original disk/database error remains the response. */}reply(error.status||500,{error:error.code==='ENOSPC'?'На компьютере недостаточно свободного места':error.status?error.message:'Не удалось обработать файл. Подробности на компьютере.'});if(!error.status){this.watchError=error.message;this.changed();}}
 }
 startWatch(){this.stopWatch();const trigger=()=>{clearTimeout(this.watchTimer);this.watchTimer=setTimeout(()=>this.sweep().catch(error=>{this.watchError=error.message;this.changed();}),1500);this.watchTimer.unref?.();};
  try{this.watcher=fs.watch(this.root,{recursive:true},(_,name)=>{if(name&&!String(name).split(/[\\/]/).includes('.artifact-incoming'))trigger();});this.watcher.on('error',error=>{this.watchError=error.message;this.changed();});}catch(error){this.watchError=error.message;}
  this.watchInterval=setInterval(trigger,30000);this.watchInterval.unref?.();trigger();
 }
 stopWatch(){this.watchGeneration=(this.watchGeneration||0)+1;this.watcher?.close();this.watcher=null;clearTimeout(this.watchTimer);clearInterval(this.watchInterval);}
 async sweep(){if(this.sweeping)return this.sweeping;if(!this.watchEnabled||this.closed)return;this.sweeping=this.runSweep().finally(()=>{this.sweeping=null;});return this.sweeping;}
 async reconcileMissing(root,generation,present){
  return this.exclusive(async()=>{
   const removed=[];
   for(const row of this.library.pathsWithin(root)){
    if(this.closed||!this.watchEnabled||generation!==this.watchGeneration)break;
    if(present.has(row.path)||!await confirmedMissing(row.path,root))continue;
    const current=this.library.get(row.id);
    if(!current||current.path!==row.path)continue;
    this.library.detach(row.id);this.store.hashes([{image_id:row.id,unavailable:true}]);this.seen.delete(row.path);removed.push(row.id);
   }
   if(removed.length){await this.onRemoved?.(removed);this.changed();}
   return removed;
  });
 }
 async runSweep(){const generation=this.watchGeneration,root=this.root;if(!root||generation!==this.watchGeneration)return;
  const batch={id:randomUUID(),at:this.now(),entries:{}};let count=0;const candidates=[],present=new Set();
  for await(const file of walk(root,[],()=>this.closed||!this.watchEnabled||generation!==this.watchGeneration)){
   const relative=path.relative(root,file);if(relative.split(path.sep).includes('.artifact-incoming'))continue;
   present.add(file);
   try{const stat=await fs.promises.stat(file),signature=`${stat.size}:${stat.mtimeMs}`;if(this.seen.get(file)!==signature)candidates.push({file,relative,signature});}catch{/* Retry inaccessible files on the next sweep. */}
  }
  await this.reconcileMissing(root,generation,present);
  for(const file of this.seen.keys())if(!present.has(file))this.seen.delete(file);
  if(this.closed||!this.watchEnabled||generation!==this.watchGeneration)return;
  if(!this.hashes.state.ready){if(!this.hashes.state.paused)await this.prepare();else return;}
  if(candidates.length)await delay(750);
  for(const {file,relative,signature} of candidates){if(this.closed||!this.watchEnabled||generation!==this.watchGeneration)break;
   try{const b=await fs.promises.stat(file);if(signature!==`${b.size}:${b.mtimeMs}`)continue;
    await this.exclusive(async()=>{if(generation!==this.watchGeneration)return;const current=await fs.promises.stat(file),sig=`${current.size}:${current.mtimeMs}`;if(this.seen.get(file)===sig)return;const value=await this.hashes.hash(file),existing=await this.findExisting(value.sha256,value.bytes),key=String(++count);const row={...value,name:path.basename(file),source:relative.split(path.sep)[0]};
     if(existing){batch.entries[key]={...row,status:'exists',imageId:existing};}else{const item=await this.indexFile(file);this.store.hashes([{image_id:item.id,path:item.path,...value}]);batch.entries[key]={...row,status:'added',imageId:item.id};await this.onImported?.(item);}this.seen.set(file,sig);this.saveBatch(batch);
    });
   }catch(error){batch.entries[String(++count)]={name:path.basename(file),status:'error',error:error.message};this.saveBatch(batch);}
  }
 }
 async close(){this.closed=true;this.stopWatch();clearInterval(this.cleanupInterval);clearTimeout(this.changeTimer);this.sessions.clear();this.pending.clear();for(const socket of this.sockets)socket.destroy();this.server?.close();this.server=null;await this.hashes.close();await this.chain;await Promise.allSettled([...this.indexUpdates]);await this.sweeping?.catch(()=>{});}
}
async function createPhoneIntake(options){await migrateIntake(options.library);return new PhoneIntake(options).initialize();}
module.exports={PhoneIntake,createPhoneIntake,safeName,entry,addresses,privateIPv4,MAX_FILE,CHUNK,SOURCES,publicReport};
