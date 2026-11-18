/** Local opaque IDs are never equal to provider source IDs or titles. */
export type MovieStatus = 'planned' | 'completed' | 'dropped';
export type TelevisionStatus = 'planned' | 'watching' | 'completed' | 'paused' | 'dropped';
export type WatchStatus = MovieStatus | TelevisionStatus;

export interface ProviderSourceId {
  provider: string;
  id: string;
}
export interface ArtworkProvenance {
  url: string;
  provider: string;
  attribution?: string;
  licence?: string;
}
export interface VideoBase {
  id: string;
  title: string;
  aliases: string[];
  genres: string[];
  releaseYear?: number;
  synopsis?: string;
  sourceIds?: ProviderSourceId[];
  artwork?: ArtworkProvenance[];
}
export interface MovieEntry extends VideoBase {
  kind: 'movie';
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
  /** Specials may be labelled as season zero by a provider, but IDs remain opaque. */
  isSpecial?: boolean;
  episodes: TelevisionEpisode[];
}
export interface TelevisionEntry extends VideoBase {
  kind: 'tv';
  seasons: TelevisionSeason[];
}
export type VideoEntry = MovieEntry | TelevisionEntry;

export interface MovieProgress {
  kind: 'movie';
  mediaId: string;
  watched: boolean;
  status: MovieStatus;
  watchDates?: string[];
  updatedAt: string;
}
export interface TelevisionProgress {
  kind: 'tv';
  mediaId: string;
  watchedEpisodeIds: string[];
  /** Completion is owner-controlled; first watched episode can move planned to watching. */
  status: TelevisionStatus;
  updatedAt: string;
}
export type VideoProgress = MovieProgress | TelevisionProgress;

export interface CatalogueDocument {
  schemaVersion: 1;
  entries: VideoEntry[];
}
export interface ProgressDocument {
  schemaVersion: 1;
  progress: VideoProgress[];
}
export const mediaKey = (kind: VideoEntry['kind'], id: string): string => `${kind}:${id}`;
