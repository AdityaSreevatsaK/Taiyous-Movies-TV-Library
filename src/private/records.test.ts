import { describe, expect, it } from 'vitest';
import { newPersonalRecord, parsePersonalRecord, recordViewing, changeProgress, exportLibrary, importLibrary, recordKey } from './records';
import { beginWrite, edit, finishWrite, fromRemote, receiveRemote, resolveConflict } from './sync';
const entry = {kind:'movie' as const,id:'film-01',title:'Fictional film',aliases:[],genres:[]};
const a = newPersonalRecord(entry);
const key = recordKey(a);
const b = {...a, annotations: {...a.annotations,rating: 8}};
const c = {...a, annotations: {...a.annotations,rating: 9}};
const operation = 'operation-00000001';
describe('private records', () => {
  it('distinguishes unrated and rejects invalid ratings and movie season ratings', () => {
    expect(a.annotations.rating).toBeNull();
    expect(() => parsePersonalRecord({...a,annotations:{...a.annotations,rating:0}})).toThrow();
    expect(() => parsePersonalRecord({...a,annotations:{...a.annotations,seasonRatings:[{seasonId:'season-1',rating:8}]}})).toThrow();
  });
  it('preserves rewatches and unknown dates independently of progress', () => {
    const watched = recordViewing(recordViewing(a,{id:'event-01',date:'2026-11-28'}),{id:'event-02',date:null});
    expect(changeProgress(watched,a.progress).history).toHaveLength(2);
    expect(() => recordViewing(a,{id:'event-03',date:'2026-02-30'})).toThrow();
  });
  it('keeps equal-title film and TV identities separate and round-trips backups', () => {
    const tv = newPersonalRecord({...entry,kind:'tv',seasons:[]});
    expect(importLibrary(exportLibrary([a,tv]))).toEqual([a,tv]);
    expect(() => exportLibrary([a,a])).toThrow();
    expect(() => importLibrary('{"schemaVersion":3,"records":[]}')).toThrow();
  });
  it('rejects mismatched progress and duplicate history', () => {
    expect(() => parsePersonalRecord({...a,progress:{...a.progress,mediaId:'wrong-id'}})).toThrow();
    const event = {id:'event-01',date:null};
    expect(() => recordViewing(recordViewing(a,event),event)).toThrow();
  });
});
describe('offline synchronisation', () => {
  it('preserves edits made while a durable write is in flight', () => {
    let local = beginWrite(edit(fromRemote({key,revision:1,value:a}),b),operation);
    local = edit(local,c);
    expect(beginWrite(local,'operation-00000002').pending?.id).toBe(operation);
    local = finishWrite(local,operation,{status:'applied',remote:{key,revision:2,value:b}});
    expect(local.draft).toEqual(c);
    expect(beginWrite(local,'operation-00000002').pending?.baseRevision).toBe(2);
  });
  it('keeps both versions when two devices edit and requires explicit resolution', () => {
    const local = receiveRemote(edit(fromRemote({key,revision:1,value:a}),b),{key,revision:2,value:c});
    expect(local.conflict?.value).toEqual(c);
    expect(beginWrite(local,operation).pending).toBeNull();
    expect(resolveConflict(local,'remote').draft).toEqual(c);
    expect(beginWrite(resolveConflict(local,'local'),operation).pending?.baseRevision).toBe(2);
  });
  it('preserves remote deletion as a conflict and ignores stale replies', () => {
    const local = beginWrite(edit(fromRemote({key,revision:1,value:a}),b),operation);
    expect(finishWrite(local,'operation-00000099',{status:'applied',remote:{key,revision:2,value:b}})).toBe(local);
    const conflict = finishWrite(local,operation,{status:'conflict',remote:{key,revision:2,value:null}});
    expect(conflict.draft).toEqual(b);
    expect(resolveConflict(conflict,'remote').draft).toBeNull();
  });
});

it('preserves optional boolean rewatch through backups without changing legacy records',()=>{expect(a.annotations.rewatch??false).toBe(false);const marked=parsePersonalRecord({...a,annotations:{...a.annotations,rewatch:true}});expect(importLibrary(exportLibrary([marked]))[0]?.annotations.rewatch).toBe(true);expect(parsePersonalRecord({...marked,annotations:{...marked.annotations,rewatch:false}}).annotations.rewatch).toBe(false);expect(()=>parsePersonalRecord({...a,annotations:{...a.annotations,rewatch:'true'}})).toThrow();expect(marked.annotations.favourite).toBe(a.annotations.favourite);});
