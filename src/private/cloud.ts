import {recordKey,type PersonalRecord} from './records';
import {beginWrite,edit,finishWrite,fromRemote,receiveRemote,resolveConflict,same,type LocalRecord,type RemoteRecord,type WriteOperation,type WriteResult} from './sync';

// Deliberately in-memory only. D1 is the sole durable store. No IndexedDB or localStorage writes.
export class CloudLibrary {
  private rows=new Map<string,LocalRecord>();
  private closed=false;
  constructor(readonly owner:string){}
  private current(key:string):LocalRecord{if(this.closed)throw new Error('Library closed');return this.rows.get(key)??fromRemote({key,revision:0,value:null});}
  private update(key:string,fn:(row:LocalRecord)=>LocalRecord){const result=fn(this.current(key));this.rows.set(key,result);return result;}
  async list(){if(this.closed)throw new Error('Library closed');return [...this.rows.values()];}
  async save(key:string,value:PersonalRecord|null,expected:PersonalRecord|null){return this.update(key,row=>{if(!same(row.draft,expected))throw new Error('Record changed; review the latest version before retrying');return edit(row,value);});}
  async stageImport(records:readonly PersonalRecord[]){
    const staged=new Map<string,LocalRecord>();
    for(const value of records){const key=recordKey(value),row=this.current(key);if(this.rows.has(key)||staged.has(key))throw new Error('Import identity already reserved; refresh and review');staged.set(key,edit(row,value));}
    for(const [key,row] of staged)this.rows.set(key,row);
  }
  async receive(remote:RemoteRecord){return this.update(remote.key,row=>receiveRemote(row,remote));}
  async resolve(key:string,choice:'local'|'remote'){return this.update(key,row=>resolveConflict(row,choice));}
  async flush(key:string,write:(op:WriteOperation)=>Promise<WriteResult>){
    const next=this.update(key,row=>beginWrite(row,crypto.randomUUID()));
    if(!next.pending)return next;
    const op=next.pending,result=await write(op);
    return this.update(key,row=>finishWrite(row,op.id,result));
  }
  close(){this.closed=true;this.rows.clear();}
}
