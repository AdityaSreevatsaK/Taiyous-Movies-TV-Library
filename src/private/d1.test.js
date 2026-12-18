import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { D1Records } from './d1';
import { newPersonalRecord, recordKey } from './records';
function database() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../../migrations/0001_private_records.sql', import.meta.url),'utf8'));
  const db = {prepare(sql) { return {bind(...values) {return {async first() {return sqlite.prepare(sql).get(...values) ?? null;},async all(){return {results:sqlite.prepare(sql).all(...values)};}};}};}};
  return {db,sqlite};
}
const record = newPersonalRecord({kind:'movie',id:'movie-01',title:'Synthetic test film',aliases:[],genres:[]});
const key = recordKey(record);
const op = {id:'operation-00000001',key,baseRevision:0,value:record};
describe('D1 SQL contract (local SQLite)', () => {
  it('isolates owners, atomically compares revisions and makes the most recent operation retry-safe', async () => {
    const {db,sqlite} = database();
    try {
      const a = new D1Records(db,'owner-a');
      const b = new D1Records(db,'owner-b');
      expect((await a.read(key)).revision).toBe(0);
      const first = await a.write(op);
      expect(first.status).toBe('applied');
      expect(await a.write(op)).toEqual(first);
      expect((await b.read(key)).value).toBeNull();
      const next = {...op,id:'operation-00000002',baseRevision:1,value:{...record,annotations:{...record.annotations,rating:8}}};
      expect((await a.write(next)).remote.revision).toBe(2);
      expect((await a.write({...next,id:'operation-00000003'})).status).toBe('conflict');
      expect((await a.write(op)).status).toBe('conflict');
      const tombstone = await a.write({...op,id:'operation-00000004',baseRevision:2,value:null});
      expect(tombstone.remote).toEqual({key,revision:3,value:null});
      expect((await a.write(op)).status).toBe('conflict');
      expect((await b.write(op)).status).toBe('applied');
    } finally {sqlite.close();}
  });
});

describe('synthetic database recovery',()=>{
  it('restores a SQL snapshot including tombstones and owner isolation',async()=>{
    const source=database(),target=database();
    try{
      const owner=new D1Records(source.db,'owner-a');
      await owner.write(op);
      await owner.write({...op,id:'operation-00000002',baseRevision:1,value:null});
      await new D1Records(source.db,'owner-b').write(op);
      const rows=source.sqlite.prepare('SELECT owner_subject,media_key,revision,value_json,last_operation FROM private_records ORDER BY owner_subject,media_key').all();
      const insert=target.sqlite.prepare('INSERT INTO private_records(owner_subject,media_key,revision,value_json,last_operation) VALUES(?,?,?,?,?)');
      target.sqlite.exec('BEGIN');
      for(const row of rows)insert.run(row.owner_subject,row.media_key,row.revision,row.value_json,row.last_operation);
      target.sqlite.exec('COMMIT');
      const recovered=new D1Records(target.db,'owner-a');
      expect(await recovered.read(key)).toEqual({key,revision:2,value:null});
      expect((await recovered.write(op)).status).toBe('conflict');
      expect((await new D1Records(target.db,'owner-b').read(key)).value).toEqual(record);
    }finally{source.sqlite.close();target.sqlite.close();}
  });
});

describe('compact catalogue pagination',()=>{
  it('reads 195 small records in two pages, retains tombstones and isolates owners',async()=>{
    const {db,sqlite}=database();
    try{
      const insert=sqlite.prepare('INSERT INTO private_records(owner_subject,media_key,revision,value_json,last_operation) VALUES(?,?,?,?,?)');
      for(let i=0;i<195;i++){
        const id='synthetic-'+String(i).padStart(3,'0'),key='movie:'+id;
        const value={...record,entry:{...record.entry,id},progress:{...record.progress,mediaId:id}};
        insert.run('owner-a',key,i===50?2:1,i===50?null:JSON.stringify(value),'synthetic-operation');
      }
      insert.run('owner-b','movie:foreign',1,null,'synthetic-operation');
      const owner=new D1Records(db,'owner-a');
      const first=await owner.listPage();expect(first.records).toHaveLength(100);expect(first.next).toBe('movie:synthetic-099');
      const second=await owner.listPage(first.next);expect(second.records).toHaveLength(95);expect(second.next).toBeNull();
      const all=[...first.records,...second.records];expect(new Set(all.map(r=>r.key)).size).toBe(195);
      expect(all[50]).toEqual({key:'movie:synthetic-050',revision:2,value:null});
      expect((await owner.list()).length).toBe(20);
      expect((await new D1Records(db,'owner-b').listPage()).records).toEqual([{key:'movie:foreign',revision:1,value:null}]);
    }finally{sqlite.close();}
  });
  it('continues after the byte budget rather than truncating large records',async()=>{
    const {db,sqlite}=database();
    try{
      const insert=sqlite.prepare('INSERT INTO private_records(owner_subject,media_key,revision,value_json,last_operation) VALUES(?,?,?,?,?)');
      for(let i=0;i<80;i++){
        const id='large-'+String(i).padStart(3,'0');
        const value={...record,entry:{...record.entry,id},progress:{...record.progress,mediaId:id},annotations:{...record.annotations,notes:'界'.repeat(10000)}};
        insert.run('owner-a','movie:'+id,1,JSON.stringify(value),'synthetic-operation');
      }
      const owner=new D1Records(db,'owner-a'),first=await owner.listPage();
      expect(first.records.length).toBeLessThan(80);expect(first.records.length).toBeGreaterThan(0);expect(first.next).toBeTruthy();
      const second=await owner.listPage(first.next);
      expect(second.next).toBeNull();expect(first.records.length+second.records.length).toBe(80);
      for(const page of [first,second])expect(new TextEncoder().encode(JSON.stringify(page)).length).toBeLessThan(2000000);
    }finally{sqlite.close();}
  });
});
