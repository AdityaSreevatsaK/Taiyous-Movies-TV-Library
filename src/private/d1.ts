import { checkedValue, parseRemote, type RemoteRecord, type WriteOperation, type WriteResult } from './sync';

// Structural subset of D1, so this adapter can be tested without Cloudflare credentials.
interface Statement {
  bind(...values: (string | number | null)[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{results: T[]}>;
}
export interface PrivateDatabase { prepare(sql: string): Statement }
interface Row { revision: number; value_json: string | null; last_operation: string }
const remote = (key: string, row: Row | null): RemoteRecord => parseRemote({
  key, revision: row?.revision ?? 0, value: row?.value_json == null ? null : JSON.parse(row.value_json)
});
export class D1Records {
  // ownerSubject must be supplied by verified server session, never a request body.
  constructor(private db: PrivateDatabase, private ownerSubject: string) {
    if (!ownerSubject || ownerSubject.length > 200) throw new Error('Invalid owner');
  }
  private async row(key: string): Promise<Row | null> {
    return this.db.prepare('SELECT revision, value_json, last_operation FROM private_records WHERE owner_subject = ? AND media_key = ?')
      .bind(this.ownerSubject,key).first<Row>();
  }
  async list(after = ''): Promise<RemoteRecord[]> {
    const page = await this.db.prepare('SELECT media_key, revision, value_json, last_operation FROM private_records WHERE owner_subject = ? AND media_key > ? ORDER BY media_key LIMIT 20')
      .bind(this.ownerSubject,after).all<Row & {media_key:string}>();
    return page.results.map(row => remote(row.media_key,row));
  }
  async read(key: string): Promise<RemoteRecord> { return remote(key,await this.row(key)); }
  async write(op: WriteOperation): Promise<WriteResult> {
    if (!/^[a-zA-Z0-9-]{16,100}$/.test(op.id) || !Number.isSafeInteger(op.baseRevision) || op.baseRevision < 0 || op.baseRevision >= Number.MAX_SAFE_INTEGER) throw new Error('Invalid operation');
    parseRemote({key: op.key, revision: 0, value: null});
    const value = checkedValue(op.key, op.value);
    const json = value === null ? null : JSON.stringify(value);
    if (json && new TextEncoder().encode(json).length > 500_000) throw new Error('Record too large');
    // Atomic compare-and-swap. INSERT for an absent record only with base 0; UPDATE only at the expected revision.
    const statement = op.baseRevision === 0
      ? this.db.prepare('INSERT INTO private_records (owner_subject, media_key, revision, value_json, last_operation) VALUES (?, ?, 1, ?, ?) ON CONFLICT(owner_subject, media_key) DO NOTHING RETURNING revision, value_json, last_operation').bind(this.ownerSubject,op.key,json,op.id)
      : this.db.prepare('UPDATE private_records SET revision = revision + 1, value_json = ?, last_operation = ? WHERE owner_subject = ? AND media_key = ? AND revision = ? AND last_operation <> ? RETURNING revision, value_json, last_operation').bind(json,op.id,this.ownerSubject,op.key,op.baseRevision,op.id);
    const changed = await statement.first<Row>();
    if (changed) return {status: 'applied', remote: remote(op.key,changed)};
    const current = await this.row(op.key);
    if (current?.last_operation === op.id && current.revision === op.baseRevision + 1 && current.value_json === json) return {status: 'applied', remote: remote(op.key,current)};
    // If a later edit superseded an acknowledgement, present a conflict, never replay blindly.
    return {status: 'conflict', remote: remote(op.key,current)};
  }
}
