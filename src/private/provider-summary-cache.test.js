import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {ProviderSummaryCache,PROVIDER_CACHE_SECONDS} from './provider-summary-cache';
function fixture(){
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec(readFileSync(new URL('../../migrations/0003_provider_summary_cache.sql',import.meta.url),'utf8'));
 const db={prepare(sql){return {bind(...values){return {async first(){return sqlite.prepare(sql).get(...values)??null;},async all(){return {results:sqlite.prepare(sql).all(...values)};}};}};}};
 return {sqlite,db};
}
describe('optional persistent summary cache',()=>{
 it('persists only validated summaries across instances, expires and purges by owner',async()=>{
  const {sqlite,db}=fixture();let now=100000;
  try{
   const item={kind:'tv',id:'42',genres:['Drama'],originalLanguage:'ko',year:2010,poster:'/synthetic.jpg'};
   const a=new ProviderSummaryCache(db,'owner-a',()=>now),b=new ProviderSummaryCache(db,'owner-b',()=>now);
   await a.write(['tv:42'],[{...item,synopsis:'not retained',cast:[{id:'1',name:'Not retained'}],title:'not retained'}]);
   expect(await new ProviderSummaryCache(db,'owner-a',()=>now).read(['tv:42'])).toEqual([item]);
   expect(await b.read(['tv:42'])).toEqual([]);
   await expect(a.write(['movie:42'],[item])).rejects.toThrow();
   await b.write(['tv:42'],[{...item,year:2011}]);
   expect(sqlite.prepare('SELECT summary_json FROM provider_summary_cache WHERE owner_subject=?').get('owner-a').summary_json).not.toContain('not retained');
   now+=PROVIDER_CACHE_SECONDS;
   expect(await a.read(['tv:42'])).toEqual([]);
   expect(sqlite.prepare('SELECT COUNT(*) AS n FROM provider_summary_cache WHERE owner_subject=?').get('owner-a').n).toBe(0);
   expect(sqlite.prepare('SELECT COUNT(*) AS n FROM provider_summary_cache WHERE owner_subject=?').get('owner-b').n).toBe(1);
   expect(await b.read(['tv:42'])).toEqual([]);
  }finally{sqlite.close();}
 });
 it('writes an entire 24-title batch, reads 80 keys and ignores corrupt identity',async()=>{
  const {sqlite,db}=fixture();
  try{
   const c=new ProviderSummaryCache(db,'owner-a',()=>1000);
   const items=Array.from({length:24},(_,i)=>({kind:'movie',id:String(i+1),genres:[]}));
   await c.write(items.map(i=>'movie:'+i.id),items);
   expect(await c.read(Array.from({length:80},(_,i)=>'movie:'+(i+1)))).toHaveLength(24);
   sqlite.prepare('UPDATE provider_summary_cache SET summary_json=? WHERE owner_subject=? AND provider_key=?').run(JSON.stringify({kind:'tv',id:'1',genres:[]}),'owner-a','movie:1');
   expect(await c.read(['movie:1'])).toEqual([]);
   await expect(c.read(Array.from({length:81},(_,i)=>'movie:'+(i+1)))).rejects.toThrow();
  }finally{sqlite.close();}
 });
});
