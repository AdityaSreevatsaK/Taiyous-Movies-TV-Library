import { describe, expect, it } from 'vitest';
import { entries } from '../data/catalogue';
import { getProgress, setEpisodeWatched, setMovieStatus, setMovieWatched, setTelevisionStatus, televisionCounts, setSeasonWatched } from './progress';
import { mediaKey } from './types';
const at = '2026-11-18T12:00:00.000Z';
const film = entries.find((e) => e.kind === 'movie' && e.id === 'movie-glass');
const show = entries.find((e) => e.kind === 'tv' && e.id === 'tv-glass');
if (!film || film.kind !== 'movie' || !show || show.kind !== 'tv') throw new Error('Missing synthetic fixture');

describe('film transitions', () => {
  it('starts unwatched, marks watched, stores date, reverses cleanly', () => {
    const a = setMovieWatched(film, undefined, true, at);
    expect(a).toMatchObject({ kind: 'movie', mediaId: film.id, watched: true, status: 'completed', watchDates: ['2026-11-18'] });
    const b = setMovieWatched(film, a, false, at);
    expect(b).toMatchObject({ watched: false, status: 'planned' });
    expect(b.watchDates).toBeUndefined();
    expect(a.watched).toBe(true);
  });
  it('is idempotent and cannot mix film identities', () => {
    const p = setMovieWatched(film, undefined, false, at);
    expect(setMovieWatched(film, p, false, at)).toBe(p);
    expect(() => setMovieWatched({ ...film, id: 'another-film' }, p, true, at)).toThrow();
  });
  it('treats dropping a film differently from completion', () => {
    const watched = setMovieWatched(film, undefined, true, at);
    const dropped = setMovieStatus(film, watched, 'dropped', at);
    expect(dropped).toMatchObject({ watched: false, status: 'dropped' });
    expect(dropped.watchDates).toBeUndefined();
  });
});
describe('TV transitions', () => {
  it('marks and unmarks a regular episode and never completes a series implicitly', () => {
    const first = setEpisodeWatched(show, undefined, 'glass-s1-e1', true, at);
    expect(first).toMatchObject({ watchedEpisodeIds: ['glass-s1-e1'], status: 'watching' });
    const again = setEpisodeWatched(show, first, 'glass-s1-e1', true, at);
    expect(again).toBe(first);
    const removed = setEpisodeWatched(show, first, 'glass-s1-e1', false, at);
    expect(removed.watchedEpisodeIds).toEqual([]);
    expect(first.watchedEpisodeIds).toEqual(['glass-s1-e1']);
    expect(televisionCounts(show, removed).completionExplicit).toBe(false);
  });
  it('includes specials, counts only known IDs, and preserves stale IDs separately', () => {
    const a = setEpisodeWatched(show, undefined, 'glass-special-1', true, at);
    const b = { ...a, watchedEpisodeIds: [...a.watchedEpisodeIds, 'episode-removed'] };
    expect(televisionCounts(show, b)).toMatchObject({
      watchedKnown: 1, totalKnown: 4, specialsWatched: 1, unknownWatchedIds: ['episode-removed'], allListedWatched: false,
    });
  });
  it('does not infer completed from an entirely watched catalogue', () => {
    let p = setEpisodeWatched(show, undefined, 'glass-s1-e1', true, at);
    for (const id of ['glass-s1-e2','glass-s1-e3','glass-special-1']) {
      p = setEpisodeWatched(show, p, id, true, at);
    }
    expect(televisionCounts(show, p)).toMatchObject({ allListedWatched: true, completionExplicit: false });
    p = setTelevisionStatus(show, p, 'completed', at);
    expect(televisionCounts(show, p).completionExplicit).toBe(true);
    expect(p.watchedEpisodeIds).toHaveLength(4);
  });
  it('does not treat an empty season list as completed', () => {
    const empty = { ...show, seasons: [] };
    expect(televisionCounts(empty)).toMatchObject({ totalKnown: 0, allListedWatched: false });
  });
  it('rejects an unknown episode or progress for the wrong show', () => {
    expect(() => setEpisodeWatched(show, undefined, 'wrong', true, at)).toThrow('Unknown episode');
    const p = setEpisodeWatched(show, undefined, 'glass-s1-e1', true, at);
    expect(() => setTelevisionStatus({ ...show, id: 'different-tv' }, p, 'paused', at)).toThrow();
  });
});
describe('identity', () => {
  it('keeps movie and TV entries separate even when titles collide', () => {
    expect(film.title).toBe(show.title);
    const movieProgress = setMovieWatched(film, undefined, true, at);
    const progress = { [mediaKey('movie', film.id)]: movieProgress };
    expect(getProgress(film, progress)).toEqual(movieProgress);
    expect(getProgress(show, progress)).toBeUndefined();
  });
  it('does not return a cross-kind progress record for the same local ID', () => {
    const progress = { [mediaKey('tv', show.id)]: setMovieWatched(film, undefined, true, at) };
    expect(getProgress(show, progress)).toBeUndefined();
  });
});

it('marks only a selected season, preserves unknown IDs and does not infer completion',()=>{
 const season=show.seasons[0]!;
 const previous={kind:'tv' as const,mediaId:show.id,status:'planned' as const,watchedEpisodeIds:['unknown-episode'],updatedAt:at};
 const next=setSeasonWatched(show,previous,season.id,at);
 expect(next.watchedEpisodeIds).toEqual(['unknown-episode',...season.episodes.map(e=>e.id)]);
 expect(next.status).toBe('watching');expect(previous.watchedEpisodeIds).toEqual(['unknown-episode']);
 expect(setSeasonWatched(show,next,season.id,at)).toBe(next);
 expect(()=>setSeasonWatched(show,previous,'unknown-season',at)).toThrow();
});
