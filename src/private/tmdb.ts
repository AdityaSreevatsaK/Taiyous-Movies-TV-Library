import {readBoundedJson} from './bounded-json';
import type {VideoEntry} from '../domain/types';
import {validPoster} from './enrichment';
export interface MetadataCandidate {kind:'movie'|'tv';id:string;title:string;year?:number;synopsis?:string;poster?:string;originalLanguage?:string;originalTitle?:string}
export function parseCandidate(input:unknown):MetadataCandidate{
  if(!input||typeof input!=='object')throw new Error('Invalid metadata candidate');
  const v=input as MetadataCandidate;
  if((v.kind!=='movie'&&v.kind!=='tv')||typeof v.id!=='string'||!/^[1-9]\d{0,14}$/.test(v.id)||typeof v.title!=='string'||!v.title.trim()||v.title.length>200)throw new Error('Invalid metadata candidate');
  if(v.year!==undefined&&(!Number.isInteger(v.year)||v.year<1870||v.year>2200))throw new Error('Invalid metadata year');
  if(v.synopsis!==undefined&&(typeof v.synopsis!=='string'||!v.synopsis.trim()||v.synopsis.length>2000))throw new Error('Invalid metadata synopsis');
  return {kind:v.kind,id:v.id,title:v.title.trim(),...(typeof v.originalLanguage==='string'&&/^[a-z]{2,3}$/.test(v.originalLanguage)?{originalLanguage:v.originalLanguage}:{}),...(typeof v.originalTitle==='string'&&v.originalTitle.trim()&&v.originalTitle.length<=200?{originalTitle:v.originalTitle.trim()}:{}),...(v.year!==undefined?{year:v.year}:{}),...(v.synopsis?{synopsis:v.synopsis.trim()}:{}),...(validPoster(v.poster)?{poster:v.poster}:{})};
}
// Store only the selected provider reference and owner-entered identifying label/year.
export function candidateEntry(input:MetadataCandidate,id:string,ownerTitle:string,ownerYear?:number):VideoEntry{
  const c=parseCandidate(input);
  const base={id,title:ownerTitle.trim(),aliases:[],genres:[],sourceIds:[{provider:'tmdb',id:c.id}],...(ownerYear!==undefined?{releaseYear:ownerYear}:{})};
  return c.kind==='movie'?{...base,kind:'movie'}:{...base,kind:'tv',seasons:[]};
}
export class MetadataProviderError extends Error {
  constructor(readonly code:'TMDB_AUTH_FAILED'|'TMDB_RATE_LIMITED'|'TMDB_UNAVAILABLE'){super(code);}
}
export async function searchMetadata(kind:'movie'|'tv',query:string,token:string,request:typeof fetch=fetch):Promise<MetadataCandidate[]>{
  const url=new URL('https://api.themoviedb.org/3/search/'+kind);
  url.search=new URLSearchParams({query,include_adult:'false',language:'en-US',page:'1'}).toString();
  const response=await request(url,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(10000)});
  if(!response.ok){await response.body?.cancel();throw new MetadataProviderError(response.status===401||response.status===403?'TMDB_AUTH_FAILED':response.status===429?'TMDB_RATE_LIMITED':'TMDB_UNAVAILABLE');}
  const data=await readBoundedJson(response,1_000_000) as {results?:unknown[]};
  if(!Array.isArray(data.results))throw new Error('Invalid provider response');
  const results:MetadataCandidate[]=[];
  for(const input of data.results.slice(0,20)){
    if(!input||typeof input!=='object')continue;
    const v=input as Record<string,unknown>;
    const title=v[kind==='movie'?'title':'name'],date=v[kind==='movie'?'release_date':'first_air_date'];
    if(v.adult===true||!Number.isSafeInteger(v.id)||Number(v.id)<=0||typeof title!=='string'||!title.trim())continue;
    const year=typeof date==='string'&&/^\d{4}-/.test(date)?Number(date.slice(0,4)):0;
    const synopsis=typeof v.overview==='string'?v.overview.trim().slice(0,2000).trim():'';
    const originalTitle=v[kind==='movie'?'original_title':'original_name'];
    try{results.push(parseCandidate({kind,id:String(v.id),title:title.trim().slice(0,200).trim(),originalLanguage:v.original_language,originalTitle,...(year>=1870&&year<=2200?{year}:{}),...(synopsis?{synopsis}:{}),...(validPoster(v.poster_path)?{poster:v.poster_path}:{})}));}catch{continue;}
    if(results.length===10)break;
  }
  return results;
}
