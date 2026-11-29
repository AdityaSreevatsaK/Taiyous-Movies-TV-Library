import { parsePersonalRecord, recordKey, type PersonalRecord } from './records';

export interface RemoteRecord { key: string; revision: number; value: PersonalRecord | null }
export interface WriteOperation { id: string; key: string; baseRevision: number; value: PersonalRecord | null }
export interface LocalRecord {
  remote: RemoteRecord;
  draft: PersonalRecord | null;
  pending: WriteOperation | null;
  conflict: RemoteRecord | null;
}
export type WriteResult = {status: 'applied' | 'conflict'; remote: RemoteRecord};
export const same = (a: PersonalRecord | null, b: PersonalRecord | null) => JSON.stringify(a) === JSON.stringify(b);
export function checkedValue(key: string, value: unknown): PersonalRecord | null {
  if (value === null) return null;
  const r = parsePersonalRecord(value);
  if (recordKey(r) !== key) throw new Error('Record identity mismatch');
  return r;
}
export function parseRemote(input: unknown): RemoteRecord {
  if (!input || typeof input !== 'object') throw new Error('Invalid remote record');
  const r = input as RemoteRecord;
  if (typeof r.key !== 'string' || !/^(movie|tv):[a-zA-Z0-9][a-zA-Z0-9_.:-]{1,99}$/.test(r.key) || !Number.isSafeInteger(r.revision) || r.revision < 0 || (r.revision === 0 && r.value !== null)) throw new Error('Invalid remote identity/revision');
  return {key: r.key, revision: r.revision, value: checkedValue(r.key, r.value)};
}
export function fromRemote(remote: RemoteRecord): LocalRecord {
  remote = parseRemote(remote);
  return {remote, draft: remote.value, pending: null, conflict: null};
}
export function edit(local: LocalRecord, value: PersonalRecord | null): LocalRecord {
  return {...local, draft: checkedValue(local.remote.key, value)};
}
export function beginWrite(local: LocalRecord, id: string): LocalRecord {
  if (local.conflict || local.pending || same(local.remote.value, local.draft)) return local;
  if (!/^[a-zA-Z0-9-]{16,100}$/.test(id)) throw new Error('Invalid operation ID');
  return {...local, pending: {id, key: local.remote.key, baseRevision: local.remote.revision, value: local.draft}};
}
export function finishWrite(local: LocalRecord, id: string, result: WriteResult): LocalRecord {
  if (local.pending?.id !== id) return local; // late response cannot replace a newer state
  const remote = parseRemote(result.remote);
  if (remote.key !== local.remote.key || remote.revision < local.remote.revision) throw new Error('Invalid write response');
  if (result.status === 'conflict') return {...local, pending: null, conflict: remote};
  if (result.status !== 'applied' || remote.revision !== local.pending.baseRevision + 1 || !same(remote.value, local.pending.value)) throw new Error('Unexpected acknowledgement');
  // Keep edits made while the operation was in flight.
  return {...local, remote, pending: null, conflict: null};
}
export function receiveRemote(local: LocalRecord, input: RemoteRecord): LocalRecord {
  const remote = parseRemote(input);
  if (remote.key !== local.remote.key) throw new Error('Remote key mismatch');
  if (remote.revision <= local.remote.revision || local.pending || (local.conflict && remote.revision <= local.conflict.revision)) return local;
  if (local.conflict || !same(local.remote.value, local.draft)) return {...local, conflict: remote};
  return fromRemote(remote);
}
export function resolveConflict(local: LocalRecord, choice: 'local' | 'remote'): LocalRecord {
  if (!local.conflict) return local;
  const next = fromRemote(local.conflict);
  return choice === 'local' ? edit(next, local.draft) : next;
}
