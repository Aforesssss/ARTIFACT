// Build only from a clean checkout after npm ci. npm run package:win-portable runs Vite itself.
import fs from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {packager} from '@electron/packager';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
if(process.platform!=='win32'||process.arch!=='x64')throw Error('Use Windows x64.');
const pkg=JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8'));
const lock=JSON.parse(await fs.readFile(path.join(root,'package-lock.json'),'utf8'));
const ver=pkg.version, name='ARTIFACT-v'+ver+'-win-x64-portable';
const dest=path.resolve(process.env.ARTIFACT_OUTPUT_DIR||path.join(root,'out'));
if(dest===root)throw Error('Choose a separate output directory.');
for(const f of [name,name+'.zip','SHA256SUMS.txt'])if(existsSync(path.join(dest,f)))throw Error('Output already exists: '+f);
execFileSync(process.execPath,[path.join(root,'node_modules/vite/bin/vite.js'),'build'],{cwd:root,stdio:'inherit'});
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'artifact-pack-'));
try{
 const appdir=path.join(temp,'app'); await fs.mkdir(appdir);
 for(const d of ['dist','electron'])await fs.cp(path.join(root,d),path.join(appdir,d),{recursive:true,filter:f=>!f.endsWith('.map')});
 await fs.copyFile(path.join(root,'LICENSE'),path.join(appdir,'LICENSE'));
 // Vite copies public/ to dist/client/. Rewrite only the staged notice; the
 // source notice keeps its working links to the repository's public/ tree.
 const noticeLinks=['licenses/ui-dependencies.txt','licenses/phone-dependencies.txt','assets/NOTICE.txt'];
 let notice=await fs.readFile(path.join(root,'THIRD_PARTY_NOTICES.md'),'utf8');
 for(const rel of noticeLinks){
  const sourceLink='(public/'+rel+')', stagedLink='dist/client/'+rel;
  if(!notice.includes(sourceLink)||!(await fs.stat(path.join(appdir,stagedLink))).isFile())throw Error('Missing notice link or file: '+rel);
  const original=await fs.readFile(path.join(root,'public',rel));
  if(!original.equals(await fs.readFile(path.join(appdir,stagedLink))))throw Error('Packaged notice target differs from source: '+rel);
  notice=notice.replaceAll(sourceLink,'('+stagedLink+')');
 }
 if(/\]\(public\//.test(notice))throw Error('Unresolved public/ notice link');
 await fs.writeFile(path.join(appdir,'THIRD_PARTY_NOTICES.md'),notice,{flag:'wx'});
 await fs.writeFile(path.join(appdir,'package.json'),JSON.stringify({name:'artifact',productName:'ARTIFACT',version:ver,type:'module',main:'electron/main.cjs',license:'MIT'}));
 // npm lockfile determines runtime closure. Exclude entire nested node_modules here;
 // nested packages are independently admitted by their own non-dev lock entries.
 for(const [rel,meta] of Object.entries(lock.packages)){
  if(!rel.startsWith('node_modules/')||meta.dev||meta.link)continue;
  const from=path.join(root,rel);if(!existsSync(from)){if(meta.optional)continue;throw Error('Missing runtime package: '+rel);}
  const to=path.join(appdir,rel);
  await fs.mkdir(path.dirname(to),{recursive:true});
  await fs.cp(from,to,{recursive:true,filter:async(f)=>{
   const sub=path.relative(from,f).split(path.sep).join('/');if(!sub)return true;
   if(/(^|\/)(node_modules|tests?|__tests__|fixtures?|examples?|docs?|coverage|benchmarks?|\.git(?:hub)?)(\/|$)/i.test(sub))return false;
   if(/(?:\.map|\.d\.ts|\.tsbuildinfo|\.pdb|\.(?:tgz|zip|log|onnx|safetensors))$/i.test(sub)||/(^|\/)\.(?:env(?:\.|$)|npmrc$)/i.test(sub))return false;
   // Node conditional exports resolve the bundled dist entry, never training sources or declarations.
   if(rel.endsWith('node_modules/@huggingface/transformers') && /^(src|types)(\/|$)/.test(sub))return false;
   if(rel.endsWith('node_modules/onnxruntime-node')&&/^bin\/napi-v3\/(?!win32(?:\/|$))|^bin\/napi-v3\/win32\/(?!x64(?:\/|$))/.test(sub))return false;
   if((await fs.lstat(f)).isSymbolicLink())throw Error('Unexpected package symlink: '+rel);
   return true;
  }});
 }
 const electronVersion=lock.packages['node_modules/electron'].version;
 const zipDir=process.env.ARTIFACT_ELECTRON_ZIP_DIR;
 if(zipDir){const b='electron-v'+electronVersion+'-win32-x64.zip';const sums=JSON.parse(await fs.readFile(path.join(root,'node_modules/electron/checksums.json'),'utf8'));const sum=createHash('sha256').update(await fs.readFile(path.join(zipDir,b))).digest('hex');if(!sums[b]||sums[b]!==sum)throw Error('Electron runtime checksum mismatch');}
 const [folder]=await packager({dir:appdir,out:path.join(temp,'built'),name:'ARTIFACT',platform:'win32',arch:'x64',electronVersion,...(zipDir?{electronZipDir:zipDir}:{}),asar:false,prune:false,icon:path.join(root,'public/assets/artifact.ico'),appVersion:ver,buildVersion:ver,appCopyright:'Copyright 2026 ARTIFACT contributors',win32metadata:{CompanyName:'ARTIFACT contributors',FileDescription:'ARTIFACT image library',ProductName:'ARTIFACT',InternalName:'ARTIFACT',OriginalFilename:'ARTIFACT.exe','requested-execution-level':'asInvoker'}});
 await fs.mkdir(dest,{recursive:true});
 await fs.cp(folder,path.join(dest,name),{recursive:true,force:false,errorOnExist:true});
 execFileSync('tar.exe',['-a','-cf',name+'.zip',name],{cwd:dest,stdio:'inherit'});
 const {createReadStream}=await import('node:fs');const hash=createHash('sha256');for await(const chunk of createReadStream(path.join(dest,name+'.zip')))hash.update(chunk);
 await fs.writeFile(path.join(dest,'SHA256SUMS.txt'),hash.digest('hex')+'  '+name+'.zip\n',{flag:'wx'});
 console.log('Portable folder, archive and checksums ready: '+dest);
}finally{if(path.dirname(temp)===path.resolve(os.tmpdir())&&path.basename(temp).startsWith('artifact-pack-'))await fs.rm(temp,{recursive:true,force:true});}
