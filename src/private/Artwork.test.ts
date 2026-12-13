import {describe,it,expect,vi} from 'vitest';
import {createSummaryIndex,parseSummaries,summaryKeys,SUMMARY_TTL} from './catalogue-metadata';
describe('bounded transient catalogue index',()=>{
 it('reuses summaries without fetching details again, expires entries and limits concurrency',async()=>{
  let now=0,active=0,peak=0;const index=createSummaryIndex(()=>now);
  const load=vi.fn(async(kind:'movie'|'tv',id:string)=>{active++;peak=Math.max(peak,active);await Promise.resolve();active--;return {kind,id,genres:['Drama'],poster:'/synthetic.jpg',seasons:[],synopsis:'Not returned',cast:[]};});
  const keys=Array.from({length:15},(_,i)=>'movie:'+(i+1));
  const first=await index(keys,load);expect(first.items).toHaveLength(15);expect(load).toHaveBeenCalledTimes(15);expect(peak).toBeLessThanOrEqual(4);expect(first.items[0]).not.toHaveProperty('synopsis');expect(first.items[0]).not.toHaveProperty('cast');
  expect((await index(keys,load)).items).toEqual(first.items);expect(load).toHaveBeenCalledTimes(15);
  now=SUMMARY_TTL+1;await index(keys,load);expect(load).toHaveBeenCalledTimes(30);
 });
 it('rejects oversized, duplicate and invalid requests, and mismatched response identities',()=>{
  for(const invalid of ['', 'movie:0','movie:1,movie:1','tv:1,https://evil.example',Array.from({length:25},(_,i)=>'tv:'+(i+1)).join(',')])expect(()=>summaryKeys(invalid)).toThrow();
  expect(()=>parseSummaries({items:[{kind:'tv',id:'1',genres:[]}]},['movie:1'])).toThrow();
  expect(parseSummaries({items:[{kind:'movie',id:'1',genres:[],poster:'/safe.png',synopsis:'ignored'}]},['movie:1'])).toEqual([{kind:'movie',id:'1',genres:[],poster:'/safe.png'}]);
 });
 it('does not cache failed or mismatched results',async()=>{
  const index=createSummaryIndex(),load=vi.fn(async(kind:'movie'|'tv',id:string)=>({kind,id:'999',genres:[],seasons:[]}));
  expect((await index(['movie:1'],load)).items).toEqual([]);await index(['movie:1'],load);expect(load).toHaveBeenCalledTimes(2);
 });
});
