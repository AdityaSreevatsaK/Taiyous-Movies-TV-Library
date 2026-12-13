import {useEffect,useMemo,useRef,useState} from 'react';
import {metadataSummaries} from './client';
import {SUMMARY_BATCH,summaryKey,type CatalogueSummary} from './catalogue-metadata';

type Index={scope:object|null;items:Map<string,CatalogueSummary>;failed:Set<string>};
const empty=()=>({items:new Map<string,CatalogueSummary>(),failed:new Set<string>()});
/** A single transient catalogue index per unlocked library; reuse on route/filter changes.
 * Only the visible page is requested unless a genre shelf needs all linked identities. */
export function useCatalogueMetadata(scope:object|null,signature:string,enabled:boolean){
 const cache=useRef<Index>({scope:null,...empty()});
 const [snapshot,setSnapshot]=useState<Index>(cache.current),[retry,setRetry]=useState(0);
 useEffect(()=>{
  if(cache.current.scope!==scope){cache.current={scope,...empty()};setSnapshot(cache.current);}
  if(!scope||!enabled||!signature)return;
  const controller=new AbortController(),current=cache.current;
  const publish=()=>{if(!controller.signal.aborted&&cache.current===current)setSnapshot({scope,items:new Map(current.items),failed:new Set(current.failed)});};
  const keys=signature.split(',').filter(key=>!current.items.has(key)&&!current.failed.has(key));
  async function load(){
   for(let i=0;i<keys.length&&!controller.signal.aborted;i+=SUMMARY_BATCH){
    const batch=keys.slice(i,i+SUMMARY_BATCH);
    try{
     const items=await metadataSummaries(batch,controller.signal);
     if(controller.signal.aborted)return;
     for(const item of items)current.items.set(summaryKey(item),item);
    }catch{if(controller.signal.aborted)return;}
    for(const key of batch)if(!current.items.has(key))current.failed.add(key);
    publish();
   }
  }
  void load();return()=>controller.abort();
 },[scope,signature,enabled,retry]);
 const current=scope&&snapshot.scope===scope?snapshot:null;
 const keys=signature?signature.split(','):[];
 const index=useMemo(()=>current?new Map([...current.items].map(([key,item])=>[key,item.genres] as const)):undefined,[current]);
 return {index,items:current?.items,checking:!!(scope&&enabled&&keys.some(key=>!current?.items.has(key)&&!current?.failed.has(key))),failed:keys.filter(key=>current?.failed.has(key)).length,retry:()=>{cache.current.failed.clear();setSnapshot({...cache.current,failed:new Set()});setRetry(n=>n+1);}};
}
