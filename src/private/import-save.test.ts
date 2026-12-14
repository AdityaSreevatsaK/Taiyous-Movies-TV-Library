import {describe,it,expect,vi} from 'vitest';
import {CloudLibrary} from './cloud';
import {flushImport,ImportRun} from './import-save';
import {newPersonalRecord,recordKey} from './records';
import type {WriteOperation,WriteResult} from './sync';
const records=Array.from({length:9},(_,i)=>newPersonalRecord({kind:'movie',id:'synthetic-'+i,title:'Synthetic '+i,aliases:[],genres:[]}));
const ack=(op:WriteOperation):WriteResult=>({status:'applied',remote:{key:op.key,revision:op.baseRevision+1,value:op.value}});
const pause=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
describe('import cloud saves',()=>{
 it('stages atomically, counts only acknowledgements, and overlaps at most four writes',async()=>{
  const db=new CloudLibrary('synthetic-owner'),run=new ImportRun(records.length,2);
  await expect(db.stageImport([records[0]!,records[0]!])).rejects.toThrow();expect(await db.list()).toHaveLength(0);
  await db.stageImport(records);run.prepare(records,1);for(const row of await db.list())run.observe(row);expect(run.saved).toBe(0);
  let active=0,peak=0;const write=vi.fn(async(op:WriteOperation)=>{active++;peak=Math.max(peak,active);await pause(20);active--;return ack(op);});
  await flushImport(records.map(recordKey),key=>db.flush(key,write),row=>run.observe(row));
  expect(run.saved).toBe(9);expect(run.snapshot().skipped).toBe(3);expect(peak).toBe(4);expect(write).toHaveBeenCalledTimes(9);
 });
 it('waits for in-flight acknowledgements after a failed write and retries the same operation',async()=>{
  const db=new CloudLibrary('synthetic-owner'),run=new ImportRun(9,0);await db.stageImport(records);run.prepare(records,0);
  let lost:WriteOperation|undefined;const failing=async(op:WriteOperation)=>{if(op.key===recordKey(records[0]!)){lost=op;throw Error('lost acknowledgement');}await pause(20);return ack(op);};
  await expect(flushImport(records.map(recordKey),key=>db.flush(key,failing),row=>run.observe(row))).rejects.toThrow('lost acknowledgement');
  expect(run.saved).toBe(3);const remaining=(await db.list()).filter(row=>row.remote.revision===0);
  await flushImport(remaining.map(row=>row.remote.key),key=>db.flush(key,async op=>{if(op.key===lost?.key)expect(op.id).toBe(lost.id);return ack(op);}),row=>run.observe(row));expect(run.saved).toBe(9);
 });
 it('never counts a conflict as saved',async()=>{const db=new CloudLibrary('synthetic-owner'),run=new ImportRun(1,0);const record=records[0]!;await db.stageImport([record]);run.prepare([record],0);const row=await db.flush(recordKey(record),async op=>({status:'conflict',remote:{key:op.key,revision:1,value:record}}));run.observe(row);expect(run.saved).toBe(0);});
});
