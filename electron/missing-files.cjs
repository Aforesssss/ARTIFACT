const fs=require('node:fs/promises');
const path=require('node:path');
const {withinRoot}=require('./library.cjs');
const same=(a,b)=>process.platform==='win32'?a.toLowerCase()===b.toLowerCase():a===b;

// An offline drive, unreadable folder or cloud placeholder is not evidence of deletion.
async function confirmedMissing(file,root){
 try{await fs.lstat(file);return false;}catch(error){if(error.code!=='ENOENT')return false;}
 if(root){
  if(!withinRoot(file,root))return false;
  try{if(!same(await fs.realpath(root),root)||!(await fs.stat(root)).isDirectory())return false;}catch{return false;}
 }
 let directory=path.dirname(file),name=path.basename(file);
 while(true){
  try{
   const entries=await fs.readdir(directory);
   if(entries.some(entry=>same(entry,name)))return false;
   if(root&&!withinRoot(await fs.realpath(directory),root))return false;
   try{await fs.lstat(file);return false;}catch(error){return error.code==='ENOENT';}
  }catch(error){
   if(!root||error.code!=='ENOENT'||same(directory,root)||!withinRoot(directory,root))return false;
   name=path.basename(directory);directory=path.dirname(directory);
  }
 }
}
module.exports={confirmedMissing};
