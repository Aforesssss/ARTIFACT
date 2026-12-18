import './phone.css';
const $=id=>document.getElementById(id),sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const isRu=(()=>{try{return (navigator.language||'').toLowerCase().startsWith('ru');}catch{return false;}})();
const t=(ru,en)=>isRu?ru:en;
document.documentElement.lang=isRu?'ru':'en';
document.title=t('ARTIFACT · С телефона','ARTIFACT · Phone Intake');
$('heading').textContent=t('Арты с телефона','Art from phone');
$('subtitle').textContent=t('Новые изображения — прямо в библиотеку на компьютере.','Send new images straight to your desktop library.');
$('connection').textContent=t('Подключаемся…','Connecting…');
$('net-note').textContent=t('Компьютер и телефон должны быть в одной домашней сети. Передача по HTTP без шифрования TLS.','PC and phone must be on the same home Wi-Fi. Local HTTP transfer without TLS encryption.');
$('source-label').textContent=t('Откуда изображения','Image source');
$('source-other').textContent=t('Другое','Other');
$('files-label').textContent=t('Выбрать изображения','Choose images');
$('folder-label').textContent=t('Выбрать папку','Choose folder');
$('send').textContent=t('Отправить','Send');
$('cancel').textContent=t('Пауза','Pause');
$('clear').textContent=t('Очистить список','Clear list');
$('footer-note').textContent=t('Оригиналы на телефоне остаются. Закрытие страницы останавливает передачу; выберите файлы снова, чтобы продолжить.','Originals stay on your phone. Closing this page pauses transfer; re-select files to resume.');

let token=sessionStorage.getItem('artifact-phone-token')||'',rows=[],running=false,cancelled=false,controller=null,worker=null,hashReject=null;
const maxFile=100*1024*1024,chunkSize=4*1024*1024;
const stateText=isRu
 ?{selected:'Готов к отправке',hashing:'Проверяем содержимое',waiting:'Ожидает',uploading:'Передаём',added:'Добавлен',exists:'Уже есть',error:'Ошибка'}
 :{selected:'Ready to send',hashing:'Checking file',waiting:'Queued',uploading:'Uploading',added:'Added',exists:'Already exists',error:'Error'};
function render(){
 $('send').disabled=running||!token||!rows.some(row=>!['added','exists'].includes(row.status));$('cancel').disabled=!running;$('clear').disabled=running;$('files').disabled=running;$('folder').disabled=running;$('source').disabled=running;
 $('selection').textContent=rows.length?t(`Выбрано: ${rows.length} · ${(rows.reduce((n,row)=>n+row.file.size,0)/1048576).toFixed(1)} МБ`,`Selected: ${rows.length} · ${(rows.reduce((n,row)=>n+row.file.size,0)/1048576).toFixed(1)} MB`):t('Можно выбрать несколько файлов. Уже имеющиеся копии будут пропущены.','Select one or more files. Exact duplicates already in your library will be skipped.');
 $('summary').textContent=rows.length?t(`Добавлено: ${rows.filter(r=>r.status==='added').length} · уже есть: ${rows.filter(r=>r.status==='exists').length} · ошибок: ${rows.filter(r=>r.status==='error').length}`,`Added: ${rows.filter(r=>r.status==='added').length} · already exist: ${rows.filter(r=>r.status==='exists').length} · errors: ${rows.filter(r=>r.status==='error').length}`):'';
 const fragment=document.createDocumentFragment();for(const row of rows.slice(0,100)){const li=document.createElement('li'),name=document.createElement('span'),status=document.createElement('small');name.textContent=row.file.name;status.textContent=row.error||stateText[row.status];li.dataset.state=row.status;li.append(name,status);fragment.append(li);}if(rows.length>100){const li=document.createElement('li');li.textContent=t(`И ещё ${rows.length-100} файлов`,`And ${rows.length-100} more files`);fragment.append(li);}$('list').replaceChildren(fragment);
}
async function api(url,options={}){const response=await fetch(url,{...options,cache:'no-store',headers:{...(token?{Authorization:`Bearer ${token}`}:{ }),...options.headers}});let data;try{data=await response.json();}catch{throw Error(t('Компьютер не ответил. Проверьте подключение.','PC did not respond. Check connection.'));}if(!response.ok){if(response.status===401){token='';sessionStorage.removeItem('artifact-phone-token');$('connection').textContent=t('Отсканируйте новый QR-код на компьютере','Scan a new QR code on your PC');render();}throw Object.assign(Error(data.error||t('Не удалось выполнить запрос','Request failed')),{status:response.status});}return data;}
const post=(url,value)=>api(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value),signal:controller?.signal});
function addFiles(files){const source=$('source').value;for(const file of files){if(!/\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name))continue;let error=file.size>maxFile?t('Файл больше 100 МиБ','File larger than 100 MiB'):file.size===0?t('Пустой файл','Empty file'):'';rows.push({file,source,status:error?'error':'selected',error,invalid:!!error});}render();}
$('files').onchange=e=>{addFiles(e.target.files);e.target.value='';};$('folder').onchange=e=>{addFiles(e.target.files);e.target.value='';};
if('webkitdirectory' in $('folder'))$('folder-label').hidden=false;
$('clear').onclick=()=>{rows=[];$('work').textContent='';$('progress').value=0;render();};
$('cancel').onclick=()=>{cancelled=true;controller?.abort();worker?.terminate();worker=null;hashReject?.(new DOMException(t('Передача приостановлена','Transfer paused'),'AbortError'));hashReject=null;$('work').textContent=t('Пауза. Нажмите «Отправить», чтобы продолжить.','Paused. Tap Send to resume.');};
function hashFile(file){if(!worker)worker=new Worker(new URL('./hash-worker.js',import.meta.url),{type:'module'});return new Promise((resolve,reject)=>{hashReject=reject;worker.onmessage=event=>{if(event.data.error){hashReject=null;reject(Error(event.data.error));}else if(event.data.hash){hashReject=null;resolve(event.data.hash);}else $('work').textContent=t(`Проверяем ${file.name}: ${Math.round(event.data.bytes/file.size*100)}%`,`Checking ${file.name}: ${Math.round(event.data.bytes/file.size*100)}%`);};worker.onerror=()=>{hashReject=null;reject(Error(t('Не удалось прочитать изображение','Could not read image')));worker?.terminate();worker=null;};worker.postMessage({file});});}
async function waitForIndex(){while(!cancelled){const data=await api('/api/status',{signal:controller.signal});if(data.index.error)throw Error(data.index.error);if(data.index.ready)return;$('work').textContent=t(`Проверяем существующую коллекцию: ${data.index.checked} / ${data.index.total}${data.index.paused?' · пауза на компьютере':''}`,`Checking existing library: ${data.index.checked} / ${data.index.total}${data.index.paused?' · paused on PC':''}`);await sleep(1000);}throw new DOMException(t('Пауза','Paused'),'AbortError');}
async function uploadGroup(group){
 const listing=await post('/api/manifest',{files:group.map((row,index)=>({key:String(index),name:row.file.name,bytes:row.file.size,source:row.source,sha256:row.hash}))});
 const completedHashes=new Set();
 for(const [index,row] of group.entries()){if(cancelled)break;const info=listing.files[index];if(info.status==='exists'){row.status='exists';row.error='';render();continue;}
  try{if(completedHashes.has(row.hash)){await post('/api/commit',{batchId:listing.batchId,key:String(index),sha256:row.hash});row.status='exists';row.error='';render();continue;}row.status='uploading';row.error='';render();let offset=info.offset;
   while(offset<row.file.size&&!cancelled){$('work').textContent=`${row.file.name}: ${Math.round(offset/row.file.size*100)}%`;const part=row.file.slice(offset,offset+chunkSize),answer=await api(`/api/upload/${row.hash}?offset=${offset}`,{method:'PUT',headers:{'Content-Type':'application/octet-stream'},body:part,signal:controller.signal});offset=answer.offset;$('progress').value=offset/row.file.size;}
   if(cancelled)break;const result=await post('/api/commit',{batchId:listing.batchId,key:String(index),sha256:row.hash});row.status=result.status==='added'?'added':'exists';completedHashes.add(row.hash);render();
  }catch(error){if(cancelled||error.name==='AbortError')throw error;row.status='error';row.error=error.message;render();if(!error.status)throw error;}
 }
}
$('send').onclick=async()=>{if(running)return;running=true;cancelled=false;controller=new AbortController();render();
 try{
  const eligible=rows.filter(row=>!row.invalid&&!['added','exists'].includes(row.status));
  for(const row of eligible){if(cancelled)break;if(!row.hash){try{row.status='hashing';render();row.hash=await hashFile(row.file);}catch(error){if(cancelled)throw error;row.status='error';row.error=error.message;continue;}}row.status='waiting';row.error='';}
  if(!cancelled){await waitForIndex();const ready=eligible.filter(row=>row.hash);for(let index=0;index<ready.length&&!cancelled;index+=500)await uploadGroup(ready.slice(index,index+500));}
  if(!cancelled)$('work').textContent=rows.some(row=>row.status==='error')?t('Часть файлов не отправлена. Нажмите «Отправить», чтобы повторить.','Some files failed. Tap Send to retry.'):t('Готово. Можно выбрать следующую партию.','Done. You can pick the next batch.');
 }catch(error){if(!cancelled)$('work').textContent=`${error.message} ${t('Нажмите «Отправить» для повтора.','Tap Send to retry.')}`;}
 finally{for(const row of rows)if(['hashing','waiting','uploading'].includes(row.status))row.status='selected';running=false;controller=null;render();}
};
async function connect(){
 const params=new URLSearchParams(location.hash.slice(1)),pair=params.get('pair');if(pair){history.replaceState(null,'',location.pathname);token='';sessionStorage.removeItem('artifact-phone-token');sessionStorage.setItem('artifact-phone-pair',pair);}
 const pairing=pair||sessionStorage.getItem('artifact-phone-pair');
 try{
  if(token){await api('/api/status');$('connection').textContent=t('Подключено к компьютеру','Connected to PC');render();return;}
  if(!pairing){$('connection').textContent=t('Откройте ARTIFACT на компьютере и отсканируйте QR-код','Open ARTIFACT on your PC and scan the QR code');return;}
  const request=await post('/api/pair',{secret:pairing,name:t('Android · браузер','Android · browser')});$('connection').textContent=t('Подтвердите подключение в ARTIFACT на компьютере','Approve connection in ARTIFACT on your PC');$('pair-code').textContent=`${t('Код устройства','Device code')}: ${request.code}`;
  for(let attempt=0;attempt<600;attempt++){await sleep(1000);const result=await api(`/api/pair/${request.id}`);if(result.status==='denied')throw Error(t('Подключение отклонено на компьютере','Connection denied on PC'));if(result.status==='approved'){token=result.token;sessionStorage.setItem('artifact-phone-token',token);sessionStorage.removeItem('artifact-phone-pair');$('connection').textContent=t('Подключено к компьютеру','Connected to PC');$('pair-code').textContent='';render();return;}}
  throw Error(t('Время подключения истекло. Обновите QR-код.','Pairing timed out. Refresh the QR code.'));
 }catch(error){$('connection').textContent=error.message;render();}
}
render();connect();
