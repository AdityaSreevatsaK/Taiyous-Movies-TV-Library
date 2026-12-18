import {getDetails,parseDetails,type Details} from './enrichment';

export const SUMMARY_BATCH=24;
export const CACHE_READ_BATCH=80;
export const SUMMARY_TTL=15*60*1000;
export const validSummaryKey=(key:string)=>/^(movie|tv):[1-9]\d{0,14}$/.test(key);
export type CatalogueSummary=Pick<Details,'kind'|'id'|'genres'|'poster'|'originalLanguage'|'year'|'runtime'|'episodeCount'>;
export const summaryKey=(value:CatalogueSummary)=>value.kind+':'+value.id;
export function summaryKeys(value:string|null,max=SUMMARY_BATCH):string[]{
 const keys=value?.split(',')??[];
 if(!keys.length||keys.length>max||new Set(keys).size!==keys.length||keys.some(key=>!validSummaryKey(key)))throw Error('Invalid catalogue metadata identities');
 return keys;
}
export function parseSummaries(input:unknown,keys:readonly string[]):CatalogueSummary[]{
 if(!input||typeof input!=='object'||!('items' in input)||!Array.isArray(input.items)||input.items.length>keys.length)throw Error('Invalid catalogue metadata response');
 const seen=new Set<string>();
 return input.items.map(value=>{
  const {kind,id,genres,poster,originalLanguage,year,runtime,episodeCount}=parseDetails({...value,seasons:[]});
  const item={kind,id,genres,...(poster?{poster}:{}),...(originalLanguage?{originalLanguage}:{}),...(year?{year}:{}),...(runtime?{runtime}:{}),...(episodeCount!==undefined?{episodeCount}:{})},key=summaryKey(item);
  if(!keys.includes(key)||seen.has(key))throw Error('Unexpected catalogue metadata identity');
  seen.add(key);return item;
 });
}

/** Provider-only summaries. No user record, cookie, token or owner information is retained.
 * Isolate memory is best-effort, not a durable cache or cross-request I/O promise. */
export function createSummaryIndex(clock=Date.now){
 const cache=new Map<string,{item:CatalogueSummary;expires:number}>();
 return async function read(keys:string[],load:(kind:'movie'|'tv',id:string)=>Promise<Details>){
  const checked=summaryKeys(keys.join(',')),items:CatalogueSummary[]=[];
  let cursor=0;
  async function worker(){
   while(cursor<checked.length){
    const key=checked[cursor++]!,old=cache.get(key);
    if(old&&old.expires>clock()){items.push(old.item);continue;}
    cache.delete(key);
    const [kind,id]=key.split(':') as ['movie'|'tv',string];
    try{
     const result=await load(kind,id);
     if(result.kind!==kind||result.id!==id)throw Error('Unexpected provider identity');
     const regular=result.seasons.filter(season=>season.number>0);
     const episodeCount=kind==='tv'?(result.seasons.length?regular.reduce((sum,season)=>sum+season.episodeCount,0):result.episodeCount):undefined;
     const item:CatalogueSummary={kind,id,genres:result.genres,...(result.runtime?{runtime:result.runtime}:{}),...(episodeCount!==undefined?{episodeCount}:{}),...(result.originalLanguage?{originalLanguage:result.originalLanguage}:{}),...(result.year?{year:result.year}:{}),...(result.poster?{poster:result.poster}:{})};
     cache.set(key,{item,expires:clock()+SUMMARY_TTL});
     while(cache.size>512)cache.delete(cache.keys().next().value!);
     items.push(item);
    }catch{/* A failed provider title is absent, not cached as successful. */}
   }
  }
  await Promise.all(Array.from({length:Math.min(4,checked.length)},worker));
  return {items};
 };
}
const readIndex=createSummaryIndex();
export function catalogueMetadata(keys:string[],token:string,request:typeof fetch,refresh=false){
 return (refresh?createSummaryIndex():readIndex)(keys,(kind,id)=>getDetails(kind,id,token,request));
}
