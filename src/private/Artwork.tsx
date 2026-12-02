import {useEffect,useRef,useState} from 'react';
import {metadataDetails} from './client';
import {validPoster} from './enrichment';

const limit=4;
let active=0;
const queue:(()=>void)[]=[];
function advance(){while(active<limit&&queue.length)queue.shift()!();}
// Only viewport-adjacent tiles request metadata. Abort pending or in-flight work on navigation.
export function scheduleArtwork<T>(task:()=>Promise<T>,signal:AbortSignal):Promise<T>{
  return new Promise<T>((resolve,reject)=>{
    const abort=()=>{const i=queue.indexOf(start);if(i>=0){queue.splice(i,1);reject(new DOMException('Cancelled','AbortError'));}};
    function start(){
      signal.removeEventListener('abort',abort);
      if(signal.aborted){reject(new DOMException('Cancelled','AbortError'));return;}
      active++;
      Promise.resolve().then(task).then(resolve,reject).finally(()=>{active--;advance();});
    }
    if(signal.aborted){reject(new DOMException('Cancelled','AbortError'));return;}
    queue.push(start);signal.addEventListener('abort',abort,{once:true});advance();
  });
}
export function Artwork({title,kind,providerId,path,identity}:{title:string;kind:'movie'|'tv';providerId?:string;path?:string;identity:string}){
  const ref=useRef<HTMLDivElement>(null);
  const [result,setResult]=useState<{key:string;path?:string;done:boolean}>({key:'',done:false});
  const [failed,setFailed]=useState('');
  const key=kind+':'+(providerId??'');
  useEffect(()=>{
    if(!providerId)return;
    const controller=new AbortController();
    let started=false;
    let observer:IntersectionObserver|undefined;
    function load(){
      if(started)return;started=true;observer?.disconnect();
      void scheduleArtwork(()=>metadataDetails(kind,providerId!,controller.signal),controller.signal).then(value=>{
        if(controller.signal.aborted)return;
        if(value.kind!==kind||value.id!==providerId)throw new Error('Unexpected artwork identity');
        setResult({key,path:value.poster,done:true});
      }).catch(()=>{if(!controller.signal.aborted)setResult({key,done:true});});
    }
    if(typeof IntersectionObserver==='undefined'||!ref.current)load();
    else{observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))load();},{rootMargin:'240px'});observer.observe(ref.current);}
    return()=>{observer?.disconnect();controller.abort();};
  },[kind,providerId,key]);
  const poster=validPoster(path)?path:result.key===key&&validPoster(result.path)?result.path:undefined;
  const imageKey=key+':'+poster;
  const loading=!!providerId&&(result.key!==key||!result.done);
  const tone=Array.from(identity).reduce((a,c)=>a+c.charCodeAt(0),0)%4;
  return <div ref={ref} className={'private-cover tone-'+tone} aria-hidden="true">
    <div className="poster-fallback"><span>{kind==='movie'?'MOTION PICTURE':'TELEVISION SERIES'}</span><strong>{Array.from(title.trim())[0]?.toUpperCase()??'?'}</strong><small>{loading?'Loading artwork…':title}</small></div>
    {poster&&failed!==imageKey&&<img loading="lazy" decoding="async" alt="" src={'/api/private/metadata/poster?'+new URLSearchParams({path:poster})} onError={()=>setFailed(imageKey)}/>}
  </div>;
}
