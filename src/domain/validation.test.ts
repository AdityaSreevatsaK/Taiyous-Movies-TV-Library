import { describe, expect, it } from 'vitest';
import { entries } from '../data/catalogue';
import {
  DocumentValidationError, parseCatalogueDocument, parseProgressDocument,
  serializeCatalogueDocument, serializeProgressDocument,
} from './validation';
import type { ProgressDocument } from './types';
const now = '2026-11-18T12:00:00.000Z';
const movie = { kind: 'movie', mediaId: 'media-01', watched: true, status: 'completed', watchDates: ['2026-11-18'], updatedAt: now };
const tv = { kind: 'tv', mediaId: 'media-01', watchedEpisodeIds: ['ep-01'], status: 'watching', updatedAt: now };
describe('versioned catalogue parser', () => {
  it('roundtrips all synthetic movies, seasons and specials', () => {
    expect(parseCatalogueDocument(serializeCatalogueDocument(entries)).entries).toEqual(entries);
    expect(parseCatalogueDocument({ schemaVersion: 1, entries }).entries).toHaveLength(7);
  });
  it('allows the same local ID in different media namespaces', () => {
    const pair = [{ kind: 'movie', id: 'shared-id', title: 'Example', aliases: [], genres: [] },
      { kind: 'tv', id: 'shared-id', title: 'Example', aliases: [], genres: [], seasons: [] }];
    expect(parseCatalogueDocument({ schemaVersion: 1, entries: pair }).entries).toHaveLength(2);
  });
  it('rejects duplicate identities even if their titles differ', () => {
    expect(() => parseCatalogueDocument({ schemaVersion: 1, entries: [entries[0], { ...entries[0], title: 'Different' }] }))
      .toThrow('duplicate');
  });
  it('rejects duplicate episode IDs across seasons', () => {
    const show = entries.find(e => e.kind === 'tv');
    if (!show || show.kind !== 'tv') throw new Error('Missing TV fixture');
    const duplicate = { ...show, seasons: [...show.seasons, { id: 'extra-season', title: 'Extra',
      episodes: [{ id: show.seasons[0]?.episodes[0]?.id, title: 'Duplicate', sequence: 1 }] }] };
    expect(() => parseCatalogueDocument({ schemaVersion: 1, entries: [duplicate] })).toThrow('duplicate');
  });
  it('rejects malformed input, oversized document, unknown fields and future schemas', () => {
    expect(() => parseCatalogueDocument('{')).toThrow(DocumentValidationError);
    expect(() => parseCatalogueDocument('a'.repeat(2_000_001))).toThrow('exceeds');
    expect(() => parseCatalogueDocument({ schemaVersion: 2, entries: [] })).toThrow('unsupported');
    expect(() => parseCatalogueDocument({ schemaVersion: 1, entries: [{ ...entries[0], unexpected: 'value' }] }))
      .toThrow('unknown field');
    expect(() => parseCatalogueDocument({ schemaVersion: 1, entries: [{ ...entries[0], id: '../unsafe' }] }))
      .toThrow('opaque ID');
  });
  it('refuses provider-local IDs used as unvalidated artwork and preserves source provenance', () => {
    const a = { ...entries[0], sourceIds: [{ provider: 'Example', id: '123' }],
      artwork: [{ provider: 'Example', url: 'https://example.com/image.png', attribution: 'Synthetic' }] };
    expect(parseCatalogueDocument({ schemaVersion: 1, entries: [a] }).entries[0]).toMatchObject(a);
    expect(() => parseCatalogueDocument({ schemaVersion: 1, entries: [{ ...a,
      artwork: [{ provider: 'Example', url: 'javascript:alert(1)' }] }] })).toThrow('HTTPS');
  });
  it('does not turn untrusted strings into executable markup', () => {
    const entry = { ...entries[0], title: '<img src=x onerror=alert(1)>' };
    const result = parseCatalogueDocument({ schemaVersion: 1, entries: [entry] });
    expect(result.entries[0]?.title).toBe(entry.title);
  });
});
describe('versioned progress parser', () => {
  it('roundtrips separate movie and series progress with the same provider-like ID', () => {
    const doc = { schemaVersion: 1, progress: [movie, tv] };
    const parsed = parseProgressDocument(doc);
    expect(parseProgressDocument(serializeProgressDocument(parsed.progress))).toEqual(parsed);
    expect(parsed.progress.map(p => p.kind)).toEqual(['movie', 'tv']);
  });
  it('rejects duplicate per-kind progress and duplicate episode IDs', () => {
    expect(() => parseProgressDocument({ schemaVersion: 1, progress: [movie, movie] })).toThrow('duplicate');
    expect(() => parseProgressDocument({ schemaVersion: 1, progress: [{ ...tv, watchedEpisodeIds: ['ep-01','ep-01'] }] }))
      .toThrow('duplicate');
  });
  it('rejects mismatched film watched/status state, bad timestamps and invalid dates', () => {
    expect(() => parseProgressDocument({ schemaVersion: 1, progress: [{ ...movie, watched: false }] }))
      .toThrow('mismatch');
    expect(() => parseProgressDocument({ schemaVersion: 1, progress: [{ ...movie, updatedAt: 'tomorrow' }] }))
      .toThrow('timestamp');
    expect(() => parseProgressDocument({ schemaVersion: 1, progress: [{ ...movie, watchDates: ['2026-02-30'] }] }))
      .toThrow();
  });
  it('fails closed on unknown schema versions, not by dropping new fields', () => {
    const future = { schemaVersion: 99, progress: [] };
    expect(() => parseProgressDocument(future)).toThrow('unsupported');
    const bad: ProgressDocument = { schemaVersion: 1, progress: [] };
    expect(parseProgressDocument(bad)).toEqual(bad);
  });
});
