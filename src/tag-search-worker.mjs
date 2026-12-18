import {tagMatches} from './library.js';
self.onmessage=event=>{try{const {items,references,matchHair,matchCharacter}=event.data;self.postMessage({matches:tagMatches(items,references,{minScore:0,limit:Infinity,matchHair,matchCharacter})});}catch(error){self.postMessage({error:error.message});}};
