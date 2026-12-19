import {useEffect,useMemo,useRef,useState,type RefObject} from 'react';
import {priorityBatch} from './metadata-priority';
import {cachedMetadataSummaries,metadataSummaries} from './client';
import {CACHE_READ_BATCH,SUMMARY_BATCH,summaryKey,type CatalogueSummary} from './catalogue-metadata';

type Index={scope:object|null;items:Map<string,CatalogueSummary>;failed:Set<string>;forced:Set<string>;persistent:boolean|null};
const empty=()=>({items:new Map<string,CatalogueSummary>(),failed:new Set<string>(),forced:new Set<string>(),persistent:null});
/** Hydrate from D1 first when approved; only missing/expired summaries call TMDB.
 * No browser durable storage and no per-tile lookups. */
export function useCatalogueMetadata(scope:object|null,signature:string,enabled:boolean,priority:RefObject<readonly string[]>){
 const cache=useRef<Index>({scope:null,...empty()});
 const [snapshot,setSnapshot]=useState<Index>(cache.current),[retry,setRetry]=useState(0);
 useEffect(()=>{
  if(cache.current.scope!==scope){cache.current={scope,...empty()};setSnapshot(cache.current);}
  if(!scope||!enabled||!signature)return;
  const controller=new AbortController(),current=cache.current;
  const publish=()=>{if(!controller.signal.aborted&&cache.current===current)setSnapshot({...current,items:new Map(current.items),failed:new Set(current.failed),forced:new Set(current.forced)});};
  const keys=signature.split(',').filter(key=>!current.items.has(key)&&!current.failed.has(key));
  async function load(){
   const warm=new Set(keys.filter(key=>!current.forced.has(key)));
   while(warm.size&&!controller.signal.aborted&&current.persistent!==false){
    const batch=priorityBatch(warm,priority.current??[],CACHE_READ_BATCH);
    for(const key of batch)warm.delete(key);
    try{
     const result=await cachedMetadataSummaries(batch,controller.signal);
     if(controller.signal.aborted)return;
     current.persistent=result.enabled;
     for(const item of result.items)current.items.set(summaryKey(item),item);
     publish();
    }catch{
     if(controller.signal.aborted)return;
     // Older servers and unavailable cache: fall back to the existing bounded path.
     current.persistent=null;publish();break;
    }
   }
   const missing=new Set(keys.filter(key=>!current.items.has(key)));
   let first=true;
   while(missing.size&&!controller.signal.aborted){
    const batch=priorityBatch(missing,priority.current??[],first&&missing.size>SUMMARY_BATCH?6:SUMMARY_BATCH);
    first=false;for(const key of batch)missing.delete(key);
    try{
     const items=await metadataSummaries(batch,controller.signal,batch.some(key=>current.forced.has(key)));
     if(controller.signal.aborted)return;
     for(const item of items)current.items.set(summaryKey(item),item);
    }catch{if(controller.signal.aborted)return;}
    for(const key of batch){current.forced.delete(key);if(!current.items.has(key))current.failed.add(key);}
    publish();
   }
  }
  void load();return()=>controller.abort();
 },[scope,signature,enabled,retry,priority]);
 const current=scope&&snapshot.scope===scope?snapshot:null;
 const keys=signature?signature.split(','):[];
 const index=useMemo(()=>current?new Map([...current.items].map(([key,item])=>[key,item.genres] as const)):undefined,[current]);
 const restart=()=>{setSnapshot({...cache.current,items:new Map(cache.current.items),failed:new Set(cache.current.failed),forced:new Set(cache.current.forced)});setRetry(n=>n+1);};
 return {index,items:current?.items,checking:!!(scope&&enabled&&keys.some(key=>!current?.items.has(key)&&!current?.failed.has(key))),loaded:keys.filter(key=>current?.items.has(key)).length,total:keys.length,persistent:current?.persistent??null,failed:keys.filter(key=>current?.failed.has(key)).length,
  retry:()=>{cache.current.failed.clear();restart();},
  refresh:()=>{if(!scope||cache.current.scope!==scope)return;cache.current.items.clear();cache.current.failed.clear();cache.current.forced=new Set(keys);restart();}
 };
}
