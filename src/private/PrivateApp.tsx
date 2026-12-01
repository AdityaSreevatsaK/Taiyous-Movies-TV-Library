import {useEffect,useRef,useState} from 'react';
import {CloudLibrary} from './cloud';
import {getOwner,pull,write,logout,metadata,metadataDetails,metadataSeason,ApiError} from './client';
import {changeProgress,exportLibrary,importLibrary,localViewingDate,newPersonalRecord,parsePersonalRecord,recordKey,recordViewing,type PersonalRecord} from './records';
import {addSeasonDetails,type Details} from './enrichment';
import {candidateEntry,type MetadataCandidate} from './tmdb';
import {importCsv,duplicateKey} from './csv';
import {catalogueStats,selectRecords,collectionNames,genreNames,type SortOrder} from './catalogue';
import {same,type LocalRecord} from './sync';
import {setEpisodeWatched,setMovieStatus,setTelevisionStatus} from '../domain/progress';
import type {MovieStatus,TelevisionStatus,VideoEntry} from '../domain/types';
import '../styles.css';
import './private.css';

const message=(error:unknown)=>error instanceof Error?error.message:'Operation failed';
const dirty=(r:LocalRecord)=>!!r.pending||!!r.conflict||!same(r.remote.value,r.draft);
const statuses:TelevisionStatus[]=['planned','watching','completed','paused','dropped'];
const films:MovieStatus[]=['planned','completed','dropped'];
function download(records:PersonalRecord[]){
  const url=URL.createObjectURL(new Blob([exportLibrary(records)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='taiyou-screen-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function PrivateApp(){
  const [,setOwner]=useState<string|null>(null),[auth,setAuth]=useState('Checking private service…');
  const [loading,setLoading]=useState(true),[online,setOnline]=useState(navigator.onLine);
  const [legacyAvailable,setLegacyAvailable]=useState(false),[recoveryPhrase,setRecoveryPhrase]=useState(''),[recovering,setRecovering]=useState(false);
  const [db,setDb]=useState<CloudLibrary|null>(null),[rows,setRows]=useState<LocalRecord[]>([]);
  const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[query,setQuery]=useState(''),[filter,setFilter]=useState('all');
  const [statusFilter,setStatusFilter]=useState('all'),[collection,setCollection]=useState('all'),[genre,setGenre]=useState('all'),[ratingFilter,setRatingFilter]=useState('all'),[sort,setSort]=useState<SortOrder>('title'),[favourites,setFavourites]=useState(false),[page,setPage]=useState(1);
  const [title,setTitle]=useState(''),[kind,setKind]=useState<'movie'|'tv'>('movie'),[year,setYear]=useState('');
  const [metadataResults,setMetadataResults]=useState<MetadataCandidate[]>([]),[searching,setSearching]=useState(false),[metadataNotice,setMetadataNotice]=useState('');
  const searchVersion=useRef(0);
  const [preview,setPreview]=useState<{records:PersonalRecord[];skipped:string[]}|null>(null);
  const running=useRef(false);
  const storeRef=useRef<CloudLibrary|null>(null);
  useEffect(()=>{
    let active=true;
    // Retire only this application's old static service worker and shell caches.
    void import('./retire-offline').then(m=>m.retireOfflineShell()).catch(()=>{});
    if(typeof indexedDB!=='undefined'&&typeof indexedDB.databases==='function'){
      void indexedDB.databases().then(dbs=>{if(active)setLegacyAvailable(dbs.some(d=>d.name==='taiyou-screen-encrypted-v1'));}).catch(()=>{if(active)setLegacyAvailable(true);});
    }else if(typeof indexedDB!=='undefined')setLegacyAvailable(true);
    async function initialise(){
      try{
        const value=await getOwner();
        const store=new CloudLibrary(value);
        await pull(remote=>store.receive(remote));
        if(!active){store.close();return;}
        storeRef.current=store;setRows(await store.list());setOwner(value);setAuth('Signed in');setDb(store);
      }catch(error){if(active)setAuth(error instanceof ApiError&&error.status===401?'Sign in to open your private library':message(error));}
      finally{if(active)setLoading(false);}
    }
    void initialise();
    return()=>{active=false;storeRef.current?.close();storeRef.current=null;};
  },[]);
  const refresh=async (store:CloudLibrary)=>{const values=await store.list();if(storeRef.current===store)setRows(values);};
  async function sync(store:CloudLibrary){
    if(running.current||storeRef.current!==store)return;
    running.current=true;setBusy(true);
    try {
      if(await getOwner()!==store.owner)throw new Error('Authenticated account changed; sign in with the original owner');
      setOwner(store.owner);setAuth('Signed in');
      await pull(remote=>store.receive(remote));
      for(const row of await store.list())if(dirty(row)&&!row.conflict)await store.flush(row.remote.key,write);
      await pull(remote=>store.receive(remote));
      const remaining=(await store.list()).filter(dirty).length;
      setNotice(remaining?'Changes still pending; review conflicts or synchronise again.':'Saved to cloud. Synchronisation complete.');
    }catch(error){setNotice('Unsaved edits retained in this tab only. '+message(error));if(error instanceof ApiError&&error.status===401)setAuth('Session expired');}
    finally{try{await refresh(store);}catch(error){setNotice(message(error));}running.current=false;setBusy(false);}
  }
  useEffect(()=>{
    const reconnect=()=>{setOnline(true);if(storeRef.current)void sync(storeRef.current);};
    const disconnect=()=>setOnline(false);
    window.addEventListener('online',reconnect);window.addEventListener('offline',disconnect);
    const interval=window.setInterval(()=>{if(navigator.onLine&&storeRef.current)void sync(storeRef.current);},30000);
    return()=>{window.removeEventListener('online',reconnect);window.removeEventListener('offline',disconnect);window.clearInterval(interval);};
  },[]);
  useEffect(()=>{
    if(!rows.some(dirty)&&!busy)return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
    window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);
  },[rows,busy]);
  async function recoverLegacy(){
    if(!db||recovering)return;
    setRecovering(true);
    try{
      const {OfflineLibrary}=await import('./offline');
      // Null owner prevents initialising a new vault; check encrypted subject before export.
      const legacy=await OfflineLibrary.open(null,recoveryPhrase);
      try{
        if(await getOwner()!==db.owner||legacy.owner!==db.owner)throw new Error('Vault belongs to another account');
        const values=await legacy.list();
        download(values.flatMap(row=>row.draft?[row.draft]:[]));
        setRecoveryPhrase('');setNotice('Legacy drafts exported. Original vault retained. JSON import adds new titles only; review existing-title differences before editing them manually.');
      }finally{legacy.close();}
    }catch(error){setNotice(message(error));}finally{setRecovering(false);}
  }
  async function save(record:PersonalRecord,expected:PersonalRecord|null=null){
    if(!db||!navigator.onLine||auth!=='Signed in')throw new Error('An active online session is required to edit');
    if(running.current)throw new Error('Synchronisation is running; retry the edit when it finishes');
    try{const value=parsePersonalRecord(record);await db.save(recordKey(value),value,expected);await refresh(db);setNotice('Saving to cloud…');await sync(db);}
    catch(error){await refresh(db).catch(()=>{});setNotice(message(error));throw error;}
  }
  async function add(e:React.FormEvent){
    e.preventDefault();
    try{
      const base={id:crypto.randomUUID(),title:title.trim(),aliases:[],genres:[],...(year?{releaseYear:Number(year)}:{})};
      const entry:VideoEntry=kind==='movie'?{...base,kind}:{...base,kind,seasons:[]};
      if(rows.some(r=>r.draft&&duplicateKey(r.draft.entry)===duplicateKey(entry)))throw new Error('Possible duplicate title, kind and year');
      await save(newPersonalRecord(entry));clearMetadataSearch();setTitle('');setYear('');
    }catch(error){setNotice(message(error));}
  }
  function clearMetadataSearch(){searchVersion.current++;setSearching(false);setMetadataResults([]);setMetadataNotice('');}
  async function discover(){
    const q=title.trim();
    if(q.length<2||q.length>150){setMetadataNotice('Enter a title of 2–150 characters.');return;}
    const version=++searchVersion.current;
    setSearching(true);setMetadataResults([]);setMetadataNotice('Searching TMDB…');
    try{
      const results=await metadata(kind,q);
      if(version!==searchVersion.current)return;
      setMetadataResults(results);setMetadataNotice(results.length?results.length+' match'+(results.length===1?'':'es')+' found. Select a title to add it.':'No matching '+(kind==='movie'?'movies':'TV series')+' found. Check the title or change the media type.');
    }catch(error){if(version===searchVersion.current)setMetadataNotice(message(error));}
    finally{if(version===searchVersion.current)setSearching(false);}
  }
  async function addCandidate(candidate:MetadataCandidate){
    try{
      const entry=candidateEntry(candidate,crypto.randomUUID(),title,year?Number(year):undefined);
      if(rows.some(r=>r.draft&&r.draft.entry.kind===entry.kind&&(r.draft.entry.sourceIds?.some(s=>s.provider==='tmdb'&&s.id===candidate.id)||duplicateKey(r.draft.entry)===duplicateKey(entry))))throw new Error('Possible duplicate; edit the existing title instead');
      await save(newPersonalRecord(entry));clearMetadataSearch();setTitle('');setYear('');
    }catch(error){setNotice(message(error));}
  }
  const records=rows.flatMap(row=>row.draft?[row.draft]:[]);
  async function loadFile(file:File){
    try{
      if(file.size>20_000_000)throw new Error('File exceeds limit');
      const name=file.name.toLowerCase();
      if(name.endsWith('.xlsx')){const {xlsxToCsv}=await import('./xlsx');setPreview(importCsv(await xlsxToCsv(await file.arrayBuffer()),records));}
      else if(name.endsWith('.csv'))setPreview(importCsv(await file.text(),records));
      else if(name.endsWith('.json')){
        const imported=importLibrary(await file.text()),existing=new Set(rows.map(r=>r.remote.key)),seen=new Set(records.map(r=>duplicateKey(r.entry)));
        const fresh:PersonalRecord[]=[],skipped:string[]=[];
        for(const record of imported){const key=duplicateKey(record.entry);if(existing.has(recordKey(record))||seen.has(key)){skipped.push(record.entry.title);continue;}seen.add(key);fresh.push(record);}
        setPreview({records:fresh,skipped});
      }else throw new Error('Choose an XLSX, CSV or JSON file');
    }catch(error){setNotice(message(error));setPreview(null);}
  }
  async function applyImport(){
    if(!db||!preview||!navigator.onLine||running.current||auth!=='Signed in')return;
    try{const existing=new Set((await db.list()).map(row=>row.remote.key));for(const record of preview.records){if(existing.has(recordKey(record)))continue;await db.save(recordKey(record),record,null);existing.add(recordKey(record));}setPreview(null);await refresh(db);setNotice('Saving imported titles to cloud…');await sync(db);}
    catch(error){await refresh(db);setNotice('Import interrupted; unsaved entries retained in this tab only. '+message(error));}
  }
  async function signOut(){
    if(!db)return;
    try{
      if(running.current){setNotice('Synchronisation is running; try sign-out after it finishes.');return;}
      if((await db.list()).some(dirty)){setNotice('Resolve and synchronise all pending changes before signing out. Export a backup if needed.');return;}
      running.current=true;setBusy(true);try{await logout();}finally{running.current=false;setBusy(false);}db.close();storeRef.current=null;setRows([]);setDb(null);setOwner(null);setAuth('Signed out');setPreview(null);clearMetadataSearch();setTitle('');setQuery('');setYear('');setRecoveryPhrase('');setNotice('Signed out');
    }catch(error){setNotice(message(error));}
  }
  const visible=selectRecords(records,{query,kind:filter,status:statusFilter,collection,genre,rating:ratingFilter,favourites,sort});
  const stats=catalogueStats(records),collections=collectionNames(records),genres=genreNames(records);
  const pageCount=Math.max(1,Math.ceil(visible.length/24)),currentPage=Math.min(page,pageCount);
  useEffect(()=>setPage(1),[query,filter,statusFilter,collection,genre,ratingFilter,favourites,sort]);
  function resetFilters(){setQuery('');setFilter('all');setStatusFilter('all');setCollection('all');setGenre('all');setRatingFilter('all');setFavourites(false);setSort('title');setPage(1);}
  return <div className="private-site"><header className="private-header"><div><small>TAIYOU'S</small><h2>Screen Library</h2></div><a href="/">Public demo</a></header><main className="private-main">
    {!db?<section className="private-panel"><h1>Every story.<br/><em>One private shelf.</em></h1><p>{auth}</p>{!loading&&<><a className="primary" href="/api/private/login">Sign in with Hugging Face</a> <button className="secondary" onClick={()=>window.location.reload()}>Retry</button></>}</section>:<>
    <section className="private-hero"><div><p className="eyebrow">THE ART OF WATCHING</p><h1>My library.</h1><p>A personal archive of stories, favourites and every episode along the way.</p></div><div className="private-hero-mark" aria-hidden="true">✺</div></section>
    <section className="private-stats" aria-label="Viewing statistics">{[['Films completed',stats.moviesCompleted],['Series completed',stats.seriesCompleted],['Episodes watched',stats.episodesWatched],['Average rating',stats.averageRating===null?'Unrated':stats.averageRating.toFixed(1)+' / 10']].map(([label,value])=><div key={label}><strong>{value}</strong><span>{label}</span></div>)}</section>
    <details className="private-panel"><summary>Viewing history and statistics</summary><p>{stats.planned} on watchlist · {stats.favourites} favourites · {stats.loggedViews} logged viewing events · {stats.unknownDates} undated events.</p><p>Known watched runtime: {Math.floor(stats.knownMinutes/60)}h {stats.knownMinutes%60}m (current completed films and checked episodes with runtime metadata only).</p><h3>Recent viewings</h3>{stats.recent.length?<ol>{stats.recent.map(e=><li key={e.key}>{e.date} · {e.title}{e.episode?' · '+e.episode:''}</li>)}</ol>:<p>No dated viewing events yet.</p>}</details>
    <div className="private-toolbar"><span>{records.length} titles · {rows.filter(dirty).length} pending · {rows.filter(r=>r.conflict).length} conflicts</span><button className="secondary" disabled={busy||!online} onClick={()=>void sync(db)}>{busy?'Synchronising…':'Synchronise'}</button><button className="secondary" onClick={()=>{try{download(records);}catch(error){setNotice(message(error));}}}>Export backup</button><button className="secondary" disabled={busy||!online} onClick={()=>void signOut()}>Sign out</button></div>
    {!online&&<p className="private-notice">Offline. Reconnect to make changes; this library does not store data on your device.</p>}
    {rows.some(dirty)&&<p className="private-notice">Unsaved edits are held in this tab only. Synchronise or export a backup before closing or refreshing.</p>}
    {legacyAvailable&&<details className="private-panel"><summary>Recover previous offline vault (optional)</summary><p>Only needed if you have unsynchronised edits from the old version. Normal cloud access requires no passphrase.</p><form onSubmit={e=>{e.preventDefault();void recoverLegacy();}}><label className="field">Previous vault passphrase<input type="password" autoComplete="off" value={recoveryPhrase} onChange={e=>setRecoveryPhrase(e.target.value)} required minLength={12} maxLength={256}/></label><button className="secondary" disabled={recovering||!online||busy||auth!=='Signed in'} type="submit">Export old vault drafts</button></form></details>}
    <fieldset className="private-editing" disabled={!online||busy||auth!=='Signed in'}>
    <section className="private-panel private-add"><h3>Add or find a title</h3><p>Enter the title you want to save and choose its type. Find on TMDB links a matching provider reference to your own title and optional year. Live descriptions and artwork are fetched on demand, not stored. Browse your shelf searches saved titles.</p>
    <form className="private-toolbar" onSubmit={add}><label className="field">Title<input required maxLength={200} value={title} onChange={e=>{setTitle(e.target.value);clearMetadataSearch();}}/></label><label className="field">Kind<select aria-label="Kind" value={kind} onChange={e=>{setKind(e.target.value as 'movie'|'tv');clearMetadataSearch();}}><option value="movie">Movie</option><option value="tv">TV series</option></select></label><label className="field">Year (optional)<input type="number" min={1870} max={2200} value={year} onChange={e=>setYear(e.target.value)}/></label><button className="primary" type="submit">Add title</button><button className="secondary" type="button" disabled={searching||title.trim().length<2||title.trim().length>150} onClick={()=>void discover()}>{searching?'Searching…':'Find on TMDB'}</button></form>
    {metadataNotice&&<p role="status" aria-live="polite" className="private-metadata-feedback">{metadataNotice}</p>}
    </section>
    {metadataResults.length>0&&<section className="private-panel"><h3>Metadata matches</h3>{metadataResults.map(c=><div className="private-toolbar" key={c.kind+':'+c.id}><span>{c.title} {c.year??''}</span><button className="secondary" onClick={()=>void addCandidate(c)}>Add selected title</button></div>)}<button className="secondary" onClick={clearMetadataSearch}>Close results</button></section>}
    <section className="private-panel private-credits" aria-label="About and credits"><h3>About and credits</h3><a href="https://www.themoviedb.org" rel="noreferrer"><img className="tmdb-logo" src="/api/private/metadata/logo" alt="The Movie Database (TMDB)" width="80" height="58" loading="lazy"/></a><p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p><p><a href="https://www.themoviedb.org" rel="noreferrer">The Movie Database</a> supplies external catalogue metadata and artwork when enabled.</p></section>
    <section className="private-panel"><h3>Import catalogue</h3><p>CSV columns: title, kind (movie/tv), optional year, rating, status, watch_date, notes. JSON backups merge new entries only. XLSX imports the first worksheet, with the same headers. Formula cells and legacy XLS files are not accepted.</p><label className="field">Choose Excel, CSV or JSON<input type="file" accept=".xlsx,.csv,.json" onChange={e=>{const file=e.target.files?.[0];if(file)void loadFile(file);e.target.value='';}}/></label>{preview&&<div><p>{preview.records.length} new titles; {preview.skipped.length} duplicate candidates skipped.</p><p>{preview.records.slice(0,10).map(r=>r.entry.title).join(', ')}</p><button className="primary" onClick={()=>void applyImport()}>Confirm import</button> <button className="secondary" onClick={()=>setPreview(null)}>Cancel</button></div>}</section>
    <section className="private-shelf"><div className="private-shelf-heading"><div><p className="eyebrow">THE COLLECTION</p><h2>Browse your shelf</h2></div><span>{visible.length} matching titles</span></div>
    <div className="private-toolbar private-filters"><label className="field">Search<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="field">Filter<select aria-label="Filter" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All titles</option><option value="movie">Movies</option><option value="tv">TV series</option></select></label><label className="field">Watch status<select aria-label="Watch status" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="all">Any status</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></label><label className="field">Collection<select aria-label="Collection" value={collection} onChange={e=>setCollection(e.target.value)}><option value="all">All collections</option>{collections.map(c=><option value={'name:'+c} key={c}>{c}</option>)}</select></label><label className="field">Genre<select aria-label="Genre" value={genre} onChange={e=>setGenre(e.target.value)}><option value="all">All genres</option>{genres.map(g=><option value={'name:'+g} key={g}>{g}</option>)}</select></label><label className="field">Rating filter<select aria-label="Rating filter" value={ratingFilter} onChange={e=>setRatingFilter(e.target.value)}><option value="all">Any rating</option><option value="unrated">Unrated</option><option value="8">8–10</option><option value="5">5–10</option></select></label><label className="field">Sort by<select aria-label="Sort by" value={sort} onChange={e=>setSort(e.target.value as SortOrder)}><option value="title">Title A–Z</option><option value="rating">Highest rating</option><option value="year">Newest release</option><option value="recent">Recently viewed</option></select></label><label className="private-check"><input type="checkbox" checked={favourites} onChange={e=>setFavourites(e.target.checked)}/> Favourites only</label><button className="secondary" onClick={resetFilters}>Clear filters</button></div></section>
    {rows.filter(r=>r.conflict).map(row=><section className="private-panel" key={row.remote.key}><h3>Sync conflict: {row.draft?.entry.title??row.conflict?.value?.entry.title??row.remote.key}</h3><details><summary>Compare local and remote</summary><div className="private-versions"><pre>{JSON.stringify(row.draft,null,2)}</pre><pre>{JSON.stringify(row.conflict?.value,null,2)}</pre></div></details><div className="private-toolbar">{(['local','remote'] as const).map(choice=><button className="secondary" key={choice} onClick={()=>{if(window.confirm('Keep '+choice+' version? Export a backup first if needed.'))void db.resolve(row.remote.key,choice).then(()=>refresh(db)).then(()=>sync(db)).catch(e=>setNotice(message(e)));}}>Keep {choice}</button>)}</div></section>)}
    {!visible.length?<p>No matching titles. Add a film or TV series to begin.</p>:<div className="private-grid">{visible.slice((currentPage-1)*24,currentPage*24).map(record=><RecordCard key={recordKey(record)} record={record} save={save} report={setNotice}/>)}</div>}{pageCount>1&&<nav aria-label="Catalogue pages" className="private-toolbar"><button className="secondary" disabled={currentPage===1} onClick={()=>setPage(currentPage-1)}>Previous</button><span>Page {currentPage} of {pageCount}</span><button className="secondary" disabled={currentPage===pageCount} onClick={()=>setPage(currentPage+1)}>Next</button></nav>}
    </fieldset></>}
    {db&&auth==='Session expired'&&<p>Session expired. Export any pending edits before <a href="/api/private/login">signing in again</a>.</p>}{notice&&<p role="status" className="private-notice">{notice}</p>}
    </main></div>;
}
function RecordCard({record:r,save,report}:{record:PersonalRecord;save:(record:PersonalRecord,expected:PersonalRecord)=>Promise<void>;report:(message:string)=>void}){
  const [date,setDate]=useState(localViewingDate()),[season,setSeason]=useState(''),[episode,setEpisode]=useState(''),[seasonId,setSeasonId]=useState('');
  const [details,setDetails]=useState<Details|null>(null),[enriching,setEnriching]=useState(false),[imageFailed,setImageFailed]=useState(false);
  const providerId=r.entry.sourceIds?.find(s=>s.provider==='tmdb')?.id,poster=details?.poster??null;
  // Live display metadata is deliberately transient; never merge it into a personal record.
  const [liveNotice,setLiveNotice]=useState('');
  useEffect(()=>{setDetails(null);setLiveNotice('');},[providerId]);
  useEffect(()=>setImageFailed(false),[poster]);
  async function enrich(){
    if(!providerId||enriching)return;
    setEnriching(true);
    try{setLiveNotice('Loading live TMDB details…');const result=await metadataDetails(r.entry.kind,providerId);if(result.id!==providerId||result.kind!==r.entry.kind)throw new Error('Unexpected metadata identity');setDetails(result);setLiveNotice('Live TMDB details loaded. Not stored in your library.');}
    catch(error){setDetails(null);setLiveNotice(message(error));}finally{setEnriching(false);}
  }
  async function importSeason(number:number){
    if(!providerId||enriching)return;
    setEnriching(true);
    try{const result=await metadataSeason(providerId,number);await save({...r,entry:await addSeasonDetails(r.entry,providerId,result)},r);report('Season tracking slots added. Episode descriptions and runtimes are not stored.');}
    catch(error){report(message(error));}finally{setEnriching(false);}
  }
  const [collectionDraft,setCollectionDraft]=useState(''),[genresDraft,setGenresDraft]=useState(r.entry.genres.join(', '));
  const [notes,setNotes]=useState(r.annotations.notes),[title,setTitle]=useState(r.entry.title),[synopsis,setSynopsis]=useState(r.entry.synopsis??''),[year,setYear]=useState(r.entry.releaseYear?.toString()??'');
  useEffect(()=>{setNotes(r.annotations.notes);setTitle(r.entry.title);setSynopsis(r.entry.synopsis??'');setYear(r.entry.releaseYear?.toString()??'');setGenresDraft(r.entry.genres.join(', '));},[r.annotations.notes,r.entry.title,r.entry.synopsis,r.entry.releaseYear,r.entry.genres.join(', ')]);
  const update=(next:PersonalRecord)=>void save(next,r).catch(()=>{});
  const annotate=(value:Partial<PersonalRecord['annotations']>)=>update({...r,annotations:{...r.annotations,...value}});
  function status(value:string){
    const now=new Date().toISOString();
    if(r.entry.kind==='movie'&&r.progress.kind==='movie'){
      const progress=setMovieStatus(r.entry,r.progress,value as MovieStatus,now);
      // Private history is authoritative, not the legacy demo's UTC watchDates.
      const {watchDates:_,...current}=progress;
      update(changeProgress(r,current));
    }else if(r.entry.kind==='tv'&&r.progress.kind==='tv')update(changeProgress(r,setTelevisionStatus(r.entry,r.progress,value as TelevisionStatus,now)));
  }
  function addSeason(){
    if(r.entry.kind!=='tv'||!season.trim())return;
    update({...r,entry:{...r.entry,seasons:[...r.entry.seasons,{id:crypto.randomUUID(),title:season.trim(),episodes:[]}]}});setSeason('');
  }
  function addEpisode(){
    if(r.entry.kind!=='tv'||!episode.trim()||!seasonId)return;
    update({...r,entry:{...r.entry,seasons:r.entry.seasons.map(s=>s.id===seasonId?{...s,episodes:[...s.episodes,{id:crypto.randomUUID(),title:episode.trim(),sequence:Math.max(0,...s.episodes.map(e=>e.sequence))+1}]}:s)}});setEpisode('');
  }
  return <article className="private-panel private-record"><div className={'private-cover tone-'+(Array.from(r.entry.id).reduce((a,c)=>a+c.charCodeAt(0),0)%4)} aria-hidden="true">{poster&&!imageFailed?<img loading="lazy" alt="" src={'/api/private/metadata/poster?'+new URLSearchParams({path:poster})} onError={()=>setImageFailed(true)}/>:<><span>✺</span><strong>{Array.from(r.entry.title)[0]?.toUpperCase()}</strong><small>{r.entry.kind==='movie'?'MOTION PICTURE':'TELEVISION SERIES'}</small></>}</div><p className="eyebrow">{r.entry.kind==='movie'?'FILM':'TELEVISION'} {r.entry.releaseYear??''}</p><h2>{r.entry.title}</h2>{r.entry.genres.length>0&&<p className="private-muted">{r.entry.genres.join(' · ')}</p>}
    <div className="private-toolbar"><label className="field">Status<select value={r.progress.status} onChange={e=>status(e.target.value)}>{(r.entry.kind==='movie'?films:statuses).map(s=><option key={s}>{s}</option>)}</select></label><label className="field">Your rating<select value={r.annotations.rating??''} onChange={e=>annotate({rating:e.target.value?Number(e.target.value):null})}><option value="">Unrated</option>{Array.from({length:10},(_,i)=><option key={i+1}>{i+1}</option>)}</select></label></div>
    <label><input type="checkbox" checked={r.annotations.favourite} onChange={e=>annotate({favourite:e.target.checked})}/> Favourite</label>
    <details><summary>Collections</summary><div className="private-chips">{(r.annotations.collections??[]).map(c=><button className="secondary" key={c} onClick={()=>annotate({collections:(r.annotations.collections??[]).filter(x=>x!==c)})} aria-label={'Remove from '+c}>{c} ×</button>)}</div><label className="field">Collection name<input value={collectionDraft} maxLength={80} onChange={e=>setCollectionDraft(e.target.value)}/></label><button className="secondary" disabled={!collectionDraft.trim()||(r.annotations.collections??[]).length>=30||(r.annotations.collections??[]).some(c=>c.normalize('NFKC').toLowerCase()===collectionDraft.trim().normalize('NFKC').toLowerCase())} onClick={()=>{annotate({collections:[...(r.annotations.collections??[]),collectionDraft.trim()]});setCollectionDraft('');}}>Add to collection</button></details>
    <details><summary>Metadata and notes</summary>{providerId&&<><button className="secondary" disabled={enriching} onClick={()=>void enrich()}>{enriching?'Fetching…':'Load live TMDB details'}</button>{liveNotice&&<p role="status">{liveNotice}</p>}{details&&<section className="private-panel"><h4>Live TMDB information</h4><p>{details.title} {details.year??''}</p>{details.genres.length>0&&<p>{details.genres.join(' · ')}</p>}{details.runtime&&<p>{details.runtime} minutes</p>}{details.synopsis&&<p>{details.synopsis}</p>}<button className="secondary" onClick={()=>{setDetails(null);setLiveNotice('');}}>Clear live details</button></section>}{details?.seasons.length? <div className="private-chips">{details.seasons.map(s=><button className="secondary" disabled={enriching} key={s.number} onClick={()=>void importSeason(s.number)}>Track {s.name} ({s.episodeCount})</button>)}</div>:null}</>}<label className="field">Title<input value={title} maxLength={200} onChange={e=>setTitle(e.target.value)}/></label><label className="field">Release year<input type="number" min={1870} max={2200} value={year} onChange={e=>setYear(e.target.value)}/></label><label className="field">Genres (comma separated)<input value={genresDraft} maxLength={1000} onChange={e=>setGenresDraft(e.target.value)}/></label><label className="field">Synopsis<textarea maxLength={2000} value={synopsis} onChange={e=>setSynopsis(e.target.value)}/></label><label className="field">Notes<textarea value={notes} maxLength={10000} onChange={e=>setNotes(e.target.value)}/></label><button className="secondary" onClick={()=>update({...r,entry:{...r.entry,title:title.trim(),genres:[...new Set(genresDraft.split(',').map(x=>x.trim()).filter(Boolean))],releaseYear:year?Number(year):undefined,synopsis:synopsis.trim()||undefined},annotations:{...r.annotations,notes}})}>Save details</button></details>
    {r.entry.kind==='movie'&&<div className="private-toolbar"><label className="field">Viewing date (optional)<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><button className="secondary" onClick={()=>update(recordViewing(r,{id:crypto.randomUUID(),date:date||null}))}>Log viewing</button></div>}
    {r.entry.kind==='tv'&&r.progress.kind==='tv'&&<details><summary>Seasons and episodes</summary><label className="field">Episode viewing date (optional)<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><div className="private-toolbar"><label className="field">New season<input value={season} maxLength={200} onChange={e=>setSeason(e.target.value)}/></label><button className="secondary" onClick={addSeason}>Add season</button></div>
    <div className="private-toolbar"><label className="field">Season<select value={seasonId} onChange={e=>setSeasonId(e.target.value)}><option value="">Select</option>{r.entry.seasons.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label><label className="field">New episode<input value={episode} maxLength={200} onChange={e=>setEpisode(e.target.value)}/></label><button className="secondary" onClick={addEpisode}>Add episode</button></div>
    {r.entry.seasons.map(s=><section key={s.id}><h3>{s.title}</h3><label className="field">Season rating<select value={r.annotations.seasonRatings.find(x=>x.seasonId===s.id)?.rating??''} onChange={e=>annotate({seasonRatings:[...r.annotations.seasonRatings.filter(x=>x.seasonId!==s.id),...(e.target.value?[{seasonId:s.id,rating:Number(e.target.value)}]:[])]})}><option value="">Unrated</option>{Array.from({length:10},(_,i)=><option key={i+1}>{i+1}</option>)}</select></label>{s.episodes.map(ep=><div className="private-episode" key={ep.id}><label className="episode-row"><input type="checkbox" checked={r.progress.kind==='tv'&&r.progress.watchedEpisodeIds.includes(ep.id)} onChange={e=>{if(r.entry.kind==='tv'&&r.progress.kind==='tv')update(changeProgress(r,setEpisodeWatched(r.entry,r.progress,ep.id,e.target.checked,new Date().toISOString())));}}/>{ep.title}</label><button className="secondary" onClick={()=>update(recordViewing(r,{id:crypto.randomUUID(),date:date||null,episodeId:ep.id}))}>Log viewing</button></div>)}</section>)}
    </details>}
    {r.history.length>0&&<details><summary>{r.history.length} viewing events</summary><ul>{r.history.map(h=><li key={h.id}>{h.date??'Unknown date'}{h.episodeId&&r.entry.kind==='tv'?' · '+(r.entry.seasons.flatMap(s=>s.episodes).find(ep=>ep.id===h.episodeId)?.title??'Unknown episode'):''}</li>)}</ul></details>}
  </article>;
}
