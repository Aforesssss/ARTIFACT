import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {Library}=require('../electron/library.cjs');
const {migrateIntake}=require('../electron/phone-store.cjs');
test('empty first profile and reopened database contain no art, folders or account',async()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'art-public-qa-'));let lib;
 try{for(let i=0;i<2;i++){lib=new Library(dir);await migrateIntake(lib);assert.deepEqual(lib.list(),[]);assert.deepEqual(lib.roots(),[]);assert.deepEqual(lib.collections(),[]);assert.equal(lib.setting('phoneInbox'),null);assert.equal(lib.setting('autoAI'),null);lib.close();lib=null;}assert.ok(existsSync(path.join(dir,'library.sqlite')));}
 finally {lib?.close();rmSync(dir,{recursive:true,force:true});}
});
