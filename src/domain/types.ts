/** Films and television series have distinct progress semantics. */
export type WatchStatus = 'planned' | 'watching' | 'completed' | 'paused' | 'dropped';
export interface MovieEntry {
  kind: 'movie';
  id: string;
  title: string;
  aliases: string[];
  genres: string[];
  releaseYear?: number;
  runtimeMinutes?: number;
}
export interface TelevisionEpisode {
  id: string;
  title: string;
  sequence: number;
  runtimeMinutes?: number;
}
export interface TelevisionSeason {
  id: string;
  title: string;
  episodes: TelevisionEpisode[];
}
export interface TelevisionEntry {
  kind: 'tv';
  id: string;
  title: string;
  aliases: string[];
  genres: string[];
  seasons: TelevisionSeason[];
}
export type VideoEntry = MovieEntry | TelevisionEntry;
export interface MovieProgress {
  kind: 'movie';
  mediaId: string;
  watched: boolean;
  status: WatchStatus;
  updatedAt: string;
}
export interface TelevisionProgress {
  kind: 'tv';
  mediaId: string;
  watchedEpisodeIds: string[];
  status: WatchStatus;
  updatedAt: string;
}
export type VideoProgress = MovieProgress | TelevisionProgress;
