import { type PersonalRecord } from './records';
import { beginWrite, edit, finishWrite, fromRemote, receiveRemote, resolveConflict, same, type LocalRecord, type RemoteRecord, type WriteOperation, type WriteResult } from './sync';

interface Sealed { iv:ArrayBuffer; data:ArrayBuffer }
interface Envelope extends Sealed { stamp:string }
interface Metadata { salt:ArrayBuffer; check:Sealed }
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
async function derive(passphrase:string,salt:ArrayBuffer):Promise<CryptoKey>{
  if(passphrase.length<12||passphrase.length>256)throw new Error('Passphrase must be 12–256 characters');
  const base=await crypto.subtle.importKey('raw',encoder.encode(passphrase),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function seal(key:CryptoKey,label:string,value:unknown):Promise<Sealed>{
  const iv=crypto.getRandomValues(new Uint8Array(12)).buffer;
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(label)},key,encoder.encode(JSON.stringify(value)));
  return {iv,data};
}
async function unseal<T>(key:CryptoKey,label:string,value:Sealed):Promise<T>{
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:value.iv,additionalData:encoder.encode(label)},key,value.data);
  return JSON.parse(decoder.decode(bytes)) as T;
}
function read<T>(db:IDBDatabase,store:string,key:string):Promise<T|undefined>{
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(store,'readonly'),req=tx.objectStore(store).get(key);
    tx.oncomplete=()=>resolve(req.result as T|undefined);
    tx.onabort=()=>reject(tx.error??new Error('Vault read aborted'));tx.onerror=()=>reject(tx.error);
  });
}
function createMetadata(db:IDBDatabase,value:Metadata):Promise<boolean>{
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('meta','readwrite'),store=tx.objectStore('meta'),req=store.get('vault');let created=false;
    req.onsuccess=()=>{if(req.result===undefined){store.add(value,'vault');created=true;}};
    tx.oncomplete=()=>resolve(created);tx.onabort=()=>reject(tx.error??new Error('Vault creation aborted'));tx.onerror=()=>reject(tx.error);
  });
}
function compareAndSet(db:IDBDatabase,key:string,expected:string|undefined,value:Envelope,salt:ArrayBuffer):Promise<boolean>{
  return new Promise((resolve,reject)=>{
    // Metadata is checked in the same transaction so a concurrently cleared vault cannot be repopulated.
    const tx=db.transaction(['meta','records'],'readwrite'),store=tx.objectStore('records');
    let changed=false;
    const meta=tx.objectStore('meta').get('vault');
    meta.onsuccess=()=>{
      if(!meta.result||!new Uint8Array((meta.result as Metadata).salt).every((v,i)=>v===new Uint8Array(salt)[i]))return;
      const req=store.get(key);
      req.onsuccess=()=>{if((req.result as Envelope|undefined)?.stamp===expected){store.put(value,key);changed=true;}};
    };
    tx.oncomplete=()=>resolve(changed);tx.onabort=()=>reject(tx.error??new Error('Vault write aborted'));tx.onerror=()=>reject(tx.error);
  });
}
// One explicitly opted-in owner per origin. No plaintext record contents or owner identifier in IndexedDB.
export class OfflineLibrary {
  private constructor(private db:IDBDatabase,private key:CryptoKey,readonly owner:string,private metadata:Metadata){}
  static async open(ownerSubject:string|null,passphrase:string):Promise<OfflineLibrary>{
    if(ownerSubject!==null&&(!ownerSubject||ownerSubject.length>200))throw new Error('Invalid owner subject');
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{
      const req=indexedDB.open('taiyou-screen-encrypted-v1',1);
      req.onupgradeneeded=()=>{req.result.createObjectStore('meta');req.result.createObjectStore('records');};
      req.onerror=()=>reject(req.error);req.onblocked=()=>reject(new Error('Close other library tabs'));req.onsuccess=()=>resolve(req.result);
    });
    db.onversionchange=()=>db.close();
    try{
      let meta=await read<Metadata>(db,'meta','vault');
      if(!meta){
        if(!ownerSubject)throw new Error('Sign in online to initialise an offline vault');
        const salt=crypto.getRandomValues(new Uint8Array(16)).buffer,key=await derive(passphrase,salt);
        const candidate={salt,check:await seal(key,'owner',{owner:ownerSubject})};
        if(await createMetadata(db,candidate))return new OfflineLibrary(db,key,ownerSubject,candidate);
        meta=await read<Metadata>(db,'meta','vault');
        if(!meta)throw new Error('Vault changed; retry');
      }
      const key=await derive(passphrase,meta.salt);
      let owner:string;
      try{owner=(await unseal<{owner:string}>(key,'owner',meta.check)).owner;}catch{throw new Error('Wrong passphrase or damaged vault');}
      if(!owner||typeof owner!=='string'||owner.length>200||(ownerSubject!==null&&owner!==ownerSubject))throw new Error('Vault belongs to another account');
      return new OfflineLibrary(db,key,owner,meta);
    }catch(error){db.close();throw error;}
  }
  private async update(key:string,apply:(existing:LocalRecord)=>LocalRecord):Promise<LocalRecord>{
    for(let attempts=0;attempts<8;attempts++){
      const meta=await read<Metadata>(this.db,'meta','vault');
      if(!meta||!new Uint8Array(meta.salt).every((v,i)=>v===new Uint8Array(this.metadata.salt)[i]))throw new Error('Vault was cleared or replaced');
      const envelope=await read<Envelope>(this.db,'records',key);
      const current=envelope?await unseal<LocalRecord>(this.key,key,envelope):fromRemote({key,revision:0,value:null});
      const result=apply(current);
      const next={...await seal(this.key,key,result),stamp:crypto.randomUUID()};
      if(await compareAndSet(this.db,key,envelope?.stamp,next,this.metadata.salt))return result;
    }
    throw new Error('Concurrent local changes; reload and retry');
  }
  private snapshot():Promise<{key:string;value:Envelope}[]>{
    return new Promise((resolve,reject)=>{
      const tx=this.db.transaction('records','readonly'),req=tx.objectStore('records').openCursor(),rows:{key:string;value:Envelope}[]=[];
      req.onsuccess=()=>{const cursor=req.result;if(cursor){rows.push({key:String(cursor.key),value:cursor.value as Envelope});cursor.continue();}};
      tx.oncomplete=()=>resolve(rows);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
    });
  }
  async list():Promise<LocalRecord[]>{
    const pairs=await this.snapshot();
    return Promise.all(pairs.map(p=>unseal<LocalRecord>(this.key,p.key,p.value)));
  }
  save(key:string,value:PersonalRecord|null,expected:PersonalRecord|null){
    return this.update(key,r=>{if(!same(r.draft,expected))throw new Error('Record changed on this device; review the latest version before retrying');return edit(r,value);});
  }
  receive(remote:RemoteRecord){return this.update(remote.key,r=>receiveRemote(r,remote));}
  resolve(key:string,choice:'local'|'remote'){return this.update(key,r=>resolveConflict(r,choice));}
  async flush(key:string,write:(op:WriteOperation)=>Promise<WriteResult>):Promise<LocalRecord>{
    const next=await this.update(key,r=>beginWrite(r,crypto.randomUUID()));
    if(!next.pending)return next;
    const op=next.pending,result=await write(op);
    return this.update(key,r=>finishWrite(r,op.id,result));
  }
  close(){this.db.close();}
  async clear():Promise<void>{
    const snapshot=await this.snapshot(),stamps=new Map(snapshot.map(p=>[p.key,p.value.stamp]));
    const values=await Promise.all(snapshot.map(p=>unseal<LocalRecord>(this.key,p.key,p.value)));
    if(values.some(r=>r.pending||r.conflict||!same(r.remote.value,r.draft)))throw new Error('Unsynchronised edits retained; cannot clear the vault');
    await new Promise<void>((resolve,reject)=>{
      const tx=this.db.transaction(['meta','records'],'readwrite'),meta=tx.objectStore('meta'),records=tx.objectStore('records');
      let problem='Vault changed; local data retained';
      const check=meta.get('vault');
      check.onsuccess=()=>{
        const value=check.result as Metadata|undefined;
        if(!value||!new Uint8Array(value.salt).every((v,i)=>v===new Uint8Array(this.metadata.salt)[i])){tx.abort();return;}
        const cursor=records.openCursor();let count=0;
        cursor.onsuccess=()=>{
          const row=cursor.result;
          if(row){
            if(stamps.get(String(row.key))!==(row.value as Envelope).stamp){tx.abort();return;}
            count++;row.continue();return;
          }
          if(count!==stamps.size){tx.abort();return;}
          records.clear();meta.clear();problem='';
        };
      };
      tx.oncomplete=()=>resolve();tx.onabort=()=>reject(new Error(problem||'Vault clear aborted'));tx.onerror=()=>reject(tx.error);
    });
  }
}
