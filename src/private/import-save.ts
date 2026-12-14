import {same,type LocalRecord} from './sync';
import {recordKey,type PersonalRecord} from './records';
export type ImportPhase='preparing'|'saving'|'verifying'|'complete'|'paused';
export type ImportProgress={phase:ImportPhase;total:number;saved:number;skipped:number;detail?:string;canRetry:boolean};
export class ImportRun {
 phase:ImportPhase='preparing';total:number;skipped:number;detail?:string;
 targets=new Map<string,PersonalRecord>();private confirmed=new Set<string>();
 constructor(total:number,skipped:number){this.total=total;this.skipped=skipped;}
 prepare(records:PersonalRecord[],skipped:number){this.targets=new Map(records.map(record=>[recordKey(record),record]));this.total=records.length;this.skipped+=skipped;this.phase='saving';}
 observe(row:LocalRecord){const value=this.targets.get(row.remote.key);if(!value)return;if(row.remote.revision>0&&!row.pending&&!row.conflict&&same(row.remote.value,value)&&same(row.draft,value))this.confirmed.add(row.remote.key);else this.confirmed.delete(row.remote.key);}
 get saved(){return this.confirmed.size;}
 snapshot():ImportProgress{return {phase:this.phase,total:this.total,saved:this.saved,skipped:this.skipped,detail:this.detail,canRetry:this.targets.size>0};}
}
/** Distinct keys, bounded workers; stop dispatching on failure and await in-flight writes. */
export async function flushImport(keys:readonly string[],flush:(key:string)=>Promise<LocalRecord>,onResult:(row:LocalRecord)=>void){
 const queue=[...new Set(keys)];let cursor=0,failure:{cause:unknown}|undefined;
 async function worker(){while(!failure&&cursor<queue.length){try{onResult(await flush(queue[cursor++]!));}catch(cause){failure??={cause};}}}
 await Promise.all(Array.from({length:Math.min(4,queue.length)},worker));
 if(failure)throw failure.cause;
}
