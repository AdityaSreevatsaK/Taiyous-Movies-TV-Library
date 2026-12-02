import type {
  MovieEntry, MovieProgress, MovieStatus, TelevisionEntry, TelevisionProgress, TelevisionStatus,
  VideoEntry, VideoProgress,
} from './types';
import { mediaKey } from './types';

export function defaultMovieProgress(movie: MovieEntry, now: string): MovieProgress {
  return { kind: 'movie', mediaId: movie.id, watched: false, status: 'planned', updatedAt: now };
}

export function defaultTelevisionProgress(series: TelevisionEntry, now: string): TelevisionProgress {
  return { kind: 'tv', mediaId: series.id, watchedEpisodeIds: [], status: 'planned', updatedAt: now };
}

/** Toggling is reversible and never mutates the source object. */
export function setMovieWatched(
  movie: MovieEntry, previous: MovieProgress | undefined, watched: boolean, now: string, date = now.slice(0, 10),
): MovieProgress {
  const current = previous ?? defaultMovieProgress(movie, now);
  if (current.mediaId !== movie.id) throw new Error('Movie progress belongs to a different item');
  if (current.watched === watched) return current;
  return {
    kind: 'movie', mediaId: movie.id, watched,
    status: watched ? 'completed' : 'planned',
    ...(watched ? { watchDates: [...new Set([...(current.watchDates ?? []), date])] } : {}),
    updatedAt: now,
  };
}

export function setMovieStatus(
  movie: MovieEntry, previous: MovieProgress | undefined, status: MovieStatus, now: string,
): MovieProgress {
  const current = previous ?? defaultMovieProgress(movie, now);
  if (current.mediaId !== movie.id) throw new Error('Movie progress belongs to a different item');
  if (status === 'completed') {
    const watched = setMovieWatched(movie, current, true, now);
    return { ...watched, status, updatedAt: now };
  }
  return { kind: 'movie', mediaId: movie.id, watched: false, status, updatedAt: now };
}

export function knownEpisodeIds(series: TelevisionEntry): Set<string> {
  return new Set(series.seasons.flatMap(season => season.episodes.map(episode => episode.id)));
}

export function setEpisodeWatched(
  series: TelevisionEntry, previous: TelevisionProgress | undefined, episodeId: string,
  watched: boolean, now: string,
): TelevisionProgress {
  if (!knownEpisodeIds(series).has(episodeId)) throw new Error('Unknown episode ID');
  const current = previous ?? defaultTelevisionProgress(series, now);
  if (current.mediaId !== series.id) throw new Error('TV progress belongs to a different series');
  const old = new Set(current.watchedEpisodeIds);
  if (old.has(episodeId) === watched) return current;
  if (watched) old.add(episodeId);
  else old.delete(episodeId);
  return {
    kind: 'tv', mediaId: series.id,
    watchedEpisodeIds: [...old],
    status: watched && current.status === 'planned' ? 'watching' : current.status,
    updatedAt: now,
  };
}

export function setTelevisionStatus(
  series: TelevisionEntry, previous: TelevisionProgress | undefined, status: TelevisionStatus, now: string,
): TelevisionProgress {
  const current = previous ?? defaultTelevisionProgress(series, now);
  if (current.mediaId !== series.id) throw new Error('TV progress belongs to a different series');
  if (current.status === status) return current;
  return { ...current, status, updatedAt: now };
}

export function televisionCounts(series: TelevisionEntry, progress?: TelevisionProgress) {
  const known = knownEpisodeIds(series);
  const watched = new Set(progress?.watchedEpisodeIds ?? []);
  let specialsWatched = 0;
  for (const season of series.seasons) {
    if (season.isSpecial) specialsWatched += season.episodes.filter(e => watched.has(e.id)).length;
  }
  const watchedKnown = [...known].filter(id => watched.has(id)).length;
  return {
    totalKnown: known.size,
    watchedKnown,
    remainingKnown: known.size - watchedKnown,
    specialsWatched,
    unknownWatchedIds: [...watched].filter(id => !known.has(id)),
    allListedWatched: known.size > 0 && watchedKnown === known.size,
    /** This is explicitly selected by the person, not computed from completeness of the catalogue. */
    completionExplicit: progress?.status === 'completed',
  };
}

/** Media kind is part of the identity, including when numeric provider IDs coincide. */
export function getProgress(entry: VideoEntry, items: Readonly<Record<string, VideoProgress>>): VideoProgress | undefined {
  const candidate = items[mediaKey(entry.kind, entry.id)];
  return candidate?.kind === entry.kind && candidate.mediaId === entry.id ? candidate : undefined;
}

/** Explicitly mark known episodes in one season; retain other seasons and unknown IDs. */
export function setSeasonWatched(series:TelevisionEntry,previous:TelevisionProgress,seasonId:string,now:string):TelevisionProgress{
 if(previous.mediaId!==series.id)throw new Error('TV progress belongs to a different series');
 const season=series.seasons.find(s=>s.id===seasonId);if(!season)throw new Error('Unknown season ID');
 const watched=new Set(previous.watchedEpisodeIds);for(const ep of season.episodes)watched.add(ep.id);
 if(watched.size===previous.watchedEpisodeIds.length)return previous;
 return {...previous,watchedEpisodeIds:[...watched],status:previous.status==='planned'?'watching':previous.status,updatedAt:now};
}
