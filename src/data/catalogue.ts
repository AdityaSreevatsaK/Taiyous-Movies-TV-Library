import type { VideoEntry } from '../domain/types';
import { parseCatalogueDocument } from '../domain/validation';

/** Clearly fictional fixtures. Never mix demo state with a future private catalogue. */
const demo: VideoEntry[] = [
  { kind: 'movie', id: 'movie-lantern', title: 'The Last Lantern', aliases: ['Lantern at Dusk'], genres: ['Mystery','Drama'],
    releaseYear: 2022, runtimeMinutes: 113, synopsis: 'A cartographer follows a trail of lanterns through a city that changes after sunset.' },
  { kind: 'movie', id: 'movie-quiet', title: 'A Quiet Orbit', aliases: ['Orbit'], genres: ['Science Fiction','Adventure'],
    releaseYear: 2024, runtimeMinutes: 127, synopsis: 'An astronaut receives letters from an observatory that vanished a century ago.' },
  { kind: 'movie', id: 'movie-echo', title: 'Echo Harbour', aliases: [], genres: ['Drama','Adventure'],
    releaseYear: 2020, runtimeMinutes: 101, synopsis: 'Two siblings restore a lighthouse and discover messages sent by its former keeper.' },
  { kind: 'movie', id: 'movie-glass', title: 'The Glass Garden', aliases: ['Glass Garden'], genres: ['Fantasy','Mystery'],
    releaseYear: 2025, runtimeMinutes: 119, synopsis: 'A gardener discovers that every glass flower preserves a forgotten memory.' },
  { kind: 'tv', id: 'tv-glass', title: 'The Glass Garden', aliases: ['Glass Garden: Chronicles'], genres: ['Fantasy','Mystery'],
    releaseYear: 2023, synopsis: 'In a distant town, a team of archivists protects living stories.',
    seasons: [
      { id: 'glass-s1', title: 'Season 1', episodes: [
        { id: 'glass-s1-e1', title: 'The First Key', sequence: 1, runtimeMinutes: 44 },
        { id: 'glass-s1-e2', title: 'The Vault', sequence: 2, runtimeMinutes: 46 },
        { id: 'glass-s1-e3', title: 'Paper Moons', sequence: 3, runtimeMinutes: 45 },
      ] },
      { id: 'glass-specials', title: 'Specials', isSpecial: true, episodes: [
        { id: 'glass-special-1', title: 'A Winter Letter', sequence: 0, runtimeMinutes: 28 },
      ] },
    ] },
  { kind: 'tv', id: 'tv-meridian', title: 'Meridian Station', aliases: ['Meridian'], genres: ['Science Fiction','Adventure'],
    releaseYear: 2024, synopsis: 'An isolated research outpost finds a new constellation in the night sky.',
    seasons: [
      { id: 'meridian-s1', title: 'Season 1', episodes: [
        { id: 'meridian-101', title: 'Signal', sequence: 1 },
        { id: 'meridian-102', title: 'The Crossing', sequence: 2 },
      ] },
      { id: 'meridian-s2', title: 'Season 2', episodes: [
        { id: 'meridian-201', title: 'Homeward', sequence: 1 },
      ] },
    ] },
  { kind: 'tv', id: 'tv-mapmakers', title: 'The Mapmakers', aliases: ['Cartographers'], genres: ['Adventure','Drama'],
    releaseYear: 2021, synopsis: 'A group of apprentices reconstructs maps of places that should not exist.',
    seasons: [{ id: 'maps-s1', title: 'Season 1', episodes: [
      { id: 'maps-101', title: 'Uncharted', sequence: 1 },
      { id: 'maps-102', title: 'The Empty Compass', sequence: 2 },
    ] }] },
];
export const entries: VideoEntry[] = parseCatalogueDocument({ schemaVersion: 1, entries: demo }).entries;
