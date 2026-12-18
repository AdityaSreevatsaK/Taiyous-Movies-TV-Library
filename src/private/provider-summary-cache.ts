import type {PrivateDatabase} from './d1';
import {CACHE_READ_BATCH,SUMMARY_BATCH,parseSummaries,summaryKey,summaryKeys,type CatalogueSummary} from './catalogue-metadata';

export const PROVIDER_CACHE_SECONDS=30*24*60*60;
interface Row {provider_key:string;summary_json:string}
export class ProviderSummaryCache {
 constructor(private db:PrivateDatabase,private owner:string,private clock=()=>Math.floor(Date.now()/1000)){
  if(!owner||owner.length>200)throw Error('Invalid owner');
 }
 /** Expired rows are never returned; active use also purges them physically. */
 async read(keys:string[]):Promise<CatalogueSummary[]>{
  const checked=summaryKeys(keys.join(','),CACHE_READ_BATCH),now=this.clock();
  await this.db.prepare('DELETE FROM provider_summary_cache WHERE owner_subject=? AND expires_at<=? RETURNING provider_key').bind(this.owner,now).first();
  const placeholders=checked.map(()=>'?').join(',');
  const rows=await this.db.prepare('SELECT provider_key,summary_json FROM provider_summary_cache WHERE owner_subject=? AND expires_at>? AND provider_key IN ('+placeholders+')').bind(this.owner,now,...checked).all<Row>();
  return rows.results.flatMap(row=>{
   try{return parseSummaries({items:[JSON.parse(row.summary_json)]},[row.provider_key]).filter(item=>checked.includes(summaryKey(item)));}
   catch{return [];}
  });
 }
 /** Only validated server-produced summaries. One bounded atomic UPSERT, no personal-record writes. */
 async write(keys:string[],items:CatalogueSummary[]):Promise<void>{
  const checked=summaryKeys(keys.join(','),SUMMARY_BATCH);
  const values=parseSummaries({items},checked);
  if(!values.length)return;
  const expires=this.clock()+PROVIDER_CACHE_SECONDS;
  const placeholders=values.map(()=>'(?,?,?,?)').join(',');
  await this.db.prepare('INSERT INTO provider_summary_cache(owner_subject,provider_key,summary_json,expires_at) VALUES '+placeholders+' ON CONFLICT(owner_subject,provider_key) DO UPDATE SET summary_json=excluded.summary_json,expires_at=excluded.expires_at WHERE excluded.expires_at>=provider_summary_cache.expires_at RETURNING provider_key')
   .bind(...values.flatMap(item=>[this.owner,summaryKey(item),JSON.stringify(item),expires])).first();
 }
}
