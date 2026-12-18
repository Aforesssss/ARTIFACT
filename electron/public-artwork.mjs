import {characterNames} from './character-names.mjs';
export function publicArtwork(item){
 const {visual,fingerprint:unusedHash,...view}=item;view.hasVisual=!!visual&&visual.mtime===item.mtime;view.hasTexture=view.hasVisual&&visual.texture?.version==='texture-lbp-v1';view.visualVersion=view.hasVisual?visual.version:null;view.characters=characterNames(item);view.characterReady=item.ai?.tagger?.characterVersion==='wd-characters-v1';view.characterSuggestions=item.ai?.tagger?.characterCandidates||[];
 if(!item.ai)return view;
 const {tagger,candidates,contentCandidates,visual:unused,...ai}=item.ai;return {...view,ai};
}
