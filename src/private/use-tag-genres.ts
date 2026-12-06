import {useEffect,useState} from 'react';
import {metadataDetails} from './client';
import {scheduleArtwork} from './Artwork';
type Result={scope:object|null;signature:string;index:Map<string,readonly string[]>;checked:number;failed:number};
// Only scan linked identities on a tag shelf; no persistent provider cache or writes.
// Four workers share the artwork request limiter. Cancel on navigation/account change.
export function useTagGenres(scope:object|null,signature:string,enabled:boolean){
 const [result,setResult]=useState<Result|null>(null),[retry,setRetry]=useState(0);
 const keys=signature?signature.split(','):[];
 useEffect(()=>{
  if(!scope||!enabled||!signature){setResult(null);return;}
  const controller=new AbortController(),signal=controller.signal,ids=signature.split(',');
  const index=new Map<string,readonly string[]>();let cursor=0,checked=0,failed=0;
  const publish=()=>{if(!signal.aborted)setResult({scope,signature,index:new Map(index),checked,failed});};
  publish();
  async function worker(){
   while(!signal.aborted&&cursor<ids.length){
    const key=ids[cursor++]!,colon=key.indexOf(':'),kind=key.slice(0,colon) as 'movie'|'tv',id=key.slice(colon+1);
    try{const value=await scheduleArtwork(()=>metadataDetails(kind,id,signal),signal);if(value.kind!==kind||value.id!==id)throw Error('Unexpected genre identity');if(!signal.aborted)index.set(key,value.genres);}
    catch{if(!signal.aborted)failed++;}
    if(!signal.aborted){checked++;publish();}
   }
  }
  void Promise.all(Array.from({length:Math.min(4,ids.length)},worker));
  return()=>controller.abort();
 },[scope,signature,enabled,retry]);
 const current=enabled&&scope&&result?.scope===scope&&result.signature===signature?result:null;
 return {index:current?.index,checking:!!(enabled&&scope&&keys.length&&(current?.checked??0)<keys.length),failed:current?.failed??0,retry:()=>setRetry(n=>n+1)};
}
