import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { D1Records } from './d1';
import { newPersonalRecord, recordKey } from './records';
function database() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../../migrations/0001_private_records.sql', import.meta.url),'utf8'));
  const db = {prepare(sql) { return {bind(...values) {return {async first() {return sqlite.prepare(sql).get(...values) ?? null;}};}};}};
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
