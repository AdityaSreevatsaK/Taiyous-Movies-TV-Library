import {describe,it,expect,vi} from 'vitest';
import {runImportSearches,IMPORT_SEARCH_CONCURRENCY} from './import-search';
import type {ExtractedRow} from './guided-import';
const row=(id:number,title='Title '+id):ExtractedRow=>({id:String(id),title,sheet:'List',kind:'movie',year:'',rawStatus:'',status:'planned',notes:'',language:'',episodes:''});
const pause=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
describe('bounded parallel spreadsheet matching',()=>{
 it('overlaps searches, deduplicates identical queries and associates each response with its row',async()=>{
  let active=0,peak=0;const seen:string[]=[];
  const search=vi.fn(async(kind:ExtractedRow['kind'],title:string)=>{active++;peak=Math.max(peak,active);await pause(450);active--;return [{kind,id:'1',title,year:2020}];});
  const rows=[...Array.from({length:8},(_,i)=>row(i)),row(8,'Title 0')];
  const result=await runImportSearches(rows,search,new AbortController().signal,(r,m)=>{expect(m[0]?.title).toBe(r.title);seen.push(r.id);},()=>{throw Error('unexpected failure');},()=>{});
  expect(result).toEqual({state:'complete',completed:9});expect(search).toHaveBeenCalledTimes(8);expect(peak).toBeGreaterThan(1);expect(peak).toBeLessThanOrEqual(IMPORT_SEARCH_CONCURRENCY);expect(new Set(seen).size).toBe(9);
 });
 it('stops queue on provider failure, retains in-flight successes and never retries automatically',async()=>{
  const search=vi.fn(async(kind:ExtractedRow['kind'],title:string)=>{if(title==='Title 1'){await pause(20);throw Error('TMDB rate limit reached');}await pause(250);return [{kind,id:'1',title}];});
  const matched=vi.fn(),failed=vi.fn();
  const result=await runImportSearches(Array.from({length:10},(_,i)=>row(i)),search,new AbortController().signal,matched,failed,()=>{});
  expect(result.state).toBe('failed');expect(result.error).toContain('rate limit');expect(result.completed).toBe(1);expect(search).toHaveBeenCalledTimes(2);expect(matched).toHaveBeenCalledTimes(1);expect(failed).toHaveBeenCalledTimes(1);
 });
 it('cancellation stops queued work and does not publish late matches',async()=>{
  const controller=new AbortController(),matched=vi.fn(),failed=vi.fn();
  const search=vi.fn(async()=>{controller.abort();return [];});
  const result=await runImportSearches(Array.from({length:10},(_,i)=>row(i)),search,controller.signal,matched,failed,()=>{});
  expect(result).toEqual({state:'stopped',completed:0});expect(search).toHaveBeenCalledTimes(1);expect(matched).not.toHaveBeenCalled();expect(failed).not.toHaveBeenCalled();
 });
});
