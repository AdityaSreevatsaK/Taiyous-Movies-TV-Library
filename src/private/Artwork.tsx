import {useState} from 'react';
import {validPoster} from './enrichment';

const posterUrl=(path:string,thumbnail=false)=>'/api/private/metadata/poster?'+new URLSearchParams({path,...(thumbnail?{size:'thumbnail'}:{})});
const shelfSizes='(max-width:700px) 45vw, (max-width:900px) 30vw, (max-width:1150px) 22vw, (max-width:1450px) 18vw, 16vw';

/** Display only. Catalogue data and search/detail results supply a validated poster path. */
export function Artwork({title,kind,path,identity,thumbnail=false,priority=false}:{title:string;kind:'movie'|'tv';path?:string;identity:string;thumbnail?:boolean;priority?:boolean}){
 const [failed,setFailed]=useState(''),[smallFailed,setSmallFailed]=useState('');
 const poster=validPoster(path)?path:undefined;
 const imageKey=identity+':'+poster;
 const tone=Array.from(identity).reduce((a,c)=>a+c.charCodeAt(0),0)%4;
 const responsive=thumbnail&&smallFailed!==imageKey;
 return <div className={'private-cover tone-'+tone} aria-hidden="true">
  <div className="poster-fallback"><span>{kind==='movie'?'MOTION PICTURE':'TELEVISION SERIES'}</span><strong>{Array.from(title.trim())[0]?.toUpperCase()??'?'}</strong><small>{title}</small></div>
  {poster&&failed!==imageKey&&<img loading={priority?'eager':'lazy'} decoding="async" alt="" src={posterUrl(poster)} srcSet={responsive?posterUrl(poster,true)+' 185w, '+posterUrl(poster)+' 342w':undefined} sizes={responsive?shelfSizes:undefined} onError={e=>{if(responsive&&e.currentTarget.currentSrc.includes('size=thumbnail'))setSmallFailed(imageKey);else setFailed(imageKey);}}/>}
 </div>;
}
