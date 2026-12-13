import {useState} from 'react';
import {validPoster} from './enrichment';

/** Display only. Catalogue data and search/detail results supply a validated poster path. */
export function Artwork({title,kind,path,identity}:{title:string;kind:'movie'|'tv';path?:string;identity:string}){
 const [failed,setFailed]=useState('');
 const poster=validPoster(path)?path:undefined;
 const imageKey=identity+':'+poster;
 const tone=Array.from(identity).reduce((a,c)=>a+c.charCodeAt(0),0)%4;
 return <div className={'private-cover tone-'+tone} aria-hidden="true">
  <div className="poster-fallback"><span>{kind==='movie'?'MOTION PICTURE':'TELEVISION SERIES'}</span><strong>{Array.from(title.trim())[0]?.toUpperCase()??'?'}</strong><small>{title}</small></div>
  {poster&&failed!==imageKey&&<img loading="lazy" decoding="async" alt="" src={'/api/private/metadata/poster?'+new URLSearchParams({path:poster})} onError={()=>setFailed(imageKey)}/>}
 </div>;
}
