import {selectArtworks} from './library.js';
import {styleTemplateSelection} from './style-template.mjs';

export function collectionMembers(items,collection,reviews) {
  if(!collection)return [];
  const rule=collection.rule;
  if(!rule)return items.filter(item=>!item.private&&item.collectionIds?.includes(collection.id));
  let source=items;
  if(rule.styleTemplateId){
    const review=reviews?.get(rule.styleTemplateId);
    if(review?.status!=='ready')return [];
    const matched=styleTemplateSelection(review.profile,review.matches,{minimum:rule.styleTemplateScore,includeExamples:rule.includeStyleExamples});
    source=items.filter(item=>matched.has(item.id));
  }
  const {search,rating,characterFilter,style,contentRating,orientation,resolution,colorFilter,colorShare}=rule;
  return selectArtworks(source,{search,rating,characterFilter,style,contentRating,orientation,resolution,colorFilter,colorShare,
    activeNav:rule.favorite?'Favorites':'Library',sort:'Relevance'});
}

export function collectionCriteria(rule,styleName,lang='ru') {
  if(!rule)return [];
  const en=lang==='en';
  const orientations=en
    ?{Portrait:'Portrait',Landscape:'Landscape',Square:'Square','9:16':'9:16'}
    :{Portrait:'Портрет',Landscape:'Альбом',Square:'Квадрат','9:16':'9:16'};
  return [rule.search,rule.favorite&&(en?'Favorites':'Избранное'),rule.rating&&`${rule.rating}★+`,
    rule.characterFilter==='__unnamed__'?(en?'Unnamed':'Без имени'):rule.characterFilter,rule.style,rule.contentRating,
    orientations[rule.orientation],
    rule.resolution,rule.colorFilter&&`${rule.colorFilter} ≥ ${Math.round((rule.colorShare??.12)*100)}%`,
    rule.styleTemplateId&&(styleName||(en?'Style set':'Набор рисовки'))].filter(Boolean);
}

export function collectionStyleMessage(collection,reviews,lang='ru') {
  const id=collection?.rule?.styleTemplateId;
  if(!id)return '';
  const en=lang==='en';
  const review=reviews?.get(id);
  if(review?.status==='ready')return '';
  if(review?.status==='error')return en?'Failed to evaluate style set':'Не удалось проверить набор рисовки';
  if(review?.status==='missing')return en?'Style set unavailable':'Набор рисовки недоступен';
  return en?'Matching style set…':'Подбираем по набору рисовки…';
}
