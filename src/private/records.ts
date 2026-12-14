import {validLabel,tagKey} from './tags';
import { mediaKey, type VideoEntry, type VideoProgress } from '../domain/types';
import { parseCatalogueDocument, parseProgressDocument } from '../domain/validation';

export interface ViewingEvent { id: string; date: string | null; episodeId?: string }
export interface SeasonRating { seasonId: string; rating: number }
export interface PersonalRecord {
  schemaVersion: 2;
  entry: VideoEntry;
  progress: VideoProgress;
  annotations: { rating: number | null; seasonRatings: SeasonRating[]; notes: string; favourite: boolean; rewatch?: boolean; seriesCategory?: 'drama'|'tv'; collections?: string[]; personalTags?: string[] };
  history: ViewingEvent[];
}
const object = (value: unknown, fields: string[]): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected object');
  const o = value as Record<string, unknown>;
  if (Object.keys(o).some(k => !fields.includes(k))) throw new Error('Unexpected field');
  return o;
};
const opaque = (value: unknown): string => {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{1,99}$/.test(value)) throw new Error('Invalid ID');
  return value;
};
const rating = (value: unknown): number => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 10) throw new Error('Rating must be 1–10');
  return value;
};
const bounded = (value: unknown, limit: number): unknown[] => {
  if (!Array.isArray(value) || value.length > limit) throw new Error('Invalid array');
  return value;
};
const unique = (ids: string[]) => { if (new Set(ids).size !== ids.length) throw new Error('Duplicate ID'); };
export function viewingDate(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Invalid viewing date');
  const d = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(d.valueOf()) || d.toISOString().slice(0, 10) !== value) throw new Error('Invalid viewing date');
  return value;
}
export function localViewingDate(now = new Date()): string {
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
}
export function parsePersonalRecord(input: unknown): PersonalRecord {
  const o = object(input, ['schemaVersion','entry','progress','annotations','history']);
  if (o.schemaVersion !== 2) throw new Error('Unsupported private record version');
  const entry = parseCatalogueDocument({schemaVersion: 1, entries: [o.entry]}).entries[0]!;
  const progress = parseProgressDocument({schemaVersion: 1, progress: [o.progress]}).progress[0]!;
  if (mediaKey(entry.kind, entry.id) !== mediaKey(progress.kind, progress.mediaId)) throw new Error('Mismatched progress identity');
  const a = object(o.annotations, ['rating','seasonRatings','notes','favourite','rewatch','collections','personalTags','seriesCategory']);
  if (typeof a.notes !== 'string' || a.notes.length > 10000 || typeof a.favourite !== 'boolean') throw new Error('Invalid annotations');
  if(a.rewatch!==undefined&&typeof a.rewatch!=='boolean')throw new Error('Invalid rewatch flag');
  if(a.seriesCategory!==undefined&&(entry.kind!=='tv'||(a.seriesCategory!=='drama'&&a.seriesCategory!=='tv')))throw new Error('Invalid series category');
  const seasonRatings = bounded(a.seasonRatings, 100).map(value => {
    const s = object(value, ['seasonId','rating']);
    return {seasonId: opaque(s.seasonId), rating: rating(s.rating)};
  });
  unique(seasonRatings.map(s => s.seasonId));
  // Omitted TV seasons/episodes may return on provider refresh; preserve their personal records.
  if (entry.kind === 'movie' && seasonRatings.length) throw new Error('Movie cannot have season ratings');
  const collections = a.collections === undefined ? undefined : bounded(a.collections, 30).map(v => {
    if(typeof v !== 'string' || !v.trim() || v !== v.trim() || v.length > 80 || /[\u0000-\u001f\u007f]/.test(v)) throw new Error('Invalid collection name');
    return v;
  });
  if(collections) unique(collections.map(v=>v.normalize('NFKC').toLowerCase()));
  const personalTags=a.personalTags===undefined?undefined:bounded(a.personalTags,50).map(v=>{if(!validLabel(v))throw new Error('Invalid personal tag');return v;});
  if(personalTags)unique(personalTags.map(tagKey));
  const history = bounded(o.history, 10000).map(value => {
    const e = object(value, ['id','date','episodeId']);
    if (entry.kind === 'movie' && e.episodeId !== undefined) throw new Error('Movie cannot have episode history');
    return {id: opaque(e.id), date: viewingDate(e.date), ...(e.episodeId === undefined ? {} : {episodeId: opaque(e.episodeId)})};
  });
  unique(history.map(e => e.id));
  return {schemaVersion: 2, entry, progress, annotations: {rating: a.rating === null ? null : rating(a.rating), seasonRatings, notes: a.notes, favourite: a.favourite, ...(a.rewatch===undefined?{}:{rewatch:a.rewatch}), ...(a.seriesCategory===undefined?{}:{seriesCategory:a.seriesCategory}), ...(collections === undefined ? {} : {collections}), ...(personalTags===undefined?{}:{personalTags})}, history};
}
export const recordKey = (r: PersonalRecord): string => mediaKey(r.entry.kind, r.entry.id);
export function newPersonalRecord(entry: VideoEntry, now = new Date().toISOString()): PersonalRecord {
  const progress: VideoProgress = entry.kind === 'movie'
    ? {kind: 'movie', mediaId: entry.id, watched: false, status: 'planned', updatedAt: now}
    : {kind: 'tv', mediaId: entry.id, watchedEpisodeIds: [], status: 'planned', updatedAt: now};
  return parsePersonalRecord({schemaVersion: 2, entry, progress, annotations: {rating: null, seasonRatings: [], notes: '', favourite: false}, history: []});
}
export function recordViewing(record: PersonalRecord, event: ViewingEvent): PersonalRecord {
  return parsePersonalRecord({...record, history: [...record.history, event]});
}
export function changeProgress(record: PersonalRecord, progress: VideoProgress): PersonalRecord {
  // Current progress can be reversed without deleting historical viewing events.
  return parsePersonalRecord({...record, progress});
}
export function exportLibrary(records: PersonalRecord[]): string {
  const checked = records.map(parsePersonalRecord);
  unique(checked.map(recordKey));
  if (checked.length > 10000) throw new Error('Too many records');
  return JSON.stringify({schemaVersion: 2, records: checked});
}
export function importLibrary(input: string): PersonalRecord[] {
  if (input.length > 20_000_000) throw new Error('Backup too large');
  const o = object(JSON.parse(input), ['schemaVersion','records']);
  if (o.schemaVersion !== 2) throw new Error('Unsupported backup version');
  const records = bounded(o.records, 10000).map(parsePersonalRecord);
  unique(records.map(recordKey));
  return records;
}
