import type { VideoEntry, VideoProgress, WatchStatus } from './types';
import { searchCatalogue } from './search';
import { getProgress } from './progress';

export type KindFilter = 'all' | VideoEntry['kind'];
export type StatusFilter = 'all' | WatchStatus;

export function filterCatalogue(
  entries: readonly VideoEntry[], progress: Readonly<Record<string, VideoProgress>>,
  options: { query?: string; kind?: KindFilter; genre?: string; status?: StatusFilter },
): VideoEntry[] {
  return searchCatalogue(entries, options.query ?? '').filter(entry => {
    if (options.kind && options.kind !== 'all' && entry.kind !== options.kind) return false;
    if (options.genre && options.genre !== 'all' &&
        !entry.genres.some(g => g.toLocaleLowerCase() === options.genre?.toLocaleLowerCase())) return false;
    const status = getProgress(entry, progress)?.status ?? 'planned';
    return !options.status || options.status === 'all' || status === options.status;
  });
}

export function catalogueGenres(entries: readonly VideoEntry[]): string[] {
  return [...new Set(entries.flatMap(entry => entry.genres))].sort((a, b) => a.localeCompare(b));
}
