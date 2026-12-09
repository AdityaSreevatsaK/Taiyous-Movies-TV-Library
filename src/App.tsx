import { useEffect, useMemo, useRef, useState } from 'react';
import { entries } from './data/catalogue';
import { catalogueGenres, filterCatalogue, type KindFilter, type StatusFilter } from './domain/filters';
import {
  getProgress, setEpisodeWatched, setMovieStatus, setMovieWatched,
  setTelevisionStatus, televisionCounts,
} from './domain/progress';
import { mediaKey, type MovieProgress, type MovieStatus, type TelevisionProgress, type TelevisionStatus, type VideoEntry, type VideoProgress } from './domain/types';
import './styles.css';
import './demo.css';

const movieStatuses: MovieStatus[] = ['planned', 'completed', 'dropped'];
const tvStatuses: TelevisionStatus[] = ['planned', 'watching', 'completed', 'paused', 'dropped'];
const statusLabels: Record<string, string> = {
  planned: 'Watchlist', watching: 'Watching', completed: 'Completed', paused: 'On hold', dropped: 'Dropped',
};
const now = (): string => new Date().toISOString();

export default function App() {
  /** Deliberately memory-only. Future persistence needs owner-approved storage and auth. */
  const [progress, setProgress] = useState<Record<string, VideoProgress>>({});
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<KindFilter>('all');
  const [genre, setGenre] = useState('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const detailRef = useRef<HTMLElement>(null);
  const lastOpenRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => { if (selectedKey) detailRef.current?.focus(); }, [selectedKey]);
  function closeDetails(): void {
    setSelectedKey(null);
    lastOpenRef.current?.focus();
  }
  const genres = useMemo(() => catalogueGenres(entries), []);
  const filtered = useMemo(() => filterCatalogue(entries, progress, { query, kind, genre, status }),
    [progress, query, kind, genre, status]);
  const selected = selectedKey ? entries.find(item => mediaKey(item.kind, item.id) === selectedKey) : undefined;
  const movies = entries.filter(entry => entry.kind === 'movie');
  const series = entries.filter(entry => entry.kind === 'tv');
  const watchedMovies = movies.filter(entry => {
    const p = getProgress(entry, progress);
    return p?.kind === 'movie' && p.watched;
  }).length;
  const watchedEpisodes = series.reduce((sum, entry) =>
    sum + (entry.kind === 'tv' ? televisionCounts(entry,
      (() => { const p = getProgress(entry, progress); return p?.kind === 'tv' ? p : undefined; })()).watchedKnown : 0), 0);

  function updateMovie(entry: Extract<VideoEntry, { kind: 'movie' }>, status: MovieStatus): void {
    const key = mediaKey(entry.kind, entry.id);
    setProgress(old => {
      const existing = old[key];
      return { ...old, [key]: setMovieStatus(entry, existing?.kind === 'movie' ? existing : undefined, status, now()) };
    });
  }
  function toggleMovie(entry: Extract<VideoEntry, { kind: 'movie' }>): void {
    const key = mediaKey(entry.kind, entry.id);
    setProgress(old => {
      const p = old[key];
      const current = p?.kind === 'movie' ? p : undefined;
      return { ...old, [key]: setMovieWatched(entry, current, !current?.watched, now()) };
    });
  }
  function updateSeries(entry: Extract<VideoEntry, { kind: 'tv' }>, next: TelevisionStatus): void {
    const key = mediaKey(entry.kind, entry.id);
    setProgress(old => {
      const p = old[key];
      return { ...old, [key]: setTelevisionStatus(entry, p?.kind === 'tv' ? p : undefined, next, now()) };
    });
  }
  function toggleEpisode(entry: Extract<VideoEntry, { kind: 'tv' }>, episodeId: string, watched: boolean): void {
    const key = mediaKey(entry.kind, entry.id);
    setProgress(old => {
      const p = old[key];
      return { ...old, [key]: setEpisodeWatched(entry, p?.kind === 'tv' ? p : undefined, episodeId, watched, now()) };
    });
  }

  return <div className="site">
    <a className="skip-link" href="#catalogue">Skip to catalogue</a>
    <header className="topbar">
      <div className="brand" aria-label="Taiyou's Movies and TV Library">
        <img className="brand-mark" src="/branding/sun-dark.webp" alt="" width="40" height="40" draggable={false}/>
        <div><strong>TAIYOU'S</strong><span>SCREEN LIBRARY</span></div>
      </div>
      <span className="demo-indicator"><span className="indicator-dot" /> Fictional demo · Not saved</span>
    </header>
    <main className="app">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow">THE PERSONAL SCREEN COLLECTION</p>
          <h1 id="hero-title">Every story.<br /><em>One beautiful shelf.</em></h1>
          <p className="intro">A calm home for films you love and series you follow. Keep an eye on each episode, including specials, without mixing it up with films.</p>
          <p className="demo-note">Preview mode. All seven titles are fictional and changes reset when you refresh. No account, provider or private catalogue is connected.</p>
          <p><a className="secondary" href="/private">Open private library</a></p>
        </div>
        <div className="hero-stats" aria-label="Demo collection counts">
          <div><strong>{movies.length}</strong><span>Films on shelf</span></div>
          <div><strong>{series.length}</strong><span>Television series</span></div>
          <div><strong>{watchedMovies}</strong><span>Films watched</span></div>
          <div><strong>{watchedEpisodes}</strong><span>Episodes watched</span></div>
        </div>
      </section>
      <section id="catalogue" className="catalogue" aria-labelledby="catalogue-heading">
        <div className="section-heading">
          <div><p className="eyebrow">YOUR COLLECTION</p><h2 id="catalogue-heading">The catalogue</h2></div>
          <span className="result-count" aria-live="polite">{filtered.length} {filtered.length === 1 ? 'title' : 'titles'}</span>
        </div>
        <div className="filters">
          <div className="kind-switch" role="group" aria-label="Media type">
            {([{ value: 'all', label: 'All titles' }, { value: 'movie', label: 'Films' }, { value: 'tv', label: 'TV series' }] as const)
              .map(option => <button key={option.value} type="button" className={kind === option.value ? 'active' : ''}
                aria-pressed={kind === option.value} onClick={() => setKind(option.value)}>{option.label}</button>)}
          </div>
          <div className="filter-controls">
            <label className="field search-field"><span>Search titles & aliases</span>
              <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search the shelf…" />
            </label>
            <label className="field"><span>Genre</span>
              <select value={genre} onChange={e => setGenre(e.target.value)}>
                <option value="all">All genres</option>
                {genres.map(value => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label className="field"><span>Watch status</span>
              <select value={status} onChange={e => setStatus(e.target.value as StatusFilter)}>
                <option value="all">All statuses</option>
                <option value="planned">Watchlist</option><option value="watching">Watching</option>
                <option value="completed">Completed</option><option value="paused">On hold</option>
                <option value="dropped">Dropped</option>
              </select>
            </label>
          </div>
        </div>
        {filtered.length > 0 ? <ul className="poster-grid">
          {filtered.map((entry, index) => {
            const p = getProgress(entry, progress);
            const tv = entry.kind === 'tv' ? televisionCounts(entry, p?.kind === 'tv' ? p : undefined) : undefined;
            const currentStatus = p?.status ?? 'planned';
            const filmWatched = entry.kind === 'movie' && p?.kind === 'movie' && p.watched;
            return <li className="poster-card" key={mediaKey(entry.kind, entry.id)}>
              <button type="button" className="poster-open" onClick={event => { lastOpenRef.current = event.currentTarget; setSelectedKey(mediaKey(entry.kind, entry.id)); }}
                aria-label={`View details for ${entry.title} (${entry.kind === 'movie' ? 'film' : 'TV series'})`}>
                <div className={`poster-art art-${index % 5}`} aria-hidden="true">
                  <span className="poster-sun">✺</span><span className="poster-monogram">{entry.title.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('')}</span>
                  <span className="poster-art-caption">TAIYOU'S FICTIONAL COLLECTION</span>
                </div>
                <span className="poster-title">{entry.title}</span>
                <span className="poster-meta">{entry.releaseYear ?? 'Year unknown'} · {entry.kind === 'movie' ? 'Film' : 'TV series'}</span>
              </button>
              <div className="poster-footer">
                <span className={`status-pill state-${currentStatus}`}>{statusLabels[currentStatus]}</span>
                {entry.kind === 'movie'
                  ? <button className="small-action" type="button" aria-pressed={Boolean(filmWatched)} onClick={() => toggleMovie(entry)}>
                      {filmWatched ? '✓ Watched' : '+ Watched'}
                    </button>
                  : <span className="episode-stat">{tv?.watchedKnown ?? 0}/{tv?.totalKnown ?? 0} episodes</span>}
              </div>
            </li>;
          })}
        </ul> : <div className="empty" role="status">
          <span aria-hidden="true">◇</span><h3>No matching titles</h3>
          <p>Try another title, genre or status. This is a fictional preview, not your personal catalogue.</p>
          <button type="button" className="secondary" onClick={() => { setQuery(''); setGenre('all'); setKind('all'); setStatus('all'); }}>Clear filters</button>
        </div>}
      </section>
      {selected && <section className="details" ref={detailRef} tabIndex={-1} aria-labelledby="details-heading">
        <div className="details-head">
          <div><p className="eyebrow">{selected.kind === 'movie' ? 'FILM DETAILS' : 'SERIES DETAILS'}</p>
            <h2 id="details-heading">{selected.title}</h2></div>
          <button type="button" className="secondary" onClick={closeDetails}>Close details</button>
        </div>
        <p className="details-summary">{selected.synopsis ?? 'No synopsis available.'}</p>
        <div className="detail-chips"><span>{selected.releaseYear ?? 'Year unknown'}</span>
          {selected.genres.map(value => <span key={value}>{value}</span>)}
        </div>
        {selected.kind === 'movie' ? (() => {
          const p = getProgress(selected, progress) as MovieProgress | undefined;
          return <div className="detail-controls">
            <label className="field"><span>Film status</span>
              <select value={p?.status ?? 'planned'} onChange={e => updateMovie(selected, e.target.value as MovieStatus)}>
                {movieStatuses.map(value => <option key={value} value={value}>{statusLabels[value]}</option>)}
              </select>
            </label>
            <button type="button" className="primary" aria-pressed={p?.watched ?? false} onClick={() => toggleMovie(selected)}>
              {p?.watched ? 'Mark not watched' : 'Mark film watched'}</button>
            {p?.watched && <p className="detail-hint">Watched on {p.watchDates?.join(', ') ?? 'date unavailable'}</p>}
          </div>;
        })() : (() => {
          const p = getProgress(selected, progress) as TelevisionProgress | undefined;
          const count = televisionCounts(selected, p);
          return <>
            <div className="detail-controls">
              <label className="field"><span>Series status (your choice)</span>
                <select value={p?.status ?? 'planned'} onChange={e => updateSeries(selected, e.target.value as TelevisionStatus)}>
                  {tvStatuses.map(value => <option key={value} value={value}>{statusLabels[value]}</option>)}
                </select>
              </label>
              <p className="detail-hint">{count.watchedKnown} of {count.totalKnown} listed episodes watched.
                {count.allListedWatched ? ' All listed episodes watched, but the series is not automatically marked complete.' : ''}
                {count.unknownWatchedIds.length > 0 ? ' Some saved episode IDs are not in the current catalogue.' : ''}
              </p>
            </div>
            <div className="seasons">
              {selected.seasons.length === 0 && <p>No seasons are listed for this fictional series yet.</p>}
              {selected.seasons.map(season => <section className="season" key={season.id} aria-label={season.title}>
                <div className="season-heading"><h3>{season.title}</h3>
                  <span>{season.episodes.filter(ep => p?.watchedEpisodeIds.includes(ep.id)).length}/{season.episodes.length} watched{season.isSpecial ? ' · Specials' : ''}</span>
                </div>
                {season.episodes.length === 0 ? <p>No episodes listed.</p> :
                  <ul className="episode-list">{season.episodes.map(ep => {
                    const checked = p?.watchedEpisodeIds.includes(ep.id) ?? false;
                    return <li key={ep.id}>
                      <label className="episode-row">
                        <input type="checkbox" checked={checked} onChange={e => toggleEpisode(selected, ep.id, e.target.checked)} />
                        <span className="episode-check" aria-hidden="true" />
                        <span className="episode-name"><strong>{ep.title}</strong><small>{season.isSpecial ? 'Special' : `Episode ${ep.sequence}`}{ep.runtimeMinutes ? ` · ${ep.runtimeMinutes} min` : ''}</small></span>
                        <span className="episode-label">{checked ? 'Watched' : 'Not watched'}</span>
                      </label>
                    </li>;
                  })}</ul>}
              </section>)}
            </div>
          </>;
        })()}
      </section>}
      <footer className="footer"><span>✺ TAIYOU'S MOVIES & TV</span><p>No playback, streaming, sign-in, sync or production deployment. The hub is optional.</p></footer>
    </main>
  </div>;
}
