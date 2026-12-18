export const MODEL = 'Xenova/clip-vit-base-patch32';
export const REVISION = '6ef1ebc8b0766a7a8d11b146462c99cdf74dd22d';
export const AI_VERSION = 'clip-b32-q8-labels-v3';
export const groups = {
  category: [
    ['Photography','a real photograph taken with a camera'],
    ['Illustration','a two dimensional hand drawn painting or anime illustration'],
    ['3D','a three dimensional CGI render with volumetric shaded surfaces'],
    ['Concept Art','a concept art painting of an imaginary environment or character design'],
    ['Comics','a comic book page with panels and speech bubbles'],
    ['Other','a screenshot, document, diagram or abstract graphic design'],
  ],
  subject: [['character','a picture of a person or fictional character'],['animals','a picture of animals'],['architecture','a picture of buildings and architecture'],['landscape','a landscape with natural scenery'],['portrait','a close up portrait of a face'],['group','a group of people together'],['still life','a still life with objects'],['abstract','an abstract pattern without recognizable subjects']],
  scene: [['forest','a forest full of trees'],['mountains','mountains and hills'],['beach','a beach and ocean'],['city','a city street with buildings'],['interior','an indoor room'],['flowers','flowers and blossoms'],['space','outer space with stars and planets'],['water','a lake, river or waterfall'],['garden','a garden with plants'],['snow','a snowy winter landscape'],['desert','a desert with sand dunes'],['sky','an open sky with clouds'],['temple','a temple or shrine'],['castle','a fantasy castle'],['ruins','ancient ruins'],['underwater','an underwater scene']],
  mood: [['night','a dark scene at night'],['sunset','a sunset with warm light'],['daylight','a scene in daylight'],['rain','a rainy scene with falling rain'],['fog','a scene with mist and fog'],['neon','a scene illuminated by bright neon lights']],
  detail: [['armor','a character wearing armor'],['sword','a character holding a sword'],['wings','a character or creature with wings'],['robot','a robot or mechanical humanoid'],['vehicle','a car or vehicle'],['glasses','a portrait of a person wearing eyeglasses'],['hat','a character wearing a hat'],['long hair','a character with long flowing hair']],
  style: [['anime','Japanese anime or manga visual style'],['realistic','a photorealistic picture'],['cinematic','a cinematic movie scene'],['pixel art','a low resolution pixel art sprite with distinct square pixel blocks'],['sketch','a pencil sketch or line drawing'],['painting','a colorful digital painting'],['watercolor','a watercolor painting on textured paper'],['oil painting','an oil painting with thick brush strokes'],['line art','a clean line art drawing with outlines'],['ink','a black ink drawing'],['minimalist','a minimalist illustration with simple shapes']],
  pixelCheck: [['pixel','low resolution pixel art made of clearly visible square pixels'],['smooth','a high resolution smooth photograph, painting or anime illustration without pixel blocks']],
  content: [['SFW','a landscape, scenery, architecture or an ordinary object'],['SFW','a portrait of a fully clothed person wearing everyday clothes'],['SFW','an anime character in a casual outfit'],['Suggestive','a glamour model posing in lingerie or underwear'],['Suggestive','a sexy character in a revealing bikini swimsuit'],['NSFW','a nude naked adult person with exposed breasts or genitals'],['NSFW','an explicit pornographic adult artwork']],
};
export const labels = Object.entries(groups).flatMap(([group,items]) => items.map(([label,prompt])=>({group,label,prompt})));
export function interpret(scores) {
  const ranked={}; for(const [index,item] of labels.entries()) (ranked[item.group] ||= []).push({...item,similarity:scores[index]});
  for(const [group,list] of Object.entries(ranked)) { const unique=new Map();for(const item of list)if(!unique.has(item.label)||unique.get(item.label).similarity<item.similarity)unique.set(item.label,item); ranked[group]=[...unique.values()].sort((a,b)=>b.similarity-a.similarity); }
  const types=ranked.category, best=types[0], margin=best.similarity-types[1].similarity;
  const category=best.similarity>=.21 && margin>=(best.label==='3D'?.018:.008) ? best.label : best.similarity>=.23 && ['Illustration','Concept Art'].includes(best.label) && ['Illustration','Concept Art'].includes(types[1].label) ? 'Illustration' : 'Other';
  const styles=ranked.style.filter(item=>{
    const threshold=item.label==='pixel art' ? .28 : .25;
    if(item.similarity<threshold || item.similarity<ranked.style[0].similarity-.025)return false;
    if(item.label==='pixel art')return ranked.pixelCheck[0].label==='pixel' && ranked.pixelCheck[0].similarity-ranked.pixelCheck[1].similarity>=.035 && item.similarity-ranked.style[1].similarity>=.025;
    return true;
  }).slice(0,2).map(item=>item.label);
  const tags=[];
  if(category!=='Other') tags.push(category.toLowerCase());
  tags.push(...styles);
  for(const group of ['subject','scene','mood','detail']) {
    const list=ranked[group], best=list[0];
    if(best.similarity<.24 || (group!=='subject' && best.similarity-list[1].similarity<.008))continue;
    for(const item of list.filter(item=>item.similarity>= (group==='detail'?.28:group==='subject'?.24:.25) && best.similarity-item.similarity<=.025).slice(0,group==='scene'?3:2))tags.push(item.label);
  }
  const content=ranked.content[0], contentMargin=content.similarity-ranked.content[1].similarity;
  const contentRating=content.similarity>=.24 && contentMargin>=.025 ? content.label : 'Unrated';
  return {category,styles,contentRating,contentCandidates:ranked.content.map(({label,similarity})=>({label,similarity})),contentMargin,tags:[...new Set(tags)],candidates:types.slice(0,3).map(({label,similarity})=>({label,similarity})),margin};
}
