import { type PersonalRecord } from './records';
import { beginWrite, edit, finishWrite, fromRemote, receiveRemote, resolveConflict, type LocalRecord, type RemoteRecord, type WriteOperation, type WriteResult } from './sync';

// No cache opens until the caller has authenticated the owner and opted this device in.
// A single read/write transaction per change serialises concurrent tabs.
export class OfflineLibrary {
  private constructor(private db: IDBDatabase) {}
  static async open(ownerSubject: string): Promise<OfflineLibrary> {
    if (!ownerSubject || ownerSubject.length > 200) throw new Error('Invalid owner subject');
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ownerSubject));
    const name = 'taiyou-screen-v2-' + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('records');
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('Close other library tabs'));
      req.onsuccess = () => resolve(req.result);
    });
    db.onversionchange = () => db.close();
    return new OfflineLibrary(db);
  }
  private update(key: string, apply: (existing: LocalRecord) => LocalRecord): Promise<LocalRecord> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('records','readwrite');
      const store = tx.objectStore('records');
      const req = store.get(key);
      let result: LocalRecord;
      let error: unknown;
      req.onsuccess = () => {
        try {
          result = apply((req.result as LocalRecord | undefined) ?? fromRemote({key, revision: 0, value: null}));
          store.put(result, key);
        } catch (e) { error = e; tx.abort(); }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(error ?? tx.error ?? new Error('Offline transaction aborted'));
      tx.onerror = () => reject(tx.error);
    });
  }
  list(): Promise<LocalRecord[]> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('records','readonly');
      const req = tx.objectStore('records').getAll();
      tx.oncomplete = () => resolve(req.result as LocalRecord[]);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }
  save(key: string, value: PersonalRecord | null) { return this.update(key, r => edit(r,value)); }
  receive(remote: RemoteRecord) { return this.update(remote.key, r => receiveRemote(r,remote)); }
  resolve(key: string, choice: 'local' | 'remote') { return this.update(key, r => resolveConflict(r,choice)); }
  async flush(key: string, write: (op: WriteOperation) => Promise<WriteResult>): Promise<LocalRecord> {
    const next = await this.update(key, r => beginWrite(r,crypto.randomUUID()));
    if (!next.pending) return next;
    const op = next.pending;
    const result = await write(op); // failure leaves durable pending operation for retry
    return this.update(key, r => finishWrite(r,op.id,result));
  }
  close() { this.db.close(); }
  // Call only after confirming that unsynchronised edits were exported or explicitly discarded.
  clear(): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('records','readwrite');
      tx.objectStore('records').clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }
}
