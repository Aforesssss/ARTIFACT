import {useEffect,useMemo,useRef,useState} from 'react';
import {styleReviewKey} from './visual-input-key.mjs';

export function useStyleTemplateReviews(ids,profiles,byId,visualKey) {
  const bridge=window.artifact;
  const requests=useMemo(()=>ids.map(id=>{
    const profile=profiles.find(item=>item.id===id&&item.kind==='style');
    return {id,profile,key:profile?styleReviewKey(profile,byId):''};
  }),[ids,profiles,byId]);
  const requestKey=JSON.stringify(requests.filter(item=>item.key).map(({id,key})=>[id,key]));
  const started=useRef(new Map());
  const [finished,setFinished]=useState(()=>new Map());

  useEffect(()=>{
    if(!bridge)return;
    const wanted=JSON.parse(requestKey);
    if(!wanted.length)return;
    const timer=setTimeout(()=>{
      for(const [id,key] of wanted){
        const previous=started.current.get(id);
        if(previous?.key===key&&previous.visualKey===visualKey)continue;
        const request={key,visualKey};
        started.current.set(id,request);
        const finish=review=>{
          if(started.current.get(id)!==request)return;
          if(review.status==='error')started.current.delete(id);
          setFinished(current=>new Map(current).set(id,{...request,...review}));
        };
        bridge.scanProfile(id,false).then(result=>finish({status:'ready',matches:result.matches||[]}),
          ()=>finish({status:'error'}));
      }
    },250);
    return()=>clearTimeout(timer);
  },[bridge,requestKey,visualKey]);

  return useMemo(()=>new Map(requests.map(({id,profile,key})=>{
    const current=finished.get(id);
    const result=current?.key===key&&current.visualKey===visualKey?current:null;
    return [id,!profile||!bridge?{status:'missing',profile}:result?{...result,profile}:{status:'loading',profile}];
  })),[requests,finished,visualKey,bridge]);
}
