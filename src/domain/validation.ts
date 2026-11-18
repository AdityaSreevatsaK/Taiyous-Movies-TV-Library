import type {
  ArtworkProvenance, CatalogueDocument, MovieEntry, MovieProgress, ProgressDocument,
  ProviderSourceId, TelevisionEntry, TelevisionEpisode, TelevisionProgress, TelevisionSeason, VideoEntry, VideoProgress,
} from './types';
import { mediaKey } from './types';

export class DocumentValidationError extends Error {
  constructor(message: string) { super(message); this.name = 'DocumentValidationError'; }
}
const fail = (path: string, problem: string): never => { throw new DocumentValidationError(`${path}: ${problem}`); };
const record = (v: unknown, path: string): Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : fail(path, 'expected object');
const keys = (obj: Record<string, unknown>, allowed: readonly string[], path: string): void => {
  for (const key of Object.keys(obj)) if (!allowed.includes(key)) fail(path, `unknown field ${key}`);
};
const string = (v: unknown, path: string, max = 200): string =>
  typeof v === 'string' && v.length > 0 && v.length <= max && v.trim() === v ? v : fail(path, 'invalid string');
const id = (v: unknown, path: string): string => {
  const s = string(v, path, 100);
  return /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{1,99}$/.test(s) ? s : fail(path, 'invalid opaque ID');
};
const integer = (v: unknown, path: string, low: number, high: number): number =>
  typeof v === 'number' && Number.isInteger(v) && v >= low && v <= high ? v : fail(path, 'invalid number');
const array = (v: unknown, path: string, max: number): unknown[] =>
  Array.isArray(v) && v.length <= max ? v : fail(path, 'expected bounded array');
const unique = (values: readonly string[], path: string): void => {
  if (new Set(values).size !== values.length) fail(path, 'duplicate ID/value');
};
const strings = (v: unknown, path: string, max: number): string[] => {
  const result = array(v, path, max).map((s, i) => string(s, `${path}[${i}]`, 120));
  unique(result, path);
  return result;
};
const iso = (v: unknown, path: string): string => {
  const s = string(v, path, 40);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(s) ||
      !Number.isFinite(Date.parse(s))) fail(path, 'invalid UTC timestamp');
  return s;
};
const date = (v: unknown, path: string): string => {
  const s = string(v, path, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || new Date(s).toISOString().slice(0, 10) !== s)
    fail(path, 'invalid date');
  return s;
};
const baseKeys = ['id','title','aliases','genres','releaseYear','synopsis','sourceIds','artwork'];
function base(v: Record<string, unknown>, path: string) {
  const aliases = strings(v.aliases, `${path}.aliases`, 25);
  const genres = strings(v.genres, `${path}.genres`, 25);
  const sourceIds: ProviderSourceId[] | undefined = v.sourceIds === undefined ? undefined :
    array(v.sourceIds, `${path}.sourceIds`, 20).map((item, i) => {
      const p = `${path}.sourceIds[${i}]`; const o = record(item, p);
      keys(o, ['provider','id'], p);
      return { provider: string(o.provider, p+'.provider', 80), id: string(o.id, p+'.id', 120) };
    });
  if (sourceIds) unique(sourceIds.map(x => x.provider+':'+x.id), path+'.sourceIds');
  const artwork: ArtworkProvenance[] | undefined = v.artwork === undefined ? undefined :
    array(v.artwork, `${path}.artwork`, 4).map((item, i) => {
      const p = `${path}.artwork[${i}]`; const o = record(item, p);
      keys(o, ['url','provider','attribution','licence'], p);
      const url = string(o.url, p+'.url', 1024);
      if (!/^https:\/\/[^\s/#?]+(?:[/?#][^\s]*)?$/.test(url) || /[<>"']/.test(url))
        fail(p+'.url', 'expected an HTTPS artwork URL');
      return {
        url, provider: string(o.provider, p+'.provider', 80),
        ...(o.attribution === undefined ? {} : { attribution: string(o.attribution, p+'.attribution', 300) }),
        ...(o.licence === undefined ? {} : { licence: string(o.licence, p+'.licence', 200) }),
      };
    });
  return {
    id: id(v.id, path+'.id'),
    title: string(v.title, path+'.title'),
    aliases, genres,
    ...(v.releaseYear === undefined ? {} : { releaseYear: integer(v.releaseYear, path+'.releaseYear', 1870, 2200) }),
    ...(v.synopsis === undefined ? {} : { synopsis: string(v.synopsis, path+'.synopsis', 2000) }),
    ...(sourceIds === undefined ? {} : { sourceIds }),
    ...(artwork === undefined ? {} : { artwork }),
  };
}
function parseEntry(value: unknown, path: string): VideoEntry {
  const o = record(value, path);
  if (o.kind === 'movie') {
    keys(o, [...baseKeys,'kind','runtimeMinutes'], path);
    const movie: MovieEntry = {
      kind: 'movie', ...base(o, path),
      ...(o.runtimeMinutes === undefined ? {} : { runtimeMinutes: integer(o.runtimeMinutes, path+'.runtimeMinutes', 1, 1000) }),
    };
    return movie;
  }
  if (o.kind !== 'tv') fail(path+'.kind', 'expected movie or tv');
  keys(o, [...baseKeys,'kind','seasons'], path);
  const seasons: TelevisionSeason[] = array(o.seasons, path+'.seasons', 50).map((value, i) => {
    const p = `${path}.seasons[${i}]`; const s = record(value, p);
    keys(s, ['id','title','isSpecial','episodes'], p);
    const episodes: TelevisionEpisode[] = array(s.episodes, p+'.episodes', 300).map((item, j) => {
      const q = `${p}.episodes[${j}]`; const ep = record(item, q);
      keys(ep, ['id','title','sequence','runtimeMinutes'], q);
      return {
        id: id(ep.id, q+'.id'), title: string(ep.title, q+'.title'),
        sequence: integer(ep.sequence, q+'.sequence', 0, 100000),
        ...(ep.runtimeMinutes === undefined ? {} : { runtimeMinutes: integer(ep.runtimeMinutes, q+'.runtimeMinutes', 1, 1000) }),
      };
    });
    unique(episodes.map(e => e.id), p+'.episodes');
    return {
      id: id(s.id, p+'.id'), title: string(s.title, p+'.title'),
      ...(s.isSpecial === undefined ? {} : { isSpecial: s.isSpecial === true ? true :
        s.isSpecial === false ? false : fail(p+'.isSpecial', 'expected boolean') }),
      episodes,
    };
  });
  unique(seasons.map(s => s.id), path+'.seasons');
  unique(seasons.flatMap(s => s.episodes.map(e => e.id)), path+'.episodes');
  const tv: TelevisionEntry = { kind: 'tv', ...base(o, path), seasons };
  return tv;
}
function parseProgress(value: unknown, path: string): VideoProgress {
  const o = record(value, path);
  const mediaId = id(o.mediaId, path+'.mediaId');
  const updatedAt = iso(o.updatedAt, path+'.updatedAt');
  if (o.kind === 'movie') {
    keys(o, ['kind','mediaId','watched','status','watchDates','updatedAt'], path);
    const watched = o.watched;
    if (typeof watched !== 'boolean') fail(path+'.watched', 'expected boolean');
    if (!['planned','completed','dropped'].includes(String(o.status))) fail(path+'.status', 'invalid movie status');
    if (watched !== (o.status === 'completed')) fail(path, 'movie watched/status mismatch');
    const watchDates = o.watchDates === undefined ? undefined :
      array(o.watchDates, path+'.watchDates', 100).map((v,i) => date(v, `${path}.watchDates[${i}]`));
    if (watchDates) unique(watchDates, path+'.watchDates');
    if (!watched && watchDates?.length) fail(path, 'unwatched movie cannot have watch dates');
    const movie: MovieProgress = { kind: 'movie', mediaId, watched: watched as boolean, status: o.status as MovieProgress['status'],
      ...(watchDates === undefined ? {} : { watchDates }), updatedAt };
    return movie;
  }
  if (o.kind !== 'tv') fail(path+'.kind', 'expected movie or tv');
  keys(o, ['kind','mediaId','watchedEpisodeIds','status','updatedAt'], path);
  if (!['planned','watching','completed','paused','dropped'].includes(String(o.status)))
    fail(path+'.status', 'invalid TV status');
  const tv: TelevisionProgress = {
    kind: 'tv', mediaId, watchedEpisodeIds: array(o.watchedEpisodeIds, path+'.watchedEpisodeIds', 20000)
      .map((value,i) => id(value, `${path}.watchedEpisodeIds[${i}]`)),
    status: o.status as TelevisionProgress['status'], updatedAt,
  };
  unique(tv.watchedEpisodeIds, path+'.watchedEpisodeIds');
  return tv;
}
function parseJson(input: string): unknown {
  if (input.length > 2_000_000) fail('$', 'document exceeds 2 MB character limit');
  try { return JSON.parse(input) as unknown; }
  catch { return fail('$', 'invalid JSON'); }
}
export function parseCatalogueDocument(input: string | unknown): CatalogueDocument {
  const o = record(typeof input === 'string' ? parseJson(input) : input, '$');
  keys(o, ['schemaVersion','entries'], '$');
  if (o.schemaVersion !== 1) fail('$.schemaVersion', 'unsupported schema version');
  const entries = array(o.entries, '$.entries', 1000).map((e, i) => parseEntry(e, `$.entries[${i}]`));
  unique(entries.map(e => mediaKey(e.kind, e.id)), '$.entries');
  return { schemaVersion: 1, entries };
}
export function parseProgressDocument(input: string | unknown): ProgressDocument {
  const o = record(typeof input === 'string' ? parseJson(input) : input, '$');
  keys(o, ['schemaVersion','progress'], '$');
  if (o.schemaVersion !== 1) fail('$.schemaVersion', 'unsupported schema version');
  const progress = array(o.progress, '$.progress', 1000).map((p, i) => parseProgress(p, `$.progress[${i}]`));
  unique(progress.map(p => mediaKey(p.kind, p.mediaId)), '$.progress');
  return { schemaVersion: 1, progress };
}
export function serializeCatalogueDocument(entries: readonly VideoEntry[]): string {
  return JSON.stringify(parseCatalogueDocument({ schemaVersion: 1, entries }));
}
export function serializeProgressDocument(progress: readonly VideoProgress[]): string {
  return JSON.stringify(parseProgressDocument({ schemaVersion: 1, progress }));
}
