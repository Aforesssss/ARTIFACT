const { app, BrowserWindow, ipcMain, dialog, nativeImage, protocol, net, shell, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { Library, walk, fileFormat } = require('./library.cjs');
const { COLOR_VERSION, imagePalette } = require('./colors.cjs');
const { AIService } = require('./ai-service.cjs');
const { ClipTextService } = require('./clip-text-service.cjs');
const {decodeIndexedImage}=require('./image-decoder.cjs');
const {fingerprint,duplicateGroups,visualCopyGroups,trashIndexed}=require('./file-actions.cjs');
// Public builds never borrow a sibling installation's library or read a path override.
const roaming = process.platform === 'win32' && path.isAbsolute(process.env.APPDATA || '') ? process.env.APPDATA : app.getPath('appData');
const dataDir = path.join(roaming, 'ARTIFACT-Public');
fs.mkdirSync(dataDir,{recursive:true});
app.setPath('userData',dataDir);
app.setPath('sessionData',path.join(dataDir,'Browser'));
if (!app.requestSingleInstanceLock()) app.exit(0);
protocol.registerSchemesAsPrivileged([{ scheme: 'artifact', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
let phoneIntake;
let clipAI;
let win, library, ai, scanning = false, cancelled = false, aiRunning=false, aiCancelled=false, aiInstalling=false;
let fileBusy=false, duplicateCancelled=false;
const searchSamples=new Map();
const {AnalysisQueue}=require('./analysis-queue.cjs');
let activeAnalysis=null,queueTimer=null,quitting=false,shutdownComplete=false,exitCode=0,characterNamesForPublic,publicArtworkForPublic;
const pendingIds=()=>library.setting('pendingAnalysisIds')||[];
const rememberPending=ids=>library.setting('pendingAnalysisIds',[...new Set([...pendingIds(),...ids])]);
const completePending=item=>{const current=library.get(item.id);if(current?.mtime===item.mtime&&current?.bytes===item.bytes)library.setting('pendingAnalysisIds',pendingIds().filter(id=>id!==item.id));};
const needsImportAnalysis=item=>item&&!item.private&&(!item.ai||item.ai.mtime!==item.mtime||item.ai.bytes!==item.bytes);
function schedulePending(){
 if(quitting||queueTimer||!pendingIds().length||library.setting('aiPaused')||(!library.setting('autoAI')&&!library.setting('pendingImportRequested'))||!ai.installed)return;
 queueTimer=setTimeout(()=>{queueTimer=null;if(quitting)return;if(aiRunning||scanning||aiInstalling||fileBusy){schedulePending();return;}const ids=pendingIds().filter(id=>needsImportAnalysis(library.get(id)));library.setting('pendingAnalysisIds',ids);if(ids.length)analyzeLibrary(undefined,false,false,ids).catch(error=>notify('ai:progress',{running:false,error:error.message}));},250);
}
function enqueueImports(report){
 if((!library.setting('autoAI')&&!aiRunning)||!report.changedIds.length)return;
 rememberPending(report.changedIds);if(aiRunning)library.setting('pendingImportRequested',true);
 if(activeAnalysis&&!library.setting('aiPaused')){activeAnalysis.queue.append(report.changedIds.map(id=>library.get(id)).filter(needsImportAnalysis));activeAnalysis.report.total=activeAnalysis.queue.items.length;activeAnalysis.send();}
 else schedulePending();
}

const notify = (channel,value) => { if(win && !win.isDestroyed()) win.webContents.send(channel,value); };
const notifyRemoved=ids=>{if(!ids.length)return;const removed=new Set(ids),pending=pendingIds();if(pending.some(id=>removed.has(id)))library.setting('pendingAnalysisIds',pending.filter(id=>!removed.has(id)));notify('library:updated',{removedIds:ids});};
function publicItem(item){return publicArtworkForPublic(item);}
async function analyzeLibrary(onlyId, force=false, visualOnly=false, importIds=null,charactersOnly=false) {
  if(fileBusy)throw new Error('Wait for the file operation to finish');
  if(aiRunning) throw new Error('Local analysis is already running');
  if(aiInstalling) throw new Error('Wait for model installation to finish');
  if(scanning) throw new Error('Wait for folder scanning to finish');
  aiRunning=true; aiCancelled=false;
  const {AI_VERSION}=await import('./ai-labels.mjs');
  const {VISUAL_VERSION}=await import('./visual-search.mjs');
  const items=library.list().filter(item=> (!onlyId || item.id===onlyId) && (!importIds || importIds.includes(item.id)) && (charactersOnly ? item.ai&&item.ai.tagger?.characterVersion!=='wd-characters-v1' : visualOnly ? (!item.visual || item.visual.mtime!==item.mtime || item.visual.version!==VISUAL_VERSION||item.visual.texture?.version!=='texture-lbp-v1') : (force || !item.ai || item.ai.mtime!==item.mtime || item.ai.bytes!==undefined && item.ai.bytes!==item.bytes || (!importIds && (item.ai.version!==AI_VERSION || item.ai.tagger?.version!=='wd-vit-v3-tags-v2')))));
  const queue=new AnalysisQueue(items);
  const started=Date.now();
  const updates=[],completedIds=[];
  const flush=()=>{const items=updates.splice(0).map(item=>library.get(item.id)).filter(Boolean);if(items.length)notify('library:updated',{items:items.map(publicItem)});};
  const report={processed:0,total:items.length,errors:[],running:true,cached:0,visualOnly,charactersOnly};
  const send=()=>{const seconds=(Date.now()-started)/1000;notify('ai:progress',{...report,elapsedSeconds:seconds,remainingSeconds:report.processed?seconds/report.processed*(report.total-report.processed):null,errors:report.errors.slice(-20),installed:ai.installed});}; send();
  if(!visualOnly&&!charactersOnly&&!onlyId)activeAnalysis={queue,report,send};
  try {
    for(const item of queue.items) {
      if(aiCancelled) break;
      if(!library.get(item.id)){report.processed++;send();continue;}
      try {
        const thumbnail=path.join(library.directory,'thumbnails',item.thumbnailFile||`${item.id}.jpg`);
        const file=fs.existsSync(thumbnail)?thumbnail:item.path;
        const textureOnly=visualOnly&&item.visual?.version===VISUAL_VERSION&&item.visual.mtime===item.mtime;
        const result=await (charactersOnly?ai.characters(file):textureOnly?ai.texture(file):visualOnly?ai.visual(file):ai.analyze(file,force));
        if(result.tagger?.cacheHit)report.cached++;
        if(aiCancelled) break;
        const current=library.get(item.id); if(!current || current.mtime!==item.mtime||current.bytes!==item.bytes){report.processed++;send();continue;}
        const {visual,...analysis}=result;
        const changes=charactersOnly?{ai:{...current.ai,tagger:{...current.ai.tagger,characters:result.characters,characterCandidates:result.characterCandidates,characterVersion:result.characterVersion}}}:visualOnly?{}:{ai:{...analysis,mtime:item.mtime,bytes:item.bytes},autoTags:result.tags.filter(tag=>!(current.rejectedTags||[]).includes(tag)),category:current.manualCategory?current.category:result.category,styles:current.manualStyles?current.styles:result.styles,contentRating:current.manualContent?current.contentRating:result.contentRating};
        library.put({...current,...changes,...(charactersOnly?{}:{visualStamp:randomUUID(),visual:textureOnly?{...current.visual,texture:result.texture}:{...visual,mtime:item.mtime}})});
        updates.push(library.get(item.id));completedIds.push(item.id);if(!visualOnly&&!charactersOnly)completePending(item);
      } catch(error) { if(!aiCancelled) report.errors.push({path:item.path,message:error.message}); if(!ai.installed) break; }
      report.processed++; send(); if(report.processed%10===0 || report.processed===1) flush();
    }
    return {...report,cancelled:aiCancelled,running:false};
  } finally {flush();try{if(!aiCancelled&&!visualOnly&&!charactersOnly&&completedIds.length){const {applyProfile,profileMayAutoAssign}=await import('./example-profiles.mjs');for(const profile of library.profiles().filter(profile=>profile.auto&&profileMayAutoAssign(profile)))try{const result=applyProfile(library,profile,completedIds);if(result.assigned)notify('library:updated',{message:`Набор ${profile.name}: добавлено имён ${result.assigned}`});}catch(error){library.putProfile({...profile,auto:false,error:error.message});notify('library:updated',{message:`Набор ${profile.name}: ${error.message}`});}}}catch(error){report.errors.push({message:error.message});}finally{activeAnalysis=null;aiRunning=false; report.running=false; report.cancelled=aiCancelled;report.pending=pendingIds().length;send();if(!aiCancelled&&report.errors.length===0)schedulePending();} }
}
async function upgradePalettes() {
  notify('scan:palette',{running:true});
  let updated=0;
  for(const item of library.paletteQueue(COLOR_VERSION)) {
    const file=path.join(library.directory,'thumbnails',item.thumbnailFile||`${item.id}.jpg`);
    try {
      const image=nativeImage.createFromPath(file);if(image.isEmpty())continue;
      const palette=imagePalette(image), current=library.get(item.id);
      if(current && current.mtime===item.mtime) {library.put({...current,palette,color:palette[0]?.color||'gray',colorVersion:COLOR_VERSION});updated++;if(updated%25===0)notify('library:updated',{message:`Updating colors: ${updated} images`});}
    } catch { /* Leave the previous metadata intact if a cached thumbnail is missing. */ }
    await new Promise(resolve=>setImmediate(resolve));
  }
  notify('scan:palette',{running:false});
  if(updated)notify('library:updated',{message:`Обновлены палитры изображений · ${updated}`});
}
const log = () => {};
function logError(error){
  const message=error?.stack||String(error);
  console.error(message);
  try{log(message);}catch(loggingError){console.error(loggingError);}
}
function fatal(error){
  logError(error);
  if(exitCode)return;
  exitCode=1;
  if(!quitting){
    dialog.showErrorBox('ARTIFACT could not continue',String(error?.message||error));
  }
  app.quit();
}
process.on('uncaughtException',fatal);
process.on('unhandledRejection',logError);

async function indexSingleFile(file) {
 const stat=await fs.promises.stat(file),id=library.id(file),previous=library.get(id)||library.detached(id);
 const format=await fileFormat(file),{width,height,thumbnail:thumbnailBytes}=await decodeIndexedImage(file);
 const after=await fs.promises.stat(file);if(stat.size!==after.size||stat.mtimeMs!==after.mtimeMs)throw Error('Файл ещё копируется. Повторите импорт.');
 const thumbnailFile=`${id}-${Math.trunc(stat.mtimeMs)}-${stat.size}.jpg`,thumbnail=path.join(library.directory,'thumbnails',thumbnailFile);
 await fs.promises.mkdir(path.dirname(thumbnail),{recursive:true});if(!fs.existsSync(thumbnail))await fs.promises.writeFile(thumbnail,thumbnailBytes);
 const palette=imagePalette(nativeImage.createFromBuffer(thumbnailBytes)),latest=library.get(id)||previous;
 const unchanged=latest?.mtime===stat.mtimeMs&&latest?.bytes===stat.size;
 const item={...latest,...(!unchanged?{ai:null,visual:null,fingerprint:null,autoTags:[],styles:latest?.manualStyles?latest.styles:[],contentRating:latest?.manualContent?latest.contentRating:'Unrated'}:{}),id,path:file,file:path.basename(file),name:latest?.name||path.parse(file).name,
 src:`artifact://thumb/${id}?v=${stat.mtimeMs}`,original:`artifact://original/${id}`,width,height,tileRatio:width/height,bytes:stat.size,size:`${(stat.size/1048576).toFixed(2)} MB`,format,mtime:stat.mtimeMs,thumbnailFile,addedAt:latest?.addedAt||Date.now(),color:palette[0]?.color||'gray',palette,colorVersion:COLOR_VERSION,tags:latest?.tags||[],category:latest?.category||'Other',favorite:latest?.favorite||false,private:latest?.private||false,rating:latest?.rating||0};
 library.put(item);phoneIntake?.rememberIndexed(item);return {item,changed:!unchanged};
}
async function scan(roots, cancelAfter = Infinity) {
  if(fileBusy)throw new Error('Wait for the file operation to finish');
  if (scanning || aiInstalling) throw new Error('Wait for the current folder scan or model installation to finish');
  scanning = true; cancelled = false;
  const report = { processed: 0, added: 0, skipped: 0, errors: [], cancelled: false, changedIds:[] };
  const updates=[];
  const flush=()=>{const items=updates.splice(0).map(item=>library.get(item.id)).filter(Boolean);if(items.length)notify('library:updated',{items:items.map(publicItem)});};
  const send = () => notify('scan:progress', { ...report, errors: report.errors.slice(-20), running: scanning });
  try {
    for (const root of roots) {
      if (cancelled) break;
      library.addRoot(root);
      for await (const file of walk(root, report.errors, () => cancelled)) {
        try {
          const stat = await fs.promises.stat(file), id = library.id(file), indexed=library.get(id), previous = indexed || library.detached(id);
          const cached=path.join(library.directory,'thumbnails',previous?.thumbnailFile||`${id}.jpg`);
          const thumbnailFile=`${id}-${Math.trunc(stat.mtimeMs)}-${stat.size}.jpg`;
          const thumbnail=path.join(library.directory,'thumbnails',thumbnailFile);
          if (previous?.mtime === stat.mtimeMs && previous?.bytes === stat.size && fs.existsSync(cached) && previous.colorVersion===COLOR_VERSION) { if(indexed)report.skipped++;else {library.put(previous);report.added++;updates.push(previous);} }
          else {
            const indexedResult=await indexSingleFile(file);
            report.added++;
            if(indexedResult.changed || !previous?.ai)report.changedIds.push(id);
            updates.push(library.get(id));
          }
        } catch (error) { report.errors.push({ path: file, message: error.message }); }
        report.processed++; if (report.processed >= cancelAfter) cancelled = true; send();if(report.processed%25===0 || report.processed===1)flush();
        await new Promise(resolve => setImmediate(resolve));
      }
    }
    report.cancelled = cancelled;
    return report;
  } finally {flush(); scanning = false; send(); }
}

app.whenReady().then(async () => {
  characterNamesForPublic=(await import('./character-names.mjs')).characterNames;
  publicArtworkForPublic=(await import('./public-artwork.mjs')).publicArtwork;
  library = new Library(app.getPath('userData'));
  const {createPhoneIntake}=require('./phone-intake.cjs');
  phoneIntake=await createPhoneIntake({library,defaultInbox:path.join(app.getPath('pictures'),'ARTIFACT Inbox'),clientDirectory:path.join(__dirname,'../dist/client'),
   indexFile:async file=>{if(fileBusy||scanning||aiInstalling)throw Object.assign(Error('Сейчас выполняется другая операция с файлами. Повторите передачу.'),{status:503});return (await indexSingleFile(file)).item;},
   onImported:item=>{notify('library:updated',{items:[publicItem(item)]});enqueueImports({changedIds:[item.id]});},
   onRemoved:notifyRemoved,
   onChange:value=>notify('phone:progress',value)});

  clipAI=new ClipTextService(path.join(dataDir,'Models'));
  ai=new AIService(path.join(dataDir,'Models'),value=>notify('ai:progress',{...value,installing:true}),path.join(library.directory,'ai-cache'));
  // Reinterpret stored evidence without decoding or running neural inference again.
  const {rateContent,unifiedStyles,CONTENT_POLICY_VERSION}=await import('./ai-policy.mjs');
  const {AI_VERSION}=await import('./ai-labels.mjs');
  const policyUpdates=library.itemsNeedingContentPolicy(CONTENT_POLICY_VERSION);
  if(policyUpdates.length){library.db.exec('BEGIN IMMEDIATE');try{for(const item of policyUpdates){
    const policy=rateContent(item.ai.tagger.ratingScores,item.ai.tagger.tagScores);
    const result={...item.ai,...policy,styles:unifiedStyles(item.ai),version:AI_VERSION};
    library.put({...item,ai:result,styles:item.manualStyles?item.styles:result.styles,contentRating:item.manualContent?item.contentRating:result.contentRating});
  }library.db.exec('COMMIT');}catch(error){library.db.exec('ROLLBACK');throw error;}}
  protocol.handle('artifact', async request => {
    const url = new URL(request.url), id = url.pathname.slice(1);
    if(url.hostname==='taste'){const sample=library.tasteSample(id);if(!sample)return new Response('Missing sample',{status:404});try{return await net.fetch(pathToFileURL(path.join(library.directory,'taste-samples',sample.thumbnailFile)).href);}catch{return new Response('Sample unavailable',{status:404});}}
    const item=['thumb','original'].includes(url.hostname)?library.media(id):null;
    if (!item) return new Response('Not indexed', { status: 404 });
    const file = url.hostname === 'thumb' ? path.join(library.directory, 'thumbnails', item.thumbnailFile||`${id}.jpg`) : item.path;
    try { return await net.fetch(pathToFileURL(file).href); } catch { return new Response('File unavailable', { status: 404 }); }
  });
  const area=screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({ width: Math.min(1440,area.width), height: Math.min(920,area.height), show: true, minWidth: 850, minHeight: 550, frame: false, backgroundColor: '#080f13', title: 'ARTIFACT', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: true } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.session.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_, callback) => callback({ cancel: true }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  ipcMain.handle('phone:state',()=>phoneIntake.state());
  ipcMain.handle('phone:configure',async(_,choose,watching)=>{let directory=phoneIntake.root||phoneIntake.defaultInbox;if(choose){const result=await dialog.showOpenDialog(win,{title:'Постоянная папка приёма артов',defaultPath:directory,properties:['openDirectory','createDirectory']});if(result.canceled)return phoneIntake.state();directory=result.filePaths[0];}return phoneIntake.configure(directory,watching);});
  ipcMain.handle('phone:start',(_,address)=>phoneIntake.start(address));
  ipcMain.handle('phone:stop',()=>phoneIntake.stop());
  ipcMain.handle('phone:renew',()=>phoneIntake.renewPair());
  ipcMain.handle('phone:approve',(_,id,allowed)=>phoneIntake.approve(id,allowed===true));
  ipcMain.handle('phone:prepare',(_,paused)=>{phoneIntake.hashes.pause(paused===true);if(!paused&&!phoneIntake.hashes.state.running)phoneIntake.prepare().catch(error=>notify('phone:progress',phoneIntake.state()));return phoneIntake.state();});
  ipcMain.handle('library:list', async(_,sinceRevision) => {const {libraryView}=await import('./library-view-service.mjs');const view=await libraryView(library,sinceRevision);return {...view, collections:library.collections(),roots: library.roots(), directory: library.directory, hasLibrary:library.setting('hasLibrary')===true || library.roots().length>0, aiInstalled:ai.installed, autoAI:library.setting('autoAI')===true, aiPaused:library.setting('aiPaused')===true,pendingAnalysis:pendingIds().length, columnCount:library.setting('columnCount')||6, sidebarCollapsed:library.setting('sidebarCollapsed')===true, panelVisible:library.setting('panelVisible')!==false };});
  ipcMain.handle('taste:save-cleanup',async(_,input)=>{const {saveCleanup}=await import('./cleanup-search.mjs');const profile=saveCleanup(library,input);notify('library:updated',{});return profile;});
  ipcMain.handle('taste:cleanup-similar',async(_,ids,options)=>{const {rankCleanup}=await import('./cleanup-service.mjs');return rankCleanup(library,ids,{minimum:Math.max(0,Math.min(100,Number(options?.minimum)||0)),protectFavorites:options?.protectFavorites!==false});});
  ipcMain.handle('taste:remove',(_,id)=>{if(!library.tasteProfile(id))throw Error('Набор не найден');library.removeTasteProfile(id);notify('library:updated',{});return {removed:true};});
  ipcMain.handle('taste:clean',async(_,id)=>{const profile=library.tasteProfile(id);if(!profile)throw Error('Набор не найден');const available=new Set([...library.list(),...library.tasteSamples()].filter(i=>!i.private).map(i=>i.id));const cleaned={...profile,positiveIds:profile.positiveIds.filter(id=>available.has(id)),negativeIds:profile.negativeIds.filter(id=>available.has(id)),at:Date.now(),...(profile.kind==='similarity'?{}:{needsRetrain:true})};library.putTasteProfile(cleaned);notify('library:updated',{});const {publicTaste}=await import('./taste-profiles.mjs');return publicTaste(cleaned);});
  ipcMain.handle('taste:save',async(_,input)=>{if(scanning||aiRunning||fileBusy)throw Error('Дождитесь окончания анализа / импорта');if(!input||!Array.isArray(input.positiveIds)||!Array.isArray(input.negativeIds))throw Error('Неверные образцы');const {saveTaste,publicTaste}=await import('./taste-profiles.mjs');const profile=saveTaste(library,input);notify('library:updated',{});return publicTaste(profile);});
  ipcMain.handle('taste:rank',async(_,id,options)=>{const {tasteReview}=await import('./warm-search-service.mjs');return tasteReview(library,id,options);});
  ipcMain.handle('taste:files',async()=>{
    if(scanning||aiRunning||aiInstalling||fileBusy)throw Error('Дождитесь окончания анализа / импорта');
    if(!ai.installed)throw Error('Установите локальные модели в AI');
    const answer=await dialog.showOpenDialog(win,{title:'Добавить примеры для отбора · оригиналы остаются на месте',properties:['openFile','multiSelections'],filters:[{name:'Images',extensions:['png','jpg','jpeg','webp','gif','bmp']}]});if(answer.canceled)return [];
    if(scanning||aiRunning||fileBusy)throw Error('Дождитесь окончания анализа / импорта');
    if(answer.filePaths.length>100)throw Error('За один раз можно добавить до 100 примеров');
    const folder=path.join(library.directory,'taste-samples');fs.mkdirSync(folder,{recursive:true});aiRunning=true;aiCancelled=false;const samples=[];
    try{for(const file of answer.filePaths){if(aiCancelled)break;const {width,height,thumbnail}=await decodeIndexedImage(file);const id='taste-'+require('node:crypto').createHash('sha256').update(thumbnail).digest('hex'),cached=library.tasteSample(id);if(cached){samples.push(cached);continue;}const thumbnailFile=`${id}.jpg`,destination=path.join(folder,thumbnailFile);await fs.promises.writeFile(destination,thumbnail);const result=await ai.visual(destination);const sample={id,name:path.basename(file),width,height,bytes:thumbnail.length,mtime:0,src:`artifact://taste/${id}`,original:`artifact://taste/${id}`,thumbnailFile,visual:{...result.visual,mtime:0}};library.putTasteSample(sample);samples.push(sample);notify('ai:progress',{running:true,tasteSamples:true,processed:samples.length,total:answer.filePaths.length});}return samples.map(({visual,...view})=>view);}finally{aiRunning=false;notify('ai:progress',{running:false,tasteSamples:true,processed:samples.length,total:answer.filePaths.length});notify('library:updated',{});}
  });
  ipcMain.handle('collection:create',(_,name,rule)=>library.createCollection(name,rule));
  ipcMain.handle('collection:rename',(_,id,name,rule)=>library.renameCollection(id,name,rule));
  ipcMain.handle('collection:delete',(_,id)=>library.deleteCollection(id));
  ipcMain.handle('library:panel',(_,visible)=>library.setting('panelVisible',visible===true));
  ipcMain.handle('library:density',(_,count)=>{if(!Number.isInteger(count)||count<5||count>12)throw Error('Columns must be between 5 and 12');return library.setting('columnCount',count);});
  ipcMain.handle('library:sidebar',(_,collapsed)=>library.setting('sidebarCollapsed',collapsed===true));
  ipcMain.handle('library:character-candidates',async(_,id)=>(await import('./character-candidate-service.mjs')).characterCandidateReview(library,id));
  ipcMain.handle('library:unnamed-groups',async(_,options)=>{
    const {unnamedGroups}=await import('./unnamed-service.mjs');
    return unnamedGroups(library,{summaryOnly:options?.summaryOnly===true});
  });
  ipcMain.handle('library:unnamed-character',async(_,name)=>(await import('./unnamed-service.mjs')).unnamedCharacter(library,name));
  ipcMain.handle('library:unnamed-packs',async(_,options)=>(await import('./unnamed-service.mjs')).unnamedPacks(library,options));
  ipcMain.handle('library:unnamed-pack-more',async(_,ids)=>(await import('./unnamed-service.mjs')).unnamedPackMore(library,ids));
  ipcMain.handle('library:reject-unnamed',async(_,ids,name)=>{
    const {rejectUnnamed}=await import('./unnamed-rejections.mjs');const result=rejectUnnamed(library,ids,name);notify('library:updated',{items:ids.map(id=>publicItem(library.get(id)))});return result;
  });
  ipcMain.handle('library:assign-character',async(_,ids,name,options)=>{
    const {characterKey,characterNames}=await import('./character-names.mjs');const key=characterKey(name);
    const unique=[...new Set(Array.isArray(ids)?ids.filter(id=>typeof id==='string'):[])];
    if(!key||key.length>100||!unique.length||unique.length>1000)throw Error('Выберите имя и от 1 до 1000 изображений');
    const items=unique.map(id=>library.get(id));if(items.some(item=>!item||item.private))throw Error('Выбор изменился, откройте его снова');
    if(options?.unnamedOnly&&items.some(item=>characterNames(item).length))throw Error('Некоторые изображения уже получили имя. Обновите подборку.');
    library.db.exec('BEGIN IMMEDIATE');try{for(const item of items){library.edit(item.id,{characters:[...characterNames(item),key]});if(options?.unnamedOnly)library.put({...library.get(item.id),rejectedCharacters:(item.rejectedCharacters||[]).filter(n=>characterKey(n)!==key)});}if(options?.unnamedOnly)for(const profile of library.profiles().filter(p=>p.kind==='character'&&characterKey(p.name)===key&&p.negativeIds.some(id=>unique.includes(id))))library.putProfile({...profile,negativeIds:profile.negativeIds.filter(id=>!unique.includes(id)),needsRetrain:true,auto:false});library.db.exec('COMMIT');}catch(error){library.db.exec('ROLLBACK');throw error;}
    notify('library:updated',{items:unique.map(id=>publicItem(library.get(id)))});return {updated:unique.length};
  });
  async function trainAndPersistProfile(input,persistProfile,rank=false){
    if(scanning||aiRunning||fileBusy)throw Error('Сначала завершите анализ / импорт');
    fileBusy=true;
    const target=library, revision=library.revision;
    try{
      const {runWarmSearch}=await import('./warm-search-service.mjs');
      const prepared=await runWarmSearch(target,'profile-train',{profile:input,rank});
      if(target!==library||revision!==target.revision||scanning||aiRunning)throw Error('Библиотека изменилась. Повторите обучение набора.');
      return {...prepared,profile:persistProfile(target,input,prepared)};
    }finally{fileBusy=false;}
  }
  ipcMain.handle('profile:save',async(_,input)=>{
    if(scanning||aiRunning||fileBusy)throw Error('Сначала завершите анализ / импорт');
    const {persistProfile,publicProfile}=await import('./example-profiles.mjs');
    if(!input||!Array.isArray(input.positiveIds)||!Array.isArray(input.negativeIds||[])||(input.negativeIds||[]).length>2000)throw Error('Неверные образцы');
    const {profile}=await trainAndPersistProfile(input,persistProfile);notify('library:updated',{});return publicProfile(profile);
  });
  ipcMain.handle('profile:merge-preview',async(_,input)=>{const {prepareMerge}=await import('./profile-merge.mjs');return (await prepareMerge(library,input)).preview;});
  ipcMain.handle('profile:merge',async(_,input)=>{
    if(scanning||aiRunning||aiInstalling||fileBusy)throw Error('Сначала завершите анализ / импорт');
    fileBusy=true;try{const {combineProfiles}=await import('./profile-merge.mjs');const result=await combineProfiles(library,input,()=>!scanning&&!aiRunning&&!aiInstalling);notify('library:updated',{});return result;}finally{fileBusy=false;}
  });
  ipcMain.handle('profile:merge-undo',async(_,id)=>{
    if(scanning||aiRunning||aiInstalling||fileBusy)throw Error('Сначала завершите анализ / импорт');
    fileBusy=true;try{const {undoMerge}=await import('./profile-merge.mjs');const result=undoMerge(library,id);notify('library:updated',{});return result;}finally{fileBusy=false;}
  });
  ipcMain.handle('profile:scan',async(_,id,apply,options)=>{
    if(apply===true&&(scanning||aiRunning||fileBusy))throw Error('Сначала завершите анализ / импорт');
    const {reviewProfile,applyProfile,publicProfile,assignedProfile,profileHealth}=await import('./example-profiles.mjs');
    const profile=library.profile(id);if(!profile)throw Error('Набор не найден');
    const revision=library.revision,{profileReview}=await import('./profile-review-service.mjs');
    const result=await profileReview(library,id,options||{},apply===true);
    if(apply!==true)return result;
    if(scanning||aiRunning||fileBusy||library.revision!==revision)throw Error('Библиотека изменилась во время подбора. Повторите поиск.');
    if(result.profile.requiresRefresh){const {ranks,...view}=result;return view;}
    if(profile.kind==='character'){
      const report=applyProfile(library,profile,null,result.ranks);notify('library:updated',{});
      const {completedProfileReview}=await import('./profile-review-service.mjs');return completedProfileReview(result,report,publicProfile(library.profile(id)));
    }
    const {ranks,...view}=result;return view;

  });
  ipcMain.handle('profile:reject',async(_,id,ids)=>{if(scanning||aiRunning||fileBusy)throw Error('Сначала завершите анализ / импорт');if(!Array.isArray(ids))throw Error('Неверный выбор');const {rejectProfile}=await import('./example-profiles.mjs');const result=rejectProfile(library,id,ids);notify('library:updated',{});return result;});
  ipcMain.handle('profile:add',async(_,id,ids)=>{
    if(scanning||aiRunning||fileBusy)throw Error('Сначала завершите анализ / импорт');
    const {persistProfile,publicProfile}=await import('./example-profiles.mjs');
    const previous=library.profile(id);if(!previous||previous.kind!=='style')throw Error('Набор рисовки не найден');
    if(!Array.isArray(ids)||ids.length>40)throw Error('Неверный выбор');
    const positiveIds=[...new Set([...previous.positiveIds,...ids])];
    const {profile,matches}=await trainAndPersistProfile({...previous,positiveIds,negativeIds:previous.negativeIds.filter(key=>!positiveIds.includes(key))},persistProfile,true);
    notify('library:updated',{});return {profile:publicProfile(profile),matches};
  });
  ipcMain.handle('profile:undo',async(_,id)=>{if(scanning||aiRunning||fileBusy)throw Error('Сначала завершите анализ / импорт');const {undoProfile}=await import('./example-profiles.mjs');const result=undoProfile(library,id);notify('library:updated',{});return result;});
  ipcMain.handle('profile:remove',async(_,id)=>{if(scanning||aiRunning||fileBusy)throw Error('Сначала завершите анализ / импорт');const {undoProfile}=await import('./example-profiles.mjs');undoProfile(library,id);library.removeProfile(id);notify('library:updated',{});});
  ipcMain.handle('library:remove-root',async(_,root)=>{
    if(fileBusy)throw Error('Wait for the file operation to finish');
    if(scanning||aiRunning||aiInstalling)throw new Error('Wait for scanning or AI operation to finish');
    if(!library.roots().includes(root))throw new Error('Folder is no longer indexed');
    const answer=await dialog.showMessageBox(win,{type:'question',buttons:['Cancel','Remove from library'],defaultId:0,cancelId:0,title:'Remove indexed folder',message:root,detail:'Images will disappear from the library unless another indexed folder includes them. Original files stay on disk. Manual metadata is retained for reimport.'});
    if(answer.response!==1)return null;
    if(scanning||aiRunning||aiInstalling)throw new Error('Wait for the current operation');
    return library.removeRoot(root);
  });
  const analyzeImports=enqueueImports;
  ipcMain.handle('library:import', async () => { const result = await dialog.showOpenDialog(win, { title: 'Index image folder — originals stay in place', properties: ['openDirectory'] }); if(result.canceled) return null; const report=await scan(result.filePaths);analyzeImports(report);return report; });
  ipcMain.handle('ai:install',async()=>{ if(aiRunning||scanning||aiInstalling||fileBusy) throw new Error('Wait for the current operation');aiInstalling=true;try{await ai.install();return {installed:ai.installed};}finally{aiInstalling=false;} });
  ipcMain.handle('ai:analyze',(_,id,force)=>{const resume=!id&&!force&&library.setting('aiPaused')&&pendingIds().length?pendingIds():null;library.setting('aiPaused',false);return analyzeLibrary(id,force,false,resume);});
  ipcMain.handle('ai:visual-index',()=>analyzeLibrary(undefined,false,true));
  ipcMain.handle('ai:characters',()=>analyzeLibrary(undefined,false,false,null,true));
  ipcMain.handle('library:visual-similar',async(_,ids)=>{const {visualReview}=await import('./visual-review-service.mjs');return visualReview(library,ids,[...searchSamples.values()]);});
  ipcMain.handle('library:search-sample',async()=>{
    if(scanning||aiRunning||aiInstalling||fileBusy)throw Error('Сначала остановите или завершите текущий анализ');
    if(!ai.installed)throw Error('Установите локальные модели в AI Insights');
    const answer=await dialog.showOpenDialog(win,{title:'Выбрать образец для поиска · файл не импортируется',properties:['openFile'],filters:[{name:'Images',extensions:['png','jpg','jpeg','webp','gif','bmp']}]});if(answer.canceled)return null;
    if(scanning||aiRunning||aiInstalling||fileBusy)throw Error('Wait for the current operation');
    aiRunning=true;const id='sample-'+require('node:crypto').randomUUID(),temporary=path.join(app.getPath('temp'),`${id}.jpg`);
    notify('ai:progress',{running:true,processed:0,total:1,searchSample:true});
    try{const file=answer.filePaths[0],{width,height,thumbnail}=await decodeIndexedImage(file);await fs.promises.writeFile(temporary,thumbnail);
      const result=await ai.analyze(temporary),{visual,...analysis}=result;
      const item={id,name:path.basename(file),file:path.basename(file),width,height,tileRatio:width/height,src:`data:image/jpeg;base64,${thumbnail.toString('base64')}`,tags:[],autoTags:result.tags,styles:result.styles,mtime:0,visual:{...visual,mtime:0},ai:analysis,private:false};
      if(searchSamples.size>=8)searchSamples.delete(searchSamples.keys().next().value);searchSamples.set(id,item);return publicItem(item);
    }finally{aiRunning=false;notify('ai:progress',{running:false,processed:1,total:1,searchSample:true});await fs.promises.unlink(temporary).catch(()=>{});}
  });
  ipcMain.handle('library:clip-search',async(_,query)=>{
    const {runWarmSearch}=await import('./warm-search-service.mjs');
    const vector=await clipAI.encodeText(query);
    return runWarmSearch(library,'clip-text',{vector});
  });
  ipcMain.handle('ai:cancel',()=>{library.setting('aiPaused',true);if(activeAnalysis)rememberPending(activeAnalysis.queue.items.filter(needsImportAnalysis).map(item=>item.id));aiCancelled=true;ai.stop();});
  ipcMain.handle('ai:auto',(_,enabled)=>{library.setting('autoAI',enabled===true);if(enabled){library.setting('aiPaused',false);schedulePending();}return enabled===true;});
  ipcMain.handle('library:reindex', async () => { const report=await scan(library.roots());analyzeImports(report);return report; });
  ipcMain.handle('library:duplicates',async()=>{
    if(scanning||aiRunning||aiInstalling||fileBusy)throw Error('Сначала остановите или завершите анализ / импорт');
    fileBusy=true;duplicateCancelled=false;const report={processed:0,total:0,errors:[],running:true};
    try{const items=library.list().filter(item=>!item.private);report.total=items.length;
      for(const item of items){if(duplicateCancelled)break;try{const value=await fingerprint(item),current=library.get(item.id);if(current&&current.mtime===value.mtime&&current.bytes===value.bytes)library.put({...current,fingerprint:value});else throw Error('File changed; reindex it first');}catch(error){const current=library.get(item.id);if(current)library.put({...current,fingerprint:null});report.errors.push({path:item.path,message:error.message});}report.processed++;if(report.processed%10===0||report.processed===1)notify('duplicates:progress',{...report,errors:report.errors.slice(-20)});}
      return {...report,running:false,cancelled:duplicateCancelled,visualCopies:visualCopyGroups(library.list()),groups:duplicateGroups(library.list().filter(item=>!item.private))};
    }finally{fileBusy=false;notify('duplicates:progress',{...report,running:false,cancelled:duplicateCancelled,errors:report.errors.slice(-20)});}
  });
  ipcMain.handle('library:cancel-duplicates',()=>{duplicateCancelled=true;});
  ipcMain.handle('library:trash',async(_,ids,transfer)=>{
    if(scanning||aiRunning||aiInstalling||fileBusy)throw Error('Сначала остановите или завершите анализ / импорт');
    const unique=[...new Set(Array.isArray(ids)?ids.filter(id=>typeof id==='string'):[])];
    if(!unique.length || unique.length>1000)throw Error('Выберите от 1 до 1000 изображений');
    const snapshots=unique.map(id=>library.get(id));if(snapshots.some(item=>!item))throw Error('Выбор изменился; проверьте список снова');
    const survivor=transfer&&library.get(transfer.survivorId);
    if(transfer&&(!survivor||!['exact','visual'].includes(transfer.mode)))throw Error('Выберите оригинал в группе копий.');
    const validateGroup=async()=>{
      const {libraryView}=await import('./library-view-service.mjs');
      const view=await libraryView(library);
      const groups=transfer.mode==='visual'?view.visualCopies:view.duplicateGroups;
      if(!groups.some(group=>group.includes(survivor.id)&&unique.every(id=>id!==survivor.id&&group.includes(id))))throw Error('Выбранные изображения больше не входят в одну группу копий.');
    };
    fileBusy=true;
    try{if(transfer)await validateGroup();const answer=await dialog.showMessageBox(win,{type:'warning',title:'Перенести оригиналы в корзину?',message:`Выбрано файлов: ${snapshots.length}`,detail:(survivor?`Разметка будет перенесена на ${survivor.name||path.basename(survivor.path)}.\n\n`:'')+'Оригиналы будут убраны из исходных папок и из ARTIFACT. Восстановление — через корзину Windows, затем переиндексацию папки. Если перенос в корзину не удастся, файл останется в библиотеке.\n\n'+snapshots.slice(0,12).map(item=>item.path).join('\n')+(snapshots.length>12?'\n…Полный список показан в окне ARTIFACT.':''),buttons:['Отмена','В корзину'],defaultId:0,cancelId:0});if(answer.response!==1)return null;
      const transferred=transfer?await require('./duplicate-transfer.cjs').transferDuplicateMetadata(library,survivor,snapshots,{validateGroup}):null;
      const report=await trashIndexed(library,snapshots,file=>shell.trashItem(file));notifyRemoved([...report.removed,...report.missing]);return {...report,...transferred};
    }finally{fileBusy=false;}
  });
  ipcMain.handle('library:cancel', () => { cancelled = true; });
  ipcMain.handle('library:edit', (_, id, changes) => publicItem(library.edit(id, changes)));
  ipcMain.handle('library:reveal', (_, id) => { const item = library.get(id); if (item) shell.showItemInFolder(item.path); });
  ipcMain.handle('window:action', (_, action) => { if (action === 'minimize') win.minimize(); if (action === 'maximize') win.isMaximized() ? win.unmaximize() : win.maximize(); if (action === 'close') win.close(); });
  await win.loadFile(path.join(__dirname, '../dist/client/index.html'));
  setImmediate(()=>{schedulePending();upgradePalettes().catch(err=>notify('library:updated',{message:err.message}));});
}).catch(fatal);
app.on('window-all-closed',()=>app.quit());
app.on('before-quit',event=>{
  if(shutdownComplete)return;
  event.preventDefault();
  if(quitting)return;
  quitting=true;
  clearTimeout(queueTimer);
  try{
    if(library&&activeAnalysis){
      rememberPending(activeAnalysis.queue.items.filter(needsImportAnalysis).map(item=>item.id));
      library.setting('pendingImportRequested',true);
    }
  }catch(error){logError(error);exitCode=1;}
  cancelled=true;
  aiCancelled=true;
  Promise.resolve().then(async()=>{
    try{clipAI?.stop();ai?.stop();}catch(error){logError(error);exitCode=1;}
    await phoneIntake?.close();
  }).catch(error=>{logError(error);exitCode=1;}).finally(()=>{
    try{library?.close();}catch(error){logError(error);exitCode=1;}
    shutdownComplete=true;
    if(exitCode)app.exit(exitCode);
    else app.quit();
  });
});
