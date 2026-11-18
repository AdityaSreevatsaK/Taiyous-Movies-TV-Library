import { describe, expect, it } from 'vitest';
import { entries } from '../data/catalogue';
import { catalogueGenres, filterCatalogue } from './filters';
import { setMovieWatched } from './progress';
import { mediaKey } from './types';
const movie = entries.find(e => e.kind === 'movie');
if (!movie || movie.kind !== 'movie') throw new Error('Missing synthetic film');
describe('catalogue filters', () => {
  it('searches aliases, titles, and genres without network I/O', () => {
    expect(filterCatalogue(entries, {}, { query: 'Cartographers' }).map(e => e.id)).toEqual(['tv-mapmakers']);
    expect(filterCatalogue(entries, {}, { genre: 'mYsTeRy', kind: 'movie' }).every(e => e.kind === 'movie')).toBe(true);
    expect(filterCatalogue(entries, {}, { query: 'not a real entry' })).toEqual([]);
  });
  it('handles same-title movies and TV distinctly', () => {
    const both = filterCatalogue(entries, {}, { query: 'The Glass Garden' });
    expect(both.map(e => e.kind)).toEqual(['movie', 'tv']);
    expect(filterCatalogue(entries, {}, { query: 'The Glass Garden', kind: 'tv' })).toHaveLength(1);
  });
  it('defaults unknown progress to planned and filters completed only when explicitly marked', () => {
    expect(filterCatalogue(entries, {}, { status: 'completed' })).toHaveLength(0);
    const p = setMovieWatched(movie, undefined, true, '2026-11-18T12:00:00.000Z');
    expect(filterCatalogue(entries, { [mediaKey(movie.kind, movie.id)]: p }, { status: 'completed' })).toEqual([movie]);
  });
  it('returns sorted distinct genres and never mutates source', () => {
    expect(catalogueGenres(entries)).toContain('Science Fiction');
    expect(catalogueGenres(entries)).toEqual([...catalogueGenres(entries)].sort((a,b) => a.localeCompare(b)));
    expect(entries).toHaveLength(7);
  });
});
