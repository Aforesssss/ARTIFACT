export function styleTemplateSelection(profile,matches,{minimum=75,includeExamples=true}={}){
 return new Set([...matches.filter(match=>match.score>=minimum/100&&!profile?.negativeIds?.includes(match.id)).map(match=>match.id),...(includeExamples?profile?.positiveIds||[]:[])]);
}
