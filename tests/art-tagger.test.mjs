import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseTags,decodeTags} from '../electron/art-tagger.mjs';
test('WD CSV supports quoted commas and does not reorder model indexes',()=>{
 const dictionary=parseTags('id,name,category\n0,general,9\n1,"tag, with comma",0\n2,long_hair,0\n');
 assert.deepEqual(dictionary.map(item=>item.name),['general','tag, with comma','long hair']);
});
test('ratings group sensitive separately from adult nudity and abstain when close',()=>{
 const dictionary=['general','sensitive','questionable','explicit'].map(name=>({name,category:9}));
 assert.equal(decodeTags(dictionary,[.8,.1,.05,.05]).contentRating,'SFW');
 assert.equal(decodeTags(dictionary,[.1,.8,.05,.05]).contentRating,'SFW');
 assert.equal(decodeTags(dictionary,[.1,.1,.4,.8]).contentRating,'Unrated');
 assert.equal(decodeTags([...dictionary,{name:'nipples',category:0}],[.1,.1,.4,.8,.95]).contentRating,'NSFW');
 assert.equal(decodeTags(dictionary,[.4,.4,.1,.1]).contentRating,'Unrated');
});

import {rateContent} from '../electron/ai-policy.mjs';
test('character classes are separate, conservative, and do not change general tags',()=>{
 const dict=[{name:'general',category:9},{name:'purple hair',category:0},{name:'kafka (honkai: star rail)',category:4},{name:'other',category:4}];
 const result=decodeTags(dict,[.95,.9,.88,.4]);
 assert.deepEqual(result.characters,['kafka (honkai: star rail)']);
 assert.deepEqual(result.tags,['purple hair']);assert.equal(result.characterCandidates.length,2);
 assert.deepEqual(decodeTags(dict,[.95,.9,.6,.4]).characters,[]);
});
test('lingerie without nudity stays suggestive even with questionable rating',()=>{
 assert.equal(rateContent([{label:'questionable',score:.9}],[{tag:'bra',score:.95},{tag:'breasts',score:.9}]).contentRating,'Suggestive');
 assert.equal(rateContent([{label:'explicit',score:.9}],[{tag:'nipples',score:.9},{tag:'covered nipples',score:.96}]).contentRating,'Suggestive');
});

test('exposure elsewhere is not cancelled by covered breasts',()=>{
 assert.equal(rateContent([{label:'questionable',score:.7}],[{tag:'covered nipples',score:.95},{tag:'pussy',score:.7},{tag:'bra',score:.9}]).contentRating,'NSFW');
 assert.equal(rateContent([{label:'questionable',score:.7}],[{tag:'nipples',score:.6},{tag:'bra',score:.9}]).contentRating,'NSFW');
});
