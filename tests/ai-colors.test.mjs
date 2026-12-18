import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { selectArtworks, artworkTags } from '../src/library.js';
import { labels, interpret } from '../electron/ai-labels.mjs';
const require=createRequire(import.meta.url);
const {pixelColor,paletteFromPixels}=require('../electron/colors.cjs');
test('skin is orange instead of falsely red',()=>assert.equal(pixelColor(205,150,125),'orange'));
test('small red accent does not match the default visible-area filter',()=>{
  const pixels=[];for(let index=0;index<100;index++)pixels.push(...(index<5?[230,20,20,255]:[30,90,220,255]));
  const palette=paletteFromPixels(pixels); assert.equal(palette.find(item=>item.color==='red').share,.05);
  const art={name:'test',file:'t.png',format:'PNG',category:'Other',tags:[],width:500,height:500,palette};
  assert.equal(selectArtworks([art],{colorFilter:'red'}).length,0); assert.equal(selectArtworks([art],{colorFilter:'blue'}).length,1);
});
test('manual and AI tags are searchable; rejected suggestions stay hidden',()=>{
  const art={name:'test',file:'t.png',format:'PNG',category:'Anime',tags:['manual'],autoTags:['anime','flowers'],rejectedTags:['flowers'],width:500,height:500};
  assert.deepEqual(artworkTags(art),['manual','anime']);assert.equal(selectArtworks([art],{category:'Illustration',search:'anime'}).length,1);assert.equal(selectArtworks([art],{search:'flowers'}).length,0);
});
test('ambiguous category abstains instead of claiming recognition',()=>{const result=interpret(labels.map(()=>.15));assert.equal(result.category,'Other');assert.equal(result.tags.length,0);});

test('type and style are independent and combine with AND',()=>{
 const art={name:'test',file:'t.png',format:'PNG',category:'3D',tags:['anime'],styles:['anime'],width:500,height:500,contentRating:'Suggestive'};
 assert.equal(selectArtworks([art],{category:'3D',style:'Anime'}).length,1);
 assert.equal(selectArtworks([art],{category:'Photography',style:'Anime'}).length,0);
 assert.equal(selectArtworks([art],{contentRating:'SFW'}).length,0);
 assert.equal(selectArtworks([art],{contentRating:'Suggestive'}).length,1);
 assert.equal(selectArtworks([{...art,styles:[]}],{style:'Anime'}).length,0);
});
test('weak blue neutrals are not counted as visible blue',()=>{
 assert.equal(pixelColor(110,120,140),'gray');assert.equal(pixelColor(20,30,65),'gray');assert.equal(pixelColor(30,90,220),'blue');
});
test('50 percent color filter excludes smaller blue areas',()=>{
 const art={name:'test',file:'t.png',format:'PNG',category:'Other',tags:[],width:500,height:500,palette:[{color:'blue',share:.49}]};
 assert.equal(selectArtworks([art],{colorFilter:'blue',colorShare:.50}).length,0);
});
test('pixel style requires positive pixel evidence against smooth image',()=>{
 const scores=labels.map(item=>item.group==='style'&&item.label==='pixel art'?.35:item.group==='pixelCheck'&&item.label==='smooth'?.40:.15);
 assert.equal(interpret(scores).styles.includes('pixel art'),false);
});
