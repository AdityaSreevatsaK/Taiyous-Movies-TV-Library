import {readBoundedJson} from './bounded-json';
import type {VideoEntry,TelevisionSeason} from '../domain/types';
import {parseCatalogueDocument} from '../domain/validation';

const validId=(v:unknown):v is string=>typeof v==='string'&&/^[1-9]\d{0,14}$/.test(v);
export const validPoster=(v:unknown):v is string=>typeof v==='string'&&/^\/[a-zA-Z0-9_-]{1,100}\.(jpg|jpeg|png|webp)$/.test(v);
export interface SeasonCandidate {number:number;name:string;episodeCount:number}
export interface CastMember {id:string;name:string;character?:string;profile?:string}
export interface Details {kind:'movie'|'tv';id:string;genres:string[];originalLanguage?:string;runtime?:number;poster?:string;backdrop?:string;synopsis?:string;title?:string;year?:number;seasonCount?:number;episodeCount?:number;cast?:CastMember[];seasons:SeasonCandidate[]}
export interface EpisodeCandidate {id:string;name:string;sequence:number;runtime?:number}
export interface SeasonDetails {number:number;name:string;episodes:EpisodeCandidate[]}
const validRuntime=(v:unknown):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=1000;
const validNumber=(v:unknown):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=100000;
const obj=(v:unknown):Record<string,unknown>=>{
 if(!v||typeof v!=='object'||Array.isArray(v))throw new Error('Invalid provider response');
 return v as Record<string,unknown>;
};
const title=(v:unknown,fallback:string)=>typeof v==='string'&&v.trim()?v.trim().slice(0,200).trim():fallback;
const genres=(v:unknown):string[]=>Array.isArray(v)?[...new Set(v.filter((x):x is string=>typeof x==='string'&&!!x.trim()&&x.length<=120).map(x=>x.trim()))].slice(0,25):[];
// Bound provider-controlled names and paths. Deduplicate by person, retain credit order.
function parseCast(input:unknown):CastMember[]{
 if(!Array.isArray(input))return [];
 const result:CastMember[]=[],seen=new Set<string>();
 for(const item of input.slice(0,100)){
  if(!item||typeof item!=='object'||Array.isArray(item))continue;
  const x=item as Record<string,unknown>,id=typeof x.id==='number'?String(x.id):x.id;
  if(!validId(id)||seen.has(id)||typeof x.name!=='string'||!x.name.trim())continue;
  seen.add(id);result.push({id,name:x.name.trim().slice(0,160),...(typeof x.character==='string'&&x.character.trim()?{character:x.character.trim().slice(0,200)}:{}),...(validPoster(x.profile??x.profile_path)?{profile:(x.profile??x.profile_path) as string}:{})});
  if(result.length===24)break;
 }
 return result;
}
export function parseDetails(input:unknown):Details{
 const v=obj(input);
 if((v.kind!=='movie'&&v.kind!=='tv')||!validId(v.id)||!Array.isArray(v.seasons)||v.seasons.length>50||!Array.isArray(v.genres))throw new Error('Invalid metadata details');
 const seasons=v.seasons.map(s=>{const x=obj(s);if(!validNumber(x.number)||!validNumber(x.episodeCount)||x.episodeCount>300)throw new Error('Invalid season details');return {number:x.number,name:title(x.name,'Season '+x.number),episodeCount:x.episodeCount};});
 if(new Set(seasons.map(s=>s.number)).size!==seasons.length||(v.kind==='movie'&&seasons.length))throw new Error('Invalid season list');
 return {kind:v.kind,id:v.id,genres:genres(v.genres),...(typeof v.originalLanguage==='string'&&/^[a-z]{2,3}$/.test(v.originalLanguage)?{originalLanguage:v.originalLanguage}:{}),...(Array.isArray(v.cast)?{cast:parseCast(v.cast)}:{}),...(validRuntime(v.runtime)?{runtime:v.runtime}:{}),...(validPoster(v.poster)?{poster:v.poster}:{}),...(validPoster(v.backdrop)?{backdrop:v.backdrop}:{}),...(v.kind==='tv'&&validNumber(v.seasonCount)?{seasonCount:v.seasonCount}:{}),...(v.kind==='tv'&&validNumber(v.episodeCount)?{episodeCount:v.episodeCount}:{}),...(typeof v.synopsis==='string'&&v.synopsis.trim()?{synopsis:v.synopsis.trim().slice(0,2000)}:{}),...(typeof v.title==='string'&&v.title.trim()?{title:v.title.trim().slice(0,200)}:{}),...(typeof v.year==='number'&&Number.isInteger(v.year)&&v.year>=1870&&v.year<=2200?{year:v.year}:{}),seasons};
}
export function parseSeason(input:unknown):SeasonDetails{
 const v=obj(input);
 if(!validNumber(v.number)||!Array.isArray(v.episodes)||v.episodes.length>300)throw new Error('Invalid episode list');
 const episodes=v.episodes.map(e=>{const x=obj(e);if(!validId(x.id)||!validNumber(x.sequence))throw new Error('Invalid episode');return {id:x.id,name:title(x.name,'Episode '+x.sequence),sequence:x.sequence,...(validRuntime(x.runtime)?{runtime:x.runtime}:{})};});
 if(new Set(episodes.map(e=>e.id)).size!==episodes.length)throw new Error('Duplicate provider episode');
 return {number:v.number,name:title(v.name,'Season '+v.number),episodes};
}
async function requestJson(path:string,token:string,request:typeof fetch,withCast=false):Promise<Record<string,unknown>>{
 const response=await request('https://api.themoviedb.org/3/'+path+'?language=en-US'+(withCast?'&append_to_response=credits':''),{headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(10000)});
 if(!response.ok){await response.body?.cancel().catch(()=>{});throw new Error('Metadata service unavailable');}
 return obj(await readBoundedJson(response,2_000_000));
}
export async function getDetails(kind:'movie'|'tv',id:string,token:string,request:typeof fetch=fetch,withCast=false):Promise<Details>{
 if(!validId(id))throw new Error('Invalid provider ID');
 const v=await requestJson(kind+'/'+id,token,request,withCast);
 const credits=withCast&&v.credits&&typeof v.credits==='object'&&!Array.isArray(v.credits)?v.credits as Record<string,unknown>:undefined;
 if(String(v.id)!==id||v.adult===true)throw new Error('Unexpected provider record');
 const seasons=kind==='tv'&&Array.isArray(v.seasons)?v.seasons.map(s=>{const x=obj(s);return {number:x.season_number,name:x.name,episodeCount:x.episode_count};}):[];
 return parseDetails({kind,id,originalLanguage:v.original_language,...(withCast?{cast:parseCast(credits?.cast)}:{}),genres:Array.isArray(v.genres)?v.genres.map(g=>obj(g).name):[],runtime:kind==='tv'&&Array.isArray(v.episode_run_time)?v.episode_run_time.find(validRuntime):v.runtime,poster:v.poster_path,backdrop:v.backdrop_path,seasonCount:v.number_of_seasons,episodeCount:v.number_of_episodes,synopsis:v.overview,title:kind==='movie'?v.title:v.name,year:Number(String(kind==='movie'?v.release_date:v.first_air_date).slice(0,4)),seasons});
}
export async function getSeason(id:string,number:number,token:string,request:typeof fetch=fetch):Promise<SeasonDetails>{
 if(!validId(id)||!validNumber(number))throw new Error('Invalid provider season');
 const v=await requestJson('tv/'+id+'/season/'+number,token,request);
 if(v.season_number!==number||!Array.isArray(v.episodes))throw new Error('Unexpected provider season');
 return parseSeason({number,name:v.name,episodes:v.episodes.map(e=>{const x=obj(e);if(x.season_number!==number)throw new Error('Unexpected episode season');return {id:String(x.id),name:x.name,sequence:x.episode_number,runtime:x.runtime};})});
}
const tmdbId=(entry:VideoEntry)=>entry.sourceIds?.find(s=>s.provider==='tmdb')?.id;
async function localId(entryId:string,label:string){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(entryId+'|'+label));
 return 'local-'+Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}
export async function addSeasonDetails(entry:VideoEntry,providerId:string,input:SeasonDetails):Promise<VideoEntry>{
 if(entry.kind!=='tv'||tmdbId(entry)!==providerId||!validId(providerId))throw new Error('Metadata identity mismatch');
 const incoming=parseSeason(input),id=await localId(entry.id,'tmdb-season:'+providerId+':'+incoming.number);
 const existing=entry.seasons.find(s=>s.id===id);
 // Refuse automatic merges when a manually created season could represent the same season.
 if(!existing&&entry.seasons.some(s=>s.id!==id&&[incoming.name,incoming.number===0?'Specials':'Season '+incoming.number].some(name=>s.title.normalize('NFKC').toLowerCase()===name.normalize('NFKC').toLowerCase())))throw new Error('A manual season with this title already exists');
 const episodes=await Promise.all(incoming.episodes.map(async ep=>({id:await localId(entry.id,'tmdb-episode:'+providerId+':'+ep.id),title:'Episode '+ep.sequence,sequence:ep.sequence})));
 if(existing&&episodes.some(ep=>!existing.episodes.some(e=>e.id===ep.id)&&existing.episodes.some(e=>e.sequence===ep.sequence)))throw new Error('Episode numbering conflicts with existing progress; no changes made');
 const season:TelevisionSeason=existing?{...existing,episodes:[...existing.episodes,...episodes.filter(ep=>!existing.episodes.some(e=>e.id===ep.id))]}:{id,title:incoming.number===0?'Specials':'Season '+incoming.number,isSpecial:incoming.number===0,episodes};
 const next={...entry,seasons:existing?entry.seasons.map(s=>s.id===id?season:s):[...entry.seasons,season]};
 return parseCatalogueDocument({schemaVersion:1,entries:[next]}).entries[0]!;
}
export function posterPath(entry:VideoEntry):string|null{
 const url=entry.artwork?.find(a=>a.provider==='tmdb'&&a.url.startsWith('https://image.tmdb.org/t/p/w342/'))?.url;
 const path=url?.slice('https://image.tmdb.org/t/p/w342'.length);
 return validPoster(path)?path:null;
}
