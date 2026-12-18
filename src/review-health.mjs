export function sampleHealth(positive,negative,byId){
 const available=id=>byId.has(id)&&!byId.get(id).private;
 return {positive:positive.filter(available),negative:negative.filter(available),missingPositive:positive.filter(id=>!available(id)),missingNegative:negative.filter(id=>!available(id))};
}
export function hiddenCandidates(matches,minimum,showAmbiguous){
 const below=matches.filter(m=>m.score*100<minimum).length;
 const ambiguous=showAmbiguous?0:matches.filter(m=>m.score*100>=minimum&&m.ambiguous).length;
 return {below,ambiguous,total:below+ambiguous};
}
