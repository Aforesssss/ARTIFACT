import {runWarmSearch} from './warm-search-service.mjs';
import {createRequestCache} from './background-work.mjs';const request=createRequestCache();
export function characterCandidateReview(library,value){const ids=Array.isArray(value)?[...new Set(value)]:[value];if(!ids.length||ids.length>200||ids.some(id=>typeof id!=='string'||!id||id.length>300))throw Error('Выберите изображения-образцы');return request(library,JSON.stringify([library.revision,ids]),()=>runWarmSearch(library,'character-candidates',{ids,allExamples:Array.isArray(value)}));}
