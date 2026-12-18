import {test} from 'node:test';import assert from 'node:assert/strict';import {findVisualMatches,VISUAL_VERSION} from '../electron/visual-search.mjs';
import {describeGray,textureSimilarity,TEXTURE_VERSION} from '../electron/style-features.mjs';
test('texture descriptors distinguish line structure from flat tones',()=>{
 const flat=new Uint8Array(64*64).fill(128),lines=Uint8Array.from(flat,(_,i)=>i%4<2?0:255);
 const wrap=data=>({version:TEXTURE_VERSION,scales:[...describeGray(data,64,64),...describeGray(data,64,64)]});
 assert.equal(textureSimilarity(wrap(flat),wrap(flat)),1);
 assert.ok(textureSimilarity(wrap(flat),wrap(lines))<.5);
 assert.equal(textureSimilarity(wrap(flat),null),null);
});
test('style matches require prepared texture and rerank identical semantic vectors',()=>{
 const texture=scales=>({version:TEXTURE_VERSION,scales:Array.from({length:6},()=>scales)});
 const art=(id,t)=>({id,mtime:1,visual:{version:VISUAL_VERSION,mtime:1,gray:[100,20,0],color:[100,20,0],texture:t}});
 const result=findVisualMatches([art('ref',texture([1,0])),art('unrelated',texture([0,1])),art('close',texture([1,0])),art('old',null)],['ref']);
 assert.ok(result.find(x=>x.id==='close').score>result.find(x=>x.id==='unrelated').score);
 assert.equal(result.find(x=>x.id==='old').prepared,false);
});
test('visual similarity uses appearance vectors, excludes private and stale evidence',()=>{
 const art=(id,color,gray,extra={})=>({id,mtime:1,visual:{version:VISUAL_VERSION,mtime:1,color,gray},...extra});
 const items=[art('anchor',[100,20,0],[100,20,0]),art('close',[100,22,0],[100,22,0]),art('far',[0,0,100],[0,0,100]),art('private',[100,20,0],[100,20,0],{private:true}),art('stale',[100,20,0],[100,20,0],{mtime:2})];
 const result=findVisualMatches(items,['anchor']);assert.equal(result[0].id,'close');assert.equal(result.length,2);
});
