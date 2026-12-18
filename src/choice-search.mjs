import {characterSearchTerms} from '../electron/character-names.mjs';
export function filterChoices(options,query){const q=query.trim().toLowerCase();if(!q)return options;return options.filter(option=>characterSearchTerms(option.label).some(term=>term.includes(q)));}
