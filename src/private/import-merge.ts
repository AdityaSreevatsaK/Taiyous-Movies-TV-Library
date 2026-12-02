import {duplicateKey} from './csv';
import {recordKey,type PersonalRecord} from './records';
import type {LocalRecord} from './sync';

// Use stable local identity, normalized title/kind/year, and provider identity.
// Keep tombstones reserved; never resurrect a deleted local ID through import.
const providerKeys=(r:PersonalRecord)=>(r.entry.sourceIds??[]).map(s=>JSON.stringify([r.entry.kind,s.provider,s.id]));
export function planImport(candidates:PersonalRecord[],rows:LocalRecord[]):{records:PersonalRecord[];skipped:string[]}{
 const ids=new Set(rows.map(row=>row.remote.key));
 const names=new Set<string>(),providers=new Set<string>();
 function remember(r:PersonalRecord){ids.add(recordKey(r));names.add(duplicateKey(r.entry));for(const key of providerKeys(r))providers.add(key);}
 for(const row of rows){if(row.draft)remember(row.draft);if(row.remote.value)remember(row.remote.value);if(row.conflict?.value)remember(row.conflict.value);}
 const records:PersonalRecord[]=[],skipped:string[]=[];
 for(const r of candidates){
  if(ids.has(recordKey(r))||names.has(duplicateKey(r.entry))||providerKeys(r).some(k=>providers.has(k))){skipped.push(r.entry.title);continue;}
  remember(r);records.push(r);
 }
 return {records,skipped};
}
