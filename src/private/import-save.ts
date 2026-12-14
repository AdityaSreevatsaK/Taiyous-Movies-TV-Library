import type {LocalRecord} from './sync';
export const IMPORT_WRITE_CONCURRENCY=4;
/** Distinct keys only; wait for every started write even after an error. */
export async function flushImport(keys:readonly string[],flush:(key:string)=>Promise<LocalRecord>,onResult:(row:LocalRecord)=>void){
 const queue=[...new Set(keys)];let cursor=0,failure:{cause:unknown}|undefined;
 async function worker(){
  while(!failure&&cursor<queue.length){
   try{onResult(await flush(queue[cursor++]!));}catch(cause){failure??={cause};}
  }
 }
 await Promise.all(Array.from({length:Math.min(IMPORT_WRITE_CONCURRENCY,queue.length)},worker));
 if(failure)throw failure.cause;
}
export type ImportProgress={total:number;saved:number;skipped:number;phase:'checking'|'saving'|'verifying'|'complete'|'interrupted'};
