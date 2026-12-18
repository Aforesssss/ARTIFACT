export function filterTokens(values,{profiles=[],contentOptions=[],lang='ru'}={}){
 const en=lang==='en';
 const labels=en
  ?{style:'Style',orientation:'Orientation',resolution:'Resolution',colorFilter:'Color',contentType:'Format'}
  :{style:'Стиль',orientation:'Ориентация',resolution:'Разрешение',colorFilter:'Цвет',contentType:'Формат'};
 const result=[];for(const [key,label] of Object.entries(labels))if(values[key]&&values[key]!=='All')result.push({key,label:`${label}: ${values[key]}`,reset:key==='colorFilter'?'':'All'});
 if(values.characterFilter)result.unshift({key:'characterFilter',label:values.characterFilter==='__unnamed__'?(en?'Character: unnamed':'Персонаж: без имени'):`${en?'Character':'Персонаж'}: ${values.characterFilter}`,reset:''});
 if(values.contentRating&&values.contentRating!=='All')result.push({key:'contentRating',label:`${en?'Content':'Контент'}: ${contentOptions.find(o=>o[0]===values.contentRating)?.[1]||values.contentRating}`,reset:'All'});
 if(values.rating)result.push({key:'rating',label:en?`Rating: ${values.rating}+`:`Оценка: от ${values.rating}`,reset:0});
 if(values.styleTemplateId)result.push({key:'styleTemplateId',label:`${en?'Art style set':'Набор рисовки'}: ${profiles.find(p=>p.id===values.styleTemplateId)?.name||(en?'selected':'выбран')}`,reset:''});
 return result;
}
