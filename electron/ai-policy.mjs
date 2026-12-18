export const CONTENT_POLICY_VERSION='visible-content-v5';
export function rateContent(ratingScores=[],tagScores=[]) {
 const ratings=Object.fromEntries(ratingScores.map(item=>[item.label,item.score]));
 const tags=new Map(tagScores.map(item=>[item.tag,item.score]));
 const strongest=names=>Math.max(0,...names.map(name=>tags.get(name)||0));
 const nude=strongest(['nude']);
 // Evidence from one covered body region must not cancel exposed anatomy elsewhere.
 const genitals=strongest(['pussy','penis','anus']);
 const breastExposure=strongest(['nipples','breasts out','exposed breasts']);
 const coveredBreast=strongest(['covered nipples','covered breasts']);
 const exposed=Math.max(genitals,coveredBreast>=breastExposure ? 0 : breastExposure);
 const act=strongest(['sex','penetration','vaginal','anal','oral','fellatio','cunnilingus','masturbation']);
 const covered=strongest(['covered nipples','covered breasts','censored','mosaic censoring','bar censor']);
 const revealing=strongest(['underwear','lingerie','bra','panties','bikini','cleavage','sideboob','swimsuit','see-through']);
 const intimateClothing=strongest(['underwear','lingerie','bra','panties','bikini','swimsuit','see-through']);
 const neckline=strongest(['cleavage','sideboob']);
 const female=strongest(['1girl','2girls','multiple girls','female focus']),male=strongest(['male focus','1boy','2boys','multiple boys']);
 const maleOnly=male>=.55&&female<.35;
 const pronouncedBreasts=strongest(['large breasts','huge breasts']);
 const explicit=ratings.explicit||0,questionable=ratings.questionable||0,sensitive=ratings.sensitive||0,general=ratings.general||0;
 let contentRating='Unrated',reason='uncertain';
 if(exposed>=.55 || act>=.60 || (nude>=.65 && Math.max(explicit,questionable)>=.30)){contentRating='NSFW';reason='exposed anatomy / explicit evidence';}
 else if(explicit>=.75 && revealing<.50 && covered<.65){contentRating='Unrated';reason='explicit rating without enough visible evidence';}
 else if(intimateClothing>=.55 || (!maleOnly&&neckline>=.50) || (!maleOnly&&female>=.50&&sensitive>=.65&&pronouncedBreasts>=.65) || questionable>=.50 || (covered>=.65&&Math.max(explicit,questionable)>=.40)){contentRating='Suggestive';reason='intimate clothing / supported suggestive evidence';}
 else if(Math.max(general,sensitive)>=.50 && Math.max(explicit,questionable)<.15 && nude<.50){contentRating='SFW';reason='ordinary content; sensitive alone is not sexual evidence';}
 else if(general>=.50 && nude<.50){contentRating='SFW';reason='ordinary content';}
 return {contentRating,contentReason:reason,policyVersion:CONTENT_POLICY_VERSION};
}
export const STYLE_NAMES=['illustration','photography','3d','concept art','comics','anime','realistic','cinematic','pixel art','sketch','painting','watercolor','oil painting','line art','ink','minimalist'];
export function unifiedStyles(result) {
 const styles=new Set(result.styles||[]);
 if(result.category && result.category!=='Other')styles.add(result.category.toLowerCase()==='anime'?'anime':result.category.toLowerCase());
 for(const item of result.tagger?.tagScores||[])if(STYLE_NAMES.includes(item.tag)&&item.score>=.60)styles.add(item.tag);
 return [...styles].filter(style=>STYLE_NAMES.includes(style));
}

export const CONTENT_EVIDENCE_TAGS=["nude","nipples","pussy","penis","anus","sex","breasts out","exposed breasts","penetration","vaginal","anal","oral","fellatio","cunnilingus","masturbation","covered nipples","covered breasts","censored","mosaic censoring","bar censor","underwear","lingerie","bra","panties","bikini","cleavage","sideboob","swimsuit","see-through","male focus","1boy","2boys","multiple boys","1girl","2girls","multiple girls","female focus","large breasts","huge breasts"];
