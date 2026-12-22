import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {CloudLibrary} from './cloud';
import {getSession,getOwner,pull,write,logout,metadata,metadataDetails,ApiError} from './client';
import {changeProgress,exportLibrary,importLibrary,localViewingDate,newPersonalRecord,parsePersonalRecord,recordKey,recordViewing,type PersonalRecord} from './records';
import {type Details} from './enrichment';
import {candidateEntry,type MetadataCandidate} from './tmdb';
import {importCsv,duplicateKey} from './csv';
import {planImport} from './import-merge';
import {planCollectionRemoval} from './collection-removal';
import {flushImport,ImportRun,type ImportProgress as ImportProgressState} from './import-save';
import ImportProgress from './ImportProgress';
import {ratingLabel,ratingSummary} from './ratings';
import {mediaCategory,mediaCategories,recordLanguage,languageLabel,summaryFor,type SeriesCategory} from './series-category';
import type {ExtractedRow} from './guided-import';
import {lazy,Suspense} from 'react';
const GuidedImport=lazy(()=>import('./GuidedImport'));
import {catalogueStats,selectRecords,collectionNames,genreNames,type SortOrder} from './catalogue';
import {same,type LocalRecord} from './sync';
import {setMovieStatus,setTelevisionStatus} from '../domain/progress';
import type {MovieStatus,TelevisionStatus,VideoEntry} from '../domain/types';
import '../styles.css';
import './private.css';
import {Artwork} from './Artwork';
import {MatchQueue} from './MatchQueue';
import {LibraryHeader,type ConnectionState} from './LibraryHeader';
import {durationLabel,dayDurationLabel} from './watch-time';
import SiteFooter from './SiteFooter';
import {applyTheme,readTheme,saveTheme,type Theme} from './themes';
import './themes.css';
import './detail-layout.css';
import './cinematic.css';
import './editorial-library.css';
import {displayGenresFor} from './display-genres';
import {AddTitleDialog} from './AddTitleDialog';
import './add-title-dialog.css';
import {scenicBackdrop,scenicUrl} from './scenic-backdrop';
import {LibraryToast,describeSave,type ToastMessage} from './LibraryToast';
import './library-toast.css';
import {libraryPageTitle,parseRoute,shelfUrl,titleUrl,rememberSignInRoute,consumeSignInRoute,type View,type Preset,type LibraryRoute,tagUrl,collectionUrl,yearUrl,languageUrl,validBrowseLanguage} from './library-routes';
import {genreIdentity,libraryTags,recordTags,tagKey,validLabel} from './tags';
import {TagEditor,CollectionPicker} from './OrganiseTitle';
import './organise-title.css';
import {useCatalogueMetadata} from './use-tag-genres';
import {posterPath} from './enrichment';
import {DetailCardIcon} from './DetailCardIcon';
import {LibraryBootstrap} from './LibraryBootstrap';
import {DraftStore} from './drafts';
import {DraftReview,useDraftForm} from './DraftForm';
import {parseSignInFailure,signInMessages} from './sign-in-failure';
import {beginAutoSignIn,markManualSignIn,markSignedOut,clearSignInAttempt} from './auto-sign-in';

function followLink(event:React.MouseEvent<HTMLAnchorElement>,action:()=>void){if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();action();}
const navigation: {id:View;label:string}[]=[{id:'overview',label:'Overview'},{id:'library',label:'My Library'},{id:'drama',label:'Drama'},{id:'movies',label:'Movies'},{id:'tv',label:'TV Series'},{id:'watchlist',label:'Watchlist'},{id:'history',label:'Viewing History'},{id:'collections',label:'Collections'},{id:'stats',label:'Statistics'}];
const providerId=(r:PersonalRecord)=>r.entry.sourceIds?.find(x=>x.provider==='tmdb')?.id;
function Credits(){const [failed,setFailed]=useState(false);return <section className="private-panel provider-credits" id="provider-credits" aria-labelledby="provider-credits-heading"><h2 id="provider-credits-heading">About &amp; credits</h2><p>Taiyou’s Movies &amp; TV Library is a private viewing tracker, not a streaming service. Personal records are stored in your cloud library; live metadata and artwork are provided by TMDB.</p><p>For usage and recovery guidance, see the <a href="https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/blob/master/docs/PRIVATE_CATALOGUE.md" target="_blank" rel="noopener noreferrer">library guide</a>.</p><div>{!failed&&<img className="tmdb-logo" src="/api/private/metadata/logo" alt="The Movie Database (TMDB)" width="80" height="58" loading="lazy" onError={()=>setFailed(true)}/>}<a href="https://www.themoviedb.org" rel="noreferrer">The Movie Database</a></div><p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p></section>;}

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
  const [loading,setLoading]=useState(true),[checkingCatalogue,setCheckingCatalogue]=useState(false),[online,setOnline]=useState(navigator.onLine),[expiresAt,setExpiresAt]=useState<number|undefined>();
  const locked=auth==='Session expired';
  const [signInFailure,setSignInFailure]=useState(()=>parseSignInFailure(window.location.search));
  const [theme,setTheme]=useState<Theme>(readTheme),[cloudError,setCloudError]=useState(false),[authMissing,setAuthMissing]=useState(false);
  useEffect(()=>applyTheme(theme),[theme]);
  function changeTheme(next:Theme){setTheme(next);saveTheme(next);}
  const [legacyAvailable,setLegacyAvailable]=useState(false),[recoveryPhrase,setRecoveryPhrase]=useState(''),[recovering,setRecovering]=useState(false);
  const [db,setDb]=useState<CloudLibrary|null>(null),[rows,setRows]=useState<LocalRecord[]>([]);
  const [success,setSuccess]=useState<ToastMessage|null>(null),toastId=useRef(0);
  function confirmUpdate(title:string,detail:string){setSuccess({id:++toastId.current,title,detail});}
  const [route,setRoute]=useState(()=>parseRoute(window.location.pathname,window.location.search));
  const {view,selectedKey}=route;

  const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[query,setQuery]=useState(''),[filter,setFilter]=useState('all');
  const [statusFilter,setStatusFilter]=useState(route.preset==='series-completed'?'completed':route.preset==='completed'||route.preset==='watching'?route.preset:'all'),[collection,setCollection]=useState(route.collection?'name:'+route.collection:'all'),[genre,setGenre]=useState('all'),[ratingFilter,setRatingFilter]=useState(route.preset==='rated'?'rated':'all'),[sort,setSort]=useState<SortOrder>(route.preset==='rated'?'rating':'title'),[favourites,setFavourites]=useState(route.preset==='favourites'),[rewatchOnly,setRewatchOnly]=useState(false),[watchedEpisodes,setWatchedEpisodes]=useState(route.preset==='episodes'),[language,setLanguage]=useState(route.language??'all');
  const [title,setTitle]=useState(''),[kind,setKind]=useState<'movie'|'tv'|'all'>('movie'),[year,setYear]=useState('');
  const [metadataResults,setMetadataResults]=useState<MetadataCandidate[]>([]),[searching,setSearching]=useState(false),[metadataNotice,setMetadataNotice]=useState('');
  const [addSelection,setAddSelection]=useState<{candidate:MetadataCandidate;entry:VideoEntry}|null>(null);
  const searchVersion=useRef(0),searchRequest=useRef<AbortController|null>(null);
  const [advanced,setAdvanced]=useState(['rated','favourites','episodes'].includes(route.preset??'')),[historyPage,setHistoryPage]=useState(1);
  const detailHeading=useRef<HTMLHeadingElement>(null);
  const returnFocus=useRef<string|null>(null);
  const addReturn=useRef<string|null>(null);
  // Keep one originating shelf's private filters in memory, never in history state or URLs.
  const shelfReturn=useRef<{view:View;preset:Preset|null;tag?:string;scopeCollection?:string;scopeYear?:number;scopeLanguage?:string;query:string;filter:string;statusFilter:string;collection:string;genre:string;language:string;ratingFilter:string;sort:SortOrder;favourites:boolean;rewatchOnly:boolean;watchedEpisodes:boolean;advanced:boolean}|null>(null);
  const [collectionTarget,setCollectionTarget]=useState<string|null>(null),[firstTitle,setFirstTitle]=useState('');
  const [guided,setGuided]=useState<ExtractedRow[]|null>(null);
  const importVersion=useRef(0);
  useEffect(()=>{if(auth!=='Signed in'){importVersion.current++;setGuided(null);setPreview(null);}},[auth,db]);
  const [preview,setPreview]=useState<{records:PersonalRecord[];skipped:string[]}|null>(null);
  const importRun=useRef<ImportRun|null>(null);
  const [importProgress,setImportProgress]=useState<ImportProgressState|null>(null);
  function publishImport(run:ImportRun){if(importRun.current===run)setImportProgress(run.snapshot());}
  function dismissImport(){importRun.current=null;setImportProgress(null);}
  const running=useRef(false),polling=useRef(false),foregroundEpoch=useRef(0);
  const storeRef=useRef<CloudLibrary|null>(null);
  // Outlives the forms, which unmount on lock and navigation. Memory only, for one account.
  const drafts=useRef(new DraftStore()).current;
  function accountChanged(){drafts.clear();setAuth('Session expired');}
  useEffect(()=>{
    let active=true;
    // Retire only this application's old static service worker and shell caches.
    void import('./retire-offline').then(m=>m.retireOfflineShell()).catch(()=>{});
    if(typeof indexedDB!=='undefined'&&typeof indexedDB.databases==='function'){
      void indexedDB.databases().then(dbs=>{if(active)setLegacyAvailable(dbs.some(d=>d.name==='taiyou-screen-encrypted-v1'));}).catch(()=>{if(active)setLegacyAvailable(true);});
    }else if(typeof indexedDB!=='undefined')setLegacyAvailable(true);
    async function initialise(){
      let redirecting=false;
      if(signInFailure)history.replaceState(null,'',window.location.pathname);
      try{
        const session=await getSession(),value=session.owner;
        if(!active)return;setCheckingCatalogue(true);
        const store=new CloudLibrary(value);
        await pull(remote=>store.receive(remote));
        if(!active){store.close();return;}
        storeRef.current=store;drafts.open(value);try{clearSignInAttempt(window.sessionStorage);}catch{/* blocked storage does not block access */}setExpiresAt(session.expiresAt);setRows(await store.list());setOwner(value);setAuth('Signed in');setAuthMissing(false);setCloudError(false);setSignInFailure(null);setDb(store);
        const returnUrl=consumeSignInRoute(window.location.pathname);if(returnUrl){history.replaceState(null,'',returnUrl);applyRoute(parseRoute(window.location.pathname,window.location.search));}
      }catch(error){if(active){const missing=error instanceof ApiError&&error.status===401;if(missing&&!signInFailure&&navigator.onLine){try{if(beginAutoSignIn(window.sessionStorage,window.localStorage)){rememberSignInRoute(parseRoute(window.location.pathname,window.location.search));window.location.replace('/api/private/login');redirecting=true;return;}}catch{/* unavailable storage or navigation: show manual fallback */}}setAuthMissing(missing);setCloudError(!missing);setAuth(missing?'Sign in to open your private library':message(error));}}
      finally{if(active&&!redirecting)setLoading(false);}
    }
    void initialise();
    return()=>{active=false;storeRef.current?.close();storeRef.current=null;};
  },[]);
  const refresh=async (store:CloudLibrary)=>{const values=await store.list();if(storeRef.current===store)setRows(previous=>previous.length===values.length&&previous.every((row,i)=>row===values[i])?previous:values);};
  async function sync(store:CloudLibrary,alreadyPulled=false){
    if(running.current||storeRef.current!==store)return false;
    foregroundEpoch.current++;running.current=true;setBusy(true);let synced=false;
    const run=importRun.current?.targets.size&&importRun.current.phase!=='complete'?importRun.current:null;
    if(run){run.phase='saving';run.detail=undefined;publishImport(run);}
    try {
      const session=await getSession();if(session.owner!==store.owner){accountChanged();throw new Error('Authenticated account changed; sign in with the original owner');}
      setExpiresAt(session.expiresAt);
      setOwner(store.owner);setAuth('Signed in');setAuthMissing(false);
      if(!alreadyPulled)await pull(remote=>store.receive(remote));
      const before=await store.list(),pending=before.filter(row=>dirty(row)&&!row.conflict);
      if(run){for(const row of before)run.observe(row);publishImport(run);await flushImport(pending.filter(row=>run.targets.has(row.remote.key)).map(row=>row.remote.key),key=>store.flush(key,write),row=>{run.observe(row);publishImport(run);});}
      await flushImport(pending.filter(row=>!run?.targets.has(row.remote.key)).map(row=>row.remote.key),key=>store.flush(key,write),()=>{});
      if(run){run.phase='verifying';publishImport(run);}
      // Exact CAS acknowledgements already verify a freshly prepared import. Retry/reconciliation still pulls.
      if((pending.length||run)&&!(alreadyPulled&&run&&run.saved===run.total&&!(await store.list()).some(dirty)))await pull(remote=>store.receive(remote));
      const after=await store.list(),remaining=after.filter(dirty).length;setCloudError(false);synced=remaining===0;
      if(run){for(const row of after)run.observe(row);run.phase=run.saved===run.total?'complete':'paused';run.detail=run.phase==='paused'?'Some titles remain unconfirmed. Resolve conflicts or retry synchronisation; keep this tab open.':undefined;publishImport(run);}
      setNotice(previous=>remaining?'Changes still pending; review conflicts or synchronise again.':/^(Saving to cloud|Saving imported titles to cloud|Unsaved edits retained in this tab only|Changes still pending)/.test(previous)?'':previous);
    }catch(error){if(run){run.phase='paused';run.detail='Cloud save or verification interrupted. Keep this tab open and retry. '+message(error);publishImport(run);}setCloudError(true);setSuccess(null);setNotice('Unsaved edits retained in this tab only. '+message(error));if(error instanceof ApiError&&error.status===401)setAuth('Session expired');}
    finally{try{await refresh(store);}catch(error){synced=false;setNotice(message(error));}running.current=false;setBusy(false);}
    return synced;
  }
  // Read-only periodic refresh does not lock editing. A foreground operation supersedes its results.
  async function poll(store:CloudLibrary){
    if(running.current||polling.current||storeRef.current!==store)return;
    polling.current=true;const epoch=foregroundEpoch.current;
    const current=()=>storeRef.current===store&&!running.current&&foregroundEpoch.current===epoch;
    try{
      const before=await store.list();
      if(!current())return;
      if(before.some(dirty)){await sync(store);return;}
      const session=await getSession();if(!current())return;
      if(session.owner!==store.owner){accountChanged();throw new Error('Authenticated account changed; sign in with the original owner');}
      await pull(remote=>{if(!current())throw new Error('Background refresh superseded');return store.receive(remote);});
      if(!current())return;
      const values=await store.list();if(!current())return;
      setRows(previous=>previous.length===values.length&&previous.every((row,i)=>row===values[i])?previous:values);
      setExpiresAt(session.expiresAt);setOwner(store.owner);setAuth('Signed in');setAuthMissing(false);setCloudError(false);
      setNotice(previous=>previous.startsWith('Background refresh failed.')?'':previous);
    }catch(error){if(current()){setCloudError(true);setNotice('Background refresh failed. '+message(error));if(error instanceof ApiError&&error.status===401)setAuth('Session expired');}}
    finally{polling.current=false;}
  }
  useEffect(()=>{
    const reconnect=()=>{setOnline(true);if(storeRef.current)void sync(storeRef.current);};
    const disconnect=()=>setOnline(false);
    window.addEventListener('online',reconnect);window.addEventListener('offline',disconnect);
    const interval=window.setInterval(()=>{if(navigator.onLine&&storeRef.current)void poll(storeRef.current);},30000);
    return()=>{window.removeEventListener('online',reconnect);window.removeEventListener('offline',disconnect);window.clearInterval(interval);};
  },[]);
  useEffect(()=>{if(!db||expiresAt===undefined)return;const timer=window.setTimeout(()=>setAuth('Session expired'),Math.max(0,expiresAt*1000-Date.now()));return()=>window.clearTimeout(timer);},[db,expiresAt]);
  useEffect(()=>{
    const warn=(event:BeforeUnloadEvent)=>{if(!rows.some(dirty)&&!busy&&!drafts.size)return;event.preventDefault();event.returnValue='';};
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
    setSuccess(null);
    try{
      if(!db||!navigator.onLine||auth!=='Signed in')throw new Error('An active online session is required to edit');
      if(running.current)throw new Error('Synchronisation is running; retry the edit when it finishes');
      const value=parsePersonalRecord(record);
      // Personal edits to a clean existing identity need one authenticated CAS write, not two catalogue scans.
      if(expected&&JSON.stringify(value.entry)===JSON.stringify(expected.entry)&&!rows.some(dirty)){
        const store=db,key=recordKey(value);foregroundEpoch.current++;running.current=true;setBusy(true);let staged=false;
        try{
          if(same(value,expected))return;
          await store.save(key,value,expected);staged=true;await refresh(store);setNotice('');
          const session=await getSession();
          if(session.owner!==store.owner){accountChanged();throw new Error('Authenticated account changed; sign in with the original owner');}
          setExpiresAt(session.expiresAt);
          const row=await store.flush(key,write);
          setCloudError(false);
          if(!dirty(row)&&same(row.remote.value,value))confirmUpdate(describeSave(value,expected),value.entry.title+' · Saved to cloud');
          else setNotice('Changes still pending; review conflicts or synchronise again.');
        }catch(error){
          if(!staged)throw error;
          setCloudError(true);setSuccess(null);setNotice('Unsaved edits retained in this tab only. '+message(error));
          if(error instanceof ApiError&&error.status===401)setAuth('Session expired');
        }finally{try{await refresh(store);}catch(error){setNotice(message(error));}running.current=false;setBusy(false);}
        return;
      }
      await db.save(recordKey(value),value,expected);await refresh(db);setNotice('');
      if(await sync(db)){
        const row=(await db.list()).find(row=>row.remote.key===recordKey(value));
        if(row&&!dirty(row)&&same(row.remote.value,value))confirmUpdate(describeSave(value,expected),value.entry.title+' · Saved to cloud');
      }
    }catch(error){if(db)await refresh(db).catch(()=>{});setNotice(message(error));throw error;}
  }
  async function deleteCollection(name:string){
    if(!db||running.current||auth!=='Signed in'||!navigator.onLine)return;
    if(rows.some(dirty)){setNotice('Synchronise or resolve pending changes before deleting a collection.');return;}
    const planned=planCollectionRemoval(records,name);
    if(!planned.length)return;
    if(!window.confirm('Delete collection "'+name+'" from '+planned.length+' title(s)? The titles, ratings, history and other collections will be kept.'))return;
    foregroundEpoch.current++;running.current=true;setBusy(true);setSuccess(null);setNotice('Checking collection before removal…');
    let staged=false;
    try{
      const session=await getSession();
      if(session.owner!==db.owner){accountChanged();throw new Error('Authenticated account changed');}
      setExpiresAt(session.expiresAt);
      await pull(remote=>db.receive(remote));
      const latest=await db.list();
      if(latest.some(dirty))throw new Error('Resolve pending changes before deleting a collection');
      const fresh=planCollectionRemoval(latest.flatMap(row=>row.draft?[row.draft]:[]),name);
      const reviewed=new Map(planned.map(x=>[recordKey(x.before),x.before]));
      if(fresh.length!==reviewed.size||fresh.some(x=>!reviewed.has(recordKey(x.before))||!same(reviewed.get(recordKey(x.before))!,x.before)))throw new Error('Collection changed in the cloud. Review the updated collection and try again.');
      for(const {before,after} of fresh){await db.save(recordKey(before),after,before);staged=true;}
      await refresh(db);setNotice('Removing collection memberships…');
      await flushImport(fresh.map(x=>recordKey(x.before)),key=>db.flush(key,write),()=>{});
      await pull(remote=>db.receive(remote));
      const verified=await db.list();
      const remaining=planCollectionRemoval(verified.flatMap(row=>row.remote.value?[row.remote.value]:[]),name);
      if(remaining.length||verified.some(row=>dirty(row)))throw new Error('Collection removal is not fully confirmed. Review conflicts and synchronise again.');
      setCloudError(false);setNotice('');confirmUpdate('Collection deleted',name+' · '+fresh.length+' title(s) kept');
      if(parseRoute(window.location.pathname,window.location.search).collection===tagKey(name))go(shelfUrl('collections'));
    }catch(error){
      if(error instanceof ApiError&&error.status===401)setAuth('Session expired');
      if(staged)setCloudError(true);
      setNotice((staged?'Collection removal not fully confirmed. Keep this tab open and synchronise again. ':'')+message(error));
    }finally{try{await refresh(db);}catch(error){setNotice(message(error));}running.current=false;setBusy(false);}
  }
  async function add(e:React.FormEvent){
    e.preventDefault();
    try{
      if(kind==='all')throw new Error('Choose Movie or TV series for a manual entry');
      const base={id:crypto.randomUUID(),title:title.trim(),aliases:[],genres:[],...(year?{releaseYear:Number(year)}:{})};
      const entry:VideoEntry=kind==='movie'?{...base,kind}:{...base,kind,seasons:[]};
      if(rows.some(r=>r.draft&&duplicateKey(r.draft.entry)===duplicateKey(entry)))throw new Error('Possible duplicate title, kind and year');
      await save(newPersonalRecord(entry));clearMetadataSearch();setTitle('');setYear('');navigate('library');
    }catch(error){setNotice(message(error));}
  }
  function clearMetadataSearch(){searchRequest.current?.abort();searchVersion.current++;setSearching(false);setMetadataResults([]);setMetadataNotice('');}
  async function discover(){
    const q=title.trim();
    if(q.length<2||q.length>150){setMetadataNotice('Enter a title of 2–150 characters.');return;}
    searchRequest.current?.abort();const controller=new AbortController();searchRequest.current=controller;
    const version=++searchVersion.current;
    setSearching(true);setMetadataResults([]);setMetadataNotice('Searching TMDB…');
    try{
      const kinds:('movie'|'tv')[]=kind==='all'?['movie','tv']:[kind];
      const settled=await Promise.allSettled(kinds.map(k=>metadata(k,q,controller.signal)));
      if(settled.every(x=>x.status==='rejected'))throw (settled[0] as PromiseRejectedResult).reason;
      const results=settled.flatMap(x=>x.status==='fulfilled'?x.value:[]);
      // Rank exact/prefix matches first, retaining provider order within each group.
      const rank=(c:MetadataCandidate)=>c.title.toLowerCase()===q.toLowerCase()?0:c.title.toLowerCase().startsWith(q.toLowerCase())?1:2;
      results.sort((a,b)=>rank(a)-rank(b));
      if(version!==searchVersion.current)return;
      setMetadataResults(results);setMetadataNotice((results.length?results.length+' match'+(results.length===1?'':'es')+' found. Select a title to add it.':'No matching '+(kind==='movie'?'movies':kind==='tv'?'TV series':'titles')+' found. Check the title or change the media type.')+(settled.some(x=>x.status==='rejected')?' Some results are temporarily unavailable.':''));
    }catch(error){if(version===searchVersion.current)setMetadataNotice(message(error));}
    finally{if(version===searchVersion.current)setSearching(false);}
  }
  function chooseCandidate(candidate:MetadataCandidate){
    try{setAddSelection({candidate,entry:candidateEntry(candidate,crypto.randomUUID(),candidate.title,year?Number(year):undefined)});}
    catch(error){setNotice(message(error));}
  }
  async function confirmCandidate(record:PersonalRecord){
    if(!db||!addSelection||recordKey(record)!==recordKey(newPersonalRecord(addSelection.entry)))throw new Error('Title selection expired');
    const entry=record.entry,candidate=addSelection.candidate;
    // Recheck against current local/cloud-visible records rather than the original search results.
    if((await db.list()).some(r=>[r.draft,r.remote.value,r.conflict?.value].some(other=>other&&other.entry.kind===entry.kind&&(other.entry.sourceIds?.some(x=>x.provider==='tmdb'&&x.id===candidate.id)||duplicateKey(other.entry)===duplicateKey(entry)))))throw new Error('Possible duplicate; edit the existing title instead');
    await save(record);setAddSelection(null);clearMetadataSearch();setTitle('');setYear('');navigate('library');
  }
  const records=useMemo(()=>rows.flatMap(row=>row.draft?[row.draft]:[]),[rows]);
  const selected=records.find(r=>recordKey(r)===selectedKey);
  const tabTitle=libraryPageTitle(route,auth==='Signed in'&&!loading?selected?.entry.title:undefined);
  useEffect(()=>{document.title=tabTitle;},[tabTitle]);
  const routeUnavailable=route.unavailable||!!selectedKey&&!selected;
  const browsing=['library','drama','movies','tv','watchlist','collections'].includes(view);
  async function linkExisting(record:PersonalRecord,candidate:MetadataCandidate){
    if(record.entry.kind!==candidate.kind||providerId(record))throw new Error('Title is already linked or has a different media type');
    if(records.some(other=>recordKey(other)!==recordKey(record)&&other.entry.kind===candidate.kind&&providerId(other)===candidate.id))throw new Error('This TMDB title is already linked to another record');
    await save({...record,entry:{...record.entry,sourceIds:[...(record.entry.sourceIds??[]),{provider:'tmdb',id:candidate.id}]}},record);
  }
  useEffect(()=>{if(selectedKey)detailHeading.current?.focus();else if(returnFocus.current){document.getElementById(returnFocus.current)?.focus();returnFocus.current=null;}},[selectedKey,!!selected]);
  async function loadFile(file:File){
    const version=++importVersion.current;const current=()=>version===importVersion.current;
    try{
      if(file.size>20_000_000)throw new Error('File exceeds limit');
      const name=file.name.toLowerCase();
      setGuided(null);setPreview(null);
      if(name.endsWith('.xlsx')){const {readWorkbook,sheetToCsv}=await import('./xlsx');const sheets=await readWorkbook(await file.arrayBuffer());if(!current())return;const nonempty=sheets.filter(s=>s.rows.length);const canonical=nonempty.filter(s=>{const h=s.rows[0]!.map(v=>v.trim().toLowerCase());return h.includes('title')&&h.includes('kind');});if(canonical.length===nonempty.length&&canonical.length){const additions:PersonalRecord[]=[],skipped:string[]=[];for(const sheet of canonical){const result=importCsv(sheetToCsv(sheet),[...records,...additions]);additions.push(...result.records);skipped.push(...result.skipped);}setPreview({records:additions,skipped});}else{if(canonical.length)throw Error('Separate standard title/kind sheets from legacy worksheets before importing');const {extractLegacy}=await import('./guided-import');if(current())setGuided(extractLegacy(sheets,file.name));}}
      else if(name.endsWith('.csv')){const text=await file.text();if(current())setPreview(importCsv(text,records));}
      else if(name.endsWith('.json')){
        const text=await file.text();if(current())setPreview(planImport(importLibrary(text),rows));
      }else throw new Error('Choose an XLSX, CSV or JSON file');
    }catch(error){if(current()){setNotice(message(error));setPreview(null);}}
  }
  async function applyImport(){
    if(!db||!preview||!navigator.onLine||running.current||auth!=='Signed in')return;
    if(importRun.current?.targets.size&&importRun.current.phase!=='complete'){setNotice('Finish or dismiss the previous import summary first.');return;}
    const candidate=preview,run=new ImportRun(candidate.records.length,candidate.skipped.length);
    importRun.current=run;publishImport(run);setSuccess(null);setNotice('');foregroundEpoch.current++;running.current=true;setBusy(true);
    requestAnimationFrame(()=>document.getElementById('import-progress')?.scrollIntoView({block:'nearest'}));
    let staged=false;
    try{
      if(await getOwner()!==db.owner){accountChanged();throw new Error('Authenticated account changed');}
      await pull(remote=>db.receive(remote));const plan=planImport(candidate.records,await db.list());
      await db.stageImport(plan.records);run.prepare(plan.records,plan.skipped.length);publishImport(run);staged=true;
      setPreview(null);setGuided(null);await refresh(db);
    }catch(error){
      if(error instanceof ApiError&&error.status===401)setAuth('Session expired');
      run.phase='paused';run.detail=(staged?'Keep this tab open and retry synchronisation. ':'No new titles staged. Review and confirm again. ')+message(error);publishImport(run);
      setCloudError(true);await refresh(db).catch(()=>{});setNotice('Import interrupted. '+message(error));return;
    }finally{running.current=false;setBusy(false);}
    if(!run.total){run.phase='complete';publishImport(run);}
    const current=parseRoute(window.location.pathname,window.location.search);
    if(current.view==='add'||current.view==='settings')navigate('library');
    if(run.total)await sync(db,true);
  }
  async function signOut(all=false){
    if(!db)return;
    try{
      if(running.current){setNotice('Synchronisation is running; try sign-out after it finishes.');return;}
      const pending=(await db.list()).some(dirty);
      if(pending&&!all){setNotice('Resolve and synchronise all pending changes before signing out. Export a backup if needed.');return;}
      if(all&&!window.confirm((pending?'Sign out all devices? Unsaved changes will be locked in this tab until you sign in again. Do not close this tab.':'Sign out all devices? You will need to sign in again.')+(drafts.size?' Text typed in forms but not saved will be discarded.':'')))return;
      foregroundEpoch.current++;running.current=true;setBusy(true);try{await logout(all);drafts.clear();try{markSignedOut(window.sessionStorage,window.localStorage);}catch{/* successful logout still clears the local library */}}finally{running.current=false;setBusy(false);}if(all&&pending){setExpiresAt(undefined);setAuth('Session expired');setSuccess(null);setNotice('');return;}shelfReturn.current=null;dismissImport();db.close();storeRef.current=null;setRows([]);setDb(null);setOwner(null);setExpiresAt(undefined);setAuth('Signed out');setAuthMissing(true);setCloudError(false);navigate('library');setPreview(null);setGuided(null);clearMetadataSearch();setTitle('');setQuery('');setYear('');setRecoveryPhrase('');setNotice(all?'Signed out on all devices':'Signed out');
    }catch(error){setNotice(message(error));}
  }
  const genreSignature=useMemo(()=>[...new Set(records.map(genreIdentity).filter((key):key is string=>!!key&&/^(movie|tv):[1-9]\d{0,14}$/.test(key)))].sort().join(','),[records]);
  const coverPriority=useRef<readonly string[]>([]);
  const tagGenres=useCatalogueMetadata(auth==='Signed in'?db:null,genreSignature,online&&auth==='Signed in',coverPriority);
  const shelfCategory=view==='movies'?'movie':view==='drama'?'drama':view==='tv'?'tv':filter;
  const seriesPreset=view==='library'&&['series-completed','watching','episodes'].includes(route.preset??'');
  const languages=useMemo(()=>[...new Set(records.map(r=>recordLanguage(r,summaryFor(r,tagGenres.items)?.originalLanguage)).filter(Boolean))].sort((a,b)=>languageLabel(a).localeCompare(languageLabel(b))),[records,tagGenres.items]);
  const baseVisible=useMemo(()=>selectRecords(records,{query,kind:seriesPreset?'tv':'all',category:shelfCategory,language,releaseYear:route.releaseYear,summaries:tagGenres.items,status:view==='watchlist'?'planned':statusFilter,collection,genre,rating:ratingFilter,favourites,rewatchOnly,watchedEpisodes,sort}),[records,query,view,shelfCategory,seriesPreset,language,route.releaseYear,tagGenres.items,statusFilter,collection,genre,ratingFilter,favourites,rewatchOnly,watchedEpisodes,sort]);
  const visible=useMemo(()=>route.tag?selectRecords(baseVisible,{tag:route.tag,liveGenres:tagGenres.index,query:'',kind:'all',status:'all',collection:'all',genre:'all',rating:'all',favourites:false,sort}):baseVisible,[baseVisible,route.tag,tagGenres.index,sort]);
  const continueWatching=useMemo(()=>records.filter(r=>r.progress.status==='watching').slice(0,12),[records]);
  // Re-rank only pending metadata between requests; do not restart on navigation/filter changes.
  useLayoutEffect(()=>{
    const first=records.find(r=>recordKey(r)===selectedKey);
    const remaining=[...records].sort((a,b)=>a.entry.title.localeCompare(b.entry.title)||a.entry.id.localeCompare(b.entry.id));
    const relevant=view==='movies'?remaining.filter(r=>r.entry.kind==='movie'):view==='drama'||view==='tv'?remaining.filter(r=>r.entry.kind==='tv'):remaining;
    coverPriority.current=Array.from(new Set([...(first?[first]:[]),...(view==='overview'?continueWatching:visible),...relevant,...remaining].map(genreIdentity).filter((key):key is string=>!!key)));
  },[records,visible,view,selectedKey,continueWatching]);

  const stats=useMemo(()=>catalogueStats(records,tagGenres.items),[records,tagGenres.items]),collections=useMemo(()=>collectionNames(records),[records]),genres=useMemo(()=>genreNames(records),[records]);
  const knownTags=useMemo(()=>libraryTags(records),[records]);
  const collectionRecord=records.find(r=>recordKey(r)===collectionTarget);
  function resetFilters(){setQuery('');setFilter('all');setStatusFilter('all');setCollection('all');setGenre('all');setRatingFilter('all');setFavourites(false);setRewatchOnly(false);setWatchedEpisodes(false);setSort('title');setLanguage('all');}
  function clearImport(){importVersion.current++;setGuided(null);setPreview(null);}
  function applyRoute(next:LibraryRoute){if(next.view!=='add')addReturn.current=null;if(next.view!=='add'&&next.view!=='settings')clearImport();setRoute(next);resetFilters();setAdvanced(['rated','favourites','episodes'].includes(next.preset??''));setHistoryPage(1);setAddSelection(null);setCollectionTarget(null);if(next.collection)setCollection('name:'+next.collection);if(next.language)setLanguage(next.language);if(next.view!=='add')clearMetadataSearch();if(next.preset==='series-completed')setStatusFilter('completed');if(next.preset==='completed'||next.preset==='watching')setStatusFilter(next.preset);if(next.preset==='rated'){setRatingFilter('rated');setSort('rating');}if(next.preset==='favourites')setFavourites(true);if(next.preset==='episodes')setWatchedEpisodes(true);
    if(!next.selectedKey&&next.view!=='add'){const previous=shelfReturn.current;shelfReturn.current=null;if(previous&&previous.view===next.view&&previous.preset===next.preset&&previous.tag===next.tag&&previous.scopeCollection===next.collection&&previous.scopeYear===next.releaseYear&&previous.scopeLanguage===next.language&&!next.unavailable){setQuery(previous.query);setFilter(previous.filter);setStatusFilter(previous.statusFilter);setCollection(previous.collection);setGenre(previous.genre);setLanguage(previous.language);setRatingFilter(previous.ratingFilter);setSort(previous.sort);setFavourites(previous.favourites);setRewatchOnly(previous.rewatchOnly);setWatchedEpisodes(previous.watchedEpisodes);setAdvanced(previous.advanced);}}}
  function go(href:string){if(window.location.pathname+window.location.search!==href)history.pushState(null,'',href);applyRoute(parseRoute(window.location.pathname,window.location.search));window.scrollTo({top:0,behavior:'instant'});}
  function navigate(next:View,preset:Preset|null=null){
    if(next==='add'&&view!=='add'){
      addReturn.current=window.location.pathname+window.location.search;
      if(browsing&&!selectedKey)shelfReturn.current={view,preset:route.preset,tag:route.tag,scopeCollection:route.collection,scopeYear:route.releaseYear,scopeLanguage:route.language,query,filter,statusFilter,collection,genre,language,ratingFilter,sort,favourites,rewatchOnly,watchedEpisodes,advanced};
    }
    if(!selectedKey)returnFocus.current=null;go(shelfUrl(next,preset));
  }
  function toggleAdd(){
    if(view!=='add'){navigate('add');return;}
    if((guided||preview)&&!window.confirm('Close Add titles and discard the unconfirmed import?'))return;
    clearImport();
    if(addReturn.current){history.back();}else{navigate('library');}
  }
  function openRecord(record:PersonalRecord){if(browsing&&!selectedKey)shelfReturn.current={view,preset:route.preset,tag:route.tag,scopeCollection:route.collection,scopeYear:route.releaseYear,scopeLanguage:route.language,query,filter,statusFilter,collection,genre,language,ratingFilter,sort,favourites,rewatchOnly,watchedEpisodes,advanced};else shelfReturn.current=null;returnFocus.current='open-'+recordKey(record);go(titleUrl(record.entry));}
  function clearFilters(){resetFilters();if(route.preset||route.tag||route.collection||route.releaseYear||route.language){history.replaceState(null,'',shelfUrl(view));setRoute(parseRoute(window.location.pathname,window.location.search));}}
  useEffect(()=>{const pop=()=>applyRoute(parseRoute(window.location.pathname,window.location.search));window.addEventListener('popstate',pop);return()=>window.removeEventListener('popstate',pop);},[]);
  const canEdit=online&&!busy&&auth==='Signed in';
  const historyEvents=view==='history'?records.flatMap(r=>r.history.map(h=>({key:recordKey(r)+':'+h.id,title:r.entry.title,date:h.date,episode:r.entry.kind==='tv'?r.entry.seasons.flatMap(s=>s.episodes).find(e=>e.id===h.episodeId)?.title:undefined}))).sort((a,b)=>(b.date??'').localeCompare(a.date??'')||a.key.localeCompare(b.key)):[];
  const historyPages=Math.max(1,Math.ceil(historyEvents.length/30)),historyCurrent=Math.min(historyPage,historyPages);
  const pageTitle=route.tag?'Tagged · '+(knownTags.find(t=>tagKey(t)===route.tag)??route.tag):route.collection?'Collection · '+(collections.find(c=>tagKey(c)===route.collection)??route.collection):view==='library'?'My library.':view==='add'?'Add a title':view==='settings'?'Master Controls':navigation.find(item=>item.id===view)?.label??'My library.';
  const pendingCount=rows.filter(dirty).length,conflictCount=rows.filter(r=>r.conflict).length;
  const connection:ConnectionState=locked?'expired':!online?'offline':loading?'checking':busy?'syncing':cloudError?'error':!db?'signed-out':conflictCount?'conflict':pendingCount?'pending':'connected';
  const connectionDetail=connection==='connected'?'Your private library is connected. Records synchronise across your devices.':connection==='offline'?'No network connection. Editing requires an online session.':connection==='error'?(notice||auth):connection==='expired'?'Your session expired. Sign in in a separate tab, then unlock this library.':connection==='conflict'?'Both versions are preserved. Review the conflict in your library.':connection==='pending'?'Unsaved edits are held in this tab. Synchronise before closing.':connection==='syncing'||connection==='checking'?'Checking the private cloud service.':authMissing?'Sign in to access your personal library.':auth;
  if(loading)return <LibraryBootstrap checking={checkingCatalogue}/>;
  return <div className="private-site" onClickCapture={e=>{if(e.target instanceof Element&&e.target.closest('a[href="/api/private/login"]')&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){try{markManualSignIn(window.sessionStorage,window.localStorage);}catch{/* ordinary manual navigation still works */}if(!e.target.closest('a[target="_blank"]')&&!signInFailure)rememberSignInRoute(route);}}}><a className="private-skip-link" href="#private-content">Skip to library</a><LibraryHeader theme={theme} onTheme={changeTheme} state={connection} details={connectionDetail+((pendingCount||conflictCount)?' '+pendingCount+' pending · '+conflictCount+' conflicts.':'')} hasLibrary={!!db} canSync={!!db&&online&&!busy} onSync={()=>{if(db)void sync(db);}} onHome={()=>navigate('library')} onSettings={()=>navigate('settings')}/>
    {db&&!locked&&<nav className="private-navigation" aria-label="Library sections">{navigation.map(item=><a href={shelfUrl(item.id)} key={item.id} aria-current={(selected&&mediaCategory(selected,summaryFor(selected,tagGenres.items)?.originalLanguage)==='drama'?'drama':view)===item.id?'page':undefined} onClick={e=>followLink(e,()=>navigate(item.id))}>{item.label}</a>)}<a className="master-nav" href={shelfUrl('settings')} aria-current={view==='settings'?'page':undefined} aria-label="Master Controls" onClick={e=>followLink(e,()=>navigate('settings'))}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="var(--screen-surface)"/><circle cx="15" cy="17" r="3" fill="var(--screen-surface)"/></svg>Master</a></nav>}
    <main className="private-main" id="private-content" tabIndex={-1}>
    {db&&!locked&&importProgress&&<ImportProgress progress={importProgress} canRetry={online&&!busy} onRetry={()=>void sync(db)} onDismiss={dismissImport}/>}
    {db&&locked?<section className="private-panel sign-in-panel"><h1>Library locked</h1><p>Your session expired or changed. Your titles are hidden. Unsaved edits remain in this tab; do not close it until you reconnect.</p><a className="primary" href="/api/private/login" target="_blank" rel="noopener noreferrer">Sign in again in a new tab</a> <button className="secondary" disabled={!online||busy} onClick={()=>void sync(db)}>Unlock library</button></section>:!db?<section className="private-panel sign-in-panel"><p className="eyebrow">YOUR PERSONAL SCREEN COLLECTION</p><h1>Every story.<br/><em>One private shelf.</em></h1>{signInFailure&&<p role="alert">{signInMessages[signInFailure]}</p>}<p>{auth}</p>{!loading&&<><a className="primary" href="/api/private/login">{signInFailure?'Try again':'Sign in with Hugging Face'}</a> {!signInFailure&&<button className="secondary" onClick={()=>window.location.reload()}>Retry</button>}</>}</section>:routeUnavailable?<section className="private-panel"><h1>Title or page not found</h1><p>This link does not identify a title available in your private library.</p><a className="primary" href={shelfUrl('library')} onClick={e=>followLink(e,()=>navigate('library'))}>Open my library</a></section>:<>
    {!selected&&<><section className="library-heading"><div><p className="eyebrow">YOUR PERSONAL SCREEN COLLECTION</p><h1>{pageTitle}</h1></div><button className="primary" type="button" aria-expanded={view==='add'} aria-controls={view==='add'?'add-title-view add-import-view':undefined} disabled={view==='add'?busy:!canEdit} onClick={toggleAdd}>{view==='add'?'− Close add titles':'+ Add titles'}</button></section>
    <div className="private-toolbar cloud-toolbar"><span>{records.length} titles · {pendingCount} pending · {conflictCount} conflicts</span></div></>}
    
    {(view==='settings'||view==='stats')&&!selected&&<nav className="master-subnav private-toolbar" aria-label="Master Controls sections"><a className={view==='stats'?'primary':'secondary'} href={shelfUrl('stats')} aria-current={view==='stats'?'page':undefined} onClick={e=>followLink(e,()=>navigate('stats'))}>Analytics</a><a className={view==='settings'?'primary':'secondary'} href={shelfUrl('settings')} aria-current={view==='settings'?'page':undefined} onClick={e=>followLink(e,()=>navigate('settings'))}>Library management</a></nav>}
    {(view==='overview'||view==='stats')&&!selected&&<>    <section className="private-stats" aria-label="Viewing statistics">{[{label:'Films completed',value:stats.moviesCompleted,href:shelfUrl('movies','completed'),action:()=>navigate('movies','completed')},{label:'Dramas completed',value:stats.dramasCompleted,href:shelfUrl('drama','completed'),action:()=>navigate('drama','completed')},{label:'TV series completed',value:stats.tvCompleted,href:shelfUrl('tv','completed'),action:()=>navigate('tv','completed')},{label:'Episodes watched',value:stats.episodesWatched,href:shelfUrl('library','episodes'),action:()=>navigate('library','episodes')},{label:'Average rating',value:stats.averageRating===null?'Unrated':stats.averageRating.toFixed(1)+' / 10',href:shelfUrl('library','rated'),action:()=>navigate('library','rated')}].map(({label,value,action,href})=><a href={href} className="stat-link" key={label} onClick={e=>followLink(e,action)}><strong>{value}</strong><span>{label}</span><span className="stat-arrow" aria-hidden="true">↗</span></a>)}</section>
    {tagGenres.checking&&<p className="private-muted" role="status">Loading catalogue metadata… {tagGenres.loaded}/{tagGenres.total} titles</p>}{view==='stats'&&<><section className="private-panel" aria-label="Watch time"><h2>Watch time</h2><p className="private-muted">Estimated viewing time for completed titles and recorded episodes, based on available runtimes. Rewatches are not counted again; untracked partial viewing and missing metadata are excluded. Hover or focus a day total to see hours and minutes.</p><div className="private-stats">{([{label:'All content',data:stats.watchTime.all},{label:'Movies',data:stats.watchTime.movie},{label:'Drama',data:stats.watchTime.drama},{label:'TV Series',data:stats.watchTime.tv}]).map(({label,data})=><div key={label}><span>{label}</span><strong className="watch-duration" tabIndex={0} aria-describedby={'watch-hours-'+label.toLowerCase().replaceAll(' ','-')}><span className="watch-duration-days">{dayDurationLabel(data.minutes)}</span><span id={'watch-hours-'+label.toLowerCase().replaceAll(' ','-')} role="tooltip" className="watch-duration-tooltip">{durationLabel(data.minutes)}</span></strong><small>{data.included} titles with runtime{data.incomplete?' · '+data.incomplete+' incomplete':''}</small></div>)}</div>{tagGenres.checking?<p role="status">Estimates updating as metadata loads.</p>:stats.watchTime.all.incomplete>0?<p className="private-muted">Some viewing time cannot be calculated from available metadata.</p>:null}</section><details className="private-panel" open><summary>Viewing history and statistics</summary><p>{stats.planned} on watchlist · {stats.favourites} favourites · {stats.loggedViews} logged viewing events · {stats.unknownDates} undated events.</p><h3>Recent viewings</h3>{stats.recent.length?<ol>{stats.recent.map(e=><li key={e.key}>{e.date} · {e.title}{e.episode?' · '+e.episode:''}</li>)}</ol>:<p>No dated viewing events yet.</p>}</details></>}
{view==='overview'&&<><section className="overview-actions"><a className="secondary" href={shelfUrl('watchlist')} onClick={e=>followLink(e,()=>navigate('watchlist'))}><strong>{stats.planned}</strong> on your watchlist</a><a className="secondary" href={shelfUrl('library','favourites')} onClick={e=>followLink(e,()=>navigate('library','favourites'))}><strong>{stats.favourites}</strong> favourites</a><a className="secondary" href={shelfUrl('history')} onClick={e=>followLink(e,()=>navigate('history'))}><strong>{stats.loggedViews}</strong> viewing events</a></section><section><div className="private-shelf-heading"><h2>Continue watching</h2><a className="secondary route-action" href={shelfUrl('library','watching')} onClick={e=>followLink(e,()=>navigate('library','watching'))}>All watching</a></div>{records.some(r=>r.progress.status==='watching')?<div className="private-grid">{continueWatching.map((r,i)=><LibraryTile priority={i<6} key={recordKey(r)} record={r} originalLanguage={summaryFor(r,tagGenres.items)?.originalLanguage} path={tagGenres.items?.get(genreIdentity(r)??'')?.poster??posterPath(r.entry)??undefined} onOpen={openRecord}/>)}</div>:<p className="private-muted">No series currently marked as watching.</p>}</section></>}
</>}
    {view==='history'&&<section className="private-panel"><h2>Viewing journal</h2>{historyEvents.length===0?<p>No viewing events yet.</p>:<ol className="viewing-journal">{historyEvents.slice((historyCurrent-1)*30,historyCurrent*30).map(h=><li key={h.key}><span>{h.date??'Undated'}</span><strong>{h.title}</strong>{h.episode&&<span>{h.episode}</span>}</li>)}</ol>}{historyPages>1&&<nav aria-label="Viewing history pages" className="private-toolbar"><button className="secondary" disabled={historyCurrent===1} onClick={()=>setHistoryPage(historyCurrent-1)}>Previous</button><span>Page {historyCurrent} of {historyPages}</span><button className="secondary" disabled={historyCurrent===historyPages} onClick={()=>setHistoryPage(historyCurrent+1)}>Next</button></nav>}</section>}
    {view==='settings'&&<section className="private-panel master-panel"><h2>Data and account</h2><p>Your personal records are stored in your private cloud library. Export a backup before major changes.</p><button className="secondary" onClick={()=>{try{download(records);}catch(error){setNotice(message(error));}}}>Export backup</button> <button className="secondary" disabled={busy||!online} onClick={()=>void signOut()}>Sign out</button> <button className="secondary" disabled={busy||!online} onClick={()=>void signOut(true)}>Sign out all devices</button></section>}
    {!online&&<p className="private-notice">Offline. Reconnect to make changes; this library does not store data on your device.</p>}
    {rows.some(dirty)&&<p className="private-notice">Unsaved edits are held in this tab only. Synchronise or export a backup before closing or refreshing.</p>}
    {view==='settings'&&<section className="private-panel master-panel"><h2>Catalogue metadata</h2><p>{tagGenres.loaded} of {tagGenres.total} linked titles loaded{tagGenres.failed?' · '+tagGenres.failed+' unavailable':''}. {tagGenres.persistent===true?'Cloud metadata cache active.':tagGenres.persistent===false?'Cloud metadata cache not enabled.':'Cloud metadata cache status unavailable.'}</p><button className="secondary" disabled={!online||busy||tagGenres.checking||!tagGenres.total} onClick={tagGenres.refresh}>Refresh catalogue metadata</button></section>}
    {view==='settings'&&legacyAvailable&&<details className="private-panel master-panel"><summary>Recover previous offline vault (optional)</summary><p>Only needed if you have unsynchronised edits from the old version. Normal cloud access requires no passphrase.</p><form onSubmit={e=>{e.preventDefault();void recoverLegacy();}}><label className="field">Previous vault passphrase<input type="password" autoComplete="off" value={recoveryPhrase} onChange={e=>setRecoveryPhrase(e.target.value)} required minLength={12} maxLength={256}/></label><button className="secondary" disabled={recovering||!online||busy||auth!=='Signed in'} type="submit">Export old vault drafts</button></form></details>}
    <div className="private-editing">
    {view==='add'&&<fieldset id="add-title-view" className="private-editing" disabled={!canEdit}><section className="private-panel private-add"><span className="detail-kicker">DISCOVER SOMETHING NEW</span><h3>Find your next film or series</h3><p>Search TMDB by title, choose a match, and add it to your private shelf.</p>
    <form className="discovery-form" onSubmit={e=>{e.preventDefault();void discover();}}><label className="field discovery-query">Title<input type="search" placeholder="Search films and TV series" required maxLength={150} value={title} onChange={e=>{setTitle(e.target.value);clearMetadataSearch();}}/></label><label className="field">Kind<select aria-label="Kind" value={kind} onChange={e=>{setKind(e.target.value as 'movie'|'tv'|'all');clearMetadataSearch();}}><option value="all">All titles</option><option value="movie">Movie</option><option value="tv">TV series</option></select></label><label className="field">Year (optional)<input type="number" min={1870} max={2200} value={year} onChange={e=>setYear(e.target.value)}/></label><button className="primary discovery-search" type="submit" disabled={searching||title.trim().length<2||title.trim().length>150}>{searching?'Searching…':'Find on TMDB'}</button></form><div className="manual-add"><span>Cannot find it? Add your own title instead.</span><button className="secondary" type="button" disabled={kind==='all'||!title.trim()} onClick={e=>void add(e)}>Add title</button></div>
    {metadataNotice&&<p role="status" aria-live="polite" className="private-metadata-feedback">{metadataNotice}</p>}
    </section>
    {metadataResults.length>0&&<section className="private-panel discovery-results"><div className="private-shelf-heading"><h3>Search results</h3><button className="secondary" onClick={clearMetadataSearch}>Close results</button></div><div className="discovery-grid">{metadataResults.map(c=><div className="metadata-match" key={c.kind+':'+c.id}><Artwork title={c.title} kind={c.kind} path={c.poster} identity={c.id}/><div><h4>{c.title}</h4><p className="private-muted">{c.kind==='movie'?'Movie':'TV series'}{c.year?' · '+c.year:''}</p>{c.synopsis&&<p className="match-description">{c.synopsis}</p>}{records.some(r=>r.entry.kind===c.kind&&providerId(r)===c.id)?<button className="secondary" onClick={()=>{const existing=records.find(r=>r.entry.kind===c.kind&&providerId(r)===c.id);if(existing)openRecord(existing);}}>In your library · Open</button>:<button className="primary" onClick={()=>chooseCandidate(c)}>Add selected title</button>}</div></div>)}</div></section>}
    </fieldset>}
    {view==='settings'&&<fieldset className="private-editing master-panel" disabled={!canEdit}><MatchQueue records={records} link={linkExisting} disabled={!canEdit||pendingCount>0}/></fieldset>}
    {(view==='add'||view==='settings')&&<fieldset id="add-import-view" className="private-editing" disabled={!canEdit}><section className={'private-panel'+(view==='settings'?' master-panel':'')}><h3>{view==='add'?'Import from Excel':'Import catalogue'}</h3><p>Upload a movie or TV spreadsheet, check with TMDB, review uncertain matches and import ready titles together. CSV and JSON backups are also supported; existing records are not overwritten.</p><details><summary>Supported file formats</summary><p>CSV columns: title, kind (movie/tv), optional year, rating, status, watch_date, notes. JSON backups merge new entries only. XLSX accepts standard headers or legacy multi-sheet lists. Formula cells and legacy XLS files are not accepted.</p></details><label className="field">Choose Excel, CSV or JSON<input type="file" accept=".xlsx,.csv,.json" onChange={e=>{const file=e.target.files?.[0];if(file)void loadFile(file);e.target.value='';}}/></label>{guided&&<div hidden={!!preview}><Suspense fallback={<p>Loading spreadsheet review…</p>}><GuidedImport initial={guided} existing={records} disabled={!canEdit} onCancel={()=>{setGuided(null);setPreview(null);}} onPreview={values=>setPreview(planImport(values,rows))}/></Suspense></div>}{preview&&<div><p>{preview.records.length} new titles; {preview.skipped.length} duplicate candidates skipped.</p><p>{preview.records.slice(0,10).map(r=>r.entry.title).join(', ')}</p><button className="primary" onClick={()=>void applyImport()}>Confirm import</button> <button className="secondary" onClick={()=>setPreview(null)}>Cancel</button></div>}</section></fieldset>}
    {browsing&&!selected&&<><section className="private-shelf editorial-shelf"><div className="private-shelf-heading"><div><p className="eyebrow">THE COLLECTION</p><h2>{view==='movies'?'Your films':view==='drama'?'Your dramas':view==='tv'?'Your series':'Browse your shelf'}</h2></div><span>{visible.length} matching titles</span></div>
    {view==='collections'&&<section className="collection-dashboard" aria-label="Your collections"><div className="collection-dashboard-heading"><div><span className="detail-kicker">CURATED BY YOU</span><h3>Your collections</h3></div><div className="collection-create-first"><label className="field">First title<select value={firstTitle} onChange={e=>setFirstTitle(e.target.value)}><option value="">Select a title</option>{records.map(r=><option key={recordKey(r)} value={recordKey(r)}>{r.entry.title} ({r.entry.kind==='movie'?'Film':'TV'})</option>)}</select></label><button type="button" className="primary" disabled={!canEdit||!firstTitle} onClick={()=>setCollectionTarget(firstTitle)}>Create collection</button></div></div><div className="collection-directory"><a className="collection-directory-card" href={shelfUrl('collections')} onClick={e=>followLink(e,()=>go(shelfUrl('collections')))}><strong>All titles</strong><small>{records.length} titles</small></a>{collections.filter(c=>validLabel(tagKey(c),80)).map(name=><div key={name} style={{display:'grid',gap:4,minWidth:0}}><a className="collection-directory-card" href={collectionUrl(name)} aria-current={route.collection===tagKey(name)?'page':undefined} onClick={e=>followLink(e,()=>go(collectionUrl(name)))}><strong>{name}</strong><small>{records.filter(r=>(r.annotations.collections??[]).some(c=>tagKey(c)===tagKey(name))).length} titles</small></a><button type="button" className="secondary" aria-label={'Delete collection '+name} disabled={!canEdit||pendingCount>0||conflictCount>0} onClick={()=>void deleteCollection(name)}>Delete collection</button></div>)}</div></section>}{route.tag&&<p className="tag-shelf-note">Showing films and series with this tag or genre. <a href={shelfUrl('library')} onClick={e=>followLink(e,()=>go(shelfUrl('library')))}>Browse all titles</a></p>}{route.tag&&(tagGenres.checking||tagGenres.failed>0||!online)&&<p role="status" className="tag-shelf-note">{tagGenres.checking?'Checking live TMDB genres…':!online?'Offline: showing saved tags and genres only.':'Some live genres could not be checked. Results may be incomplete.'}{!tagGenres.checking&&tagGenres.failed>0&&online&&<> <button className="secondary" onClick={tagGenres.retry}>Retry genres</button></>}</p>}{route.releaseYear&&<p className="tag-shelf-note">Release year: <strong>{route.releaseYear}</strong></p>}<div className="private-toolbar private-filters"><label className="field">Search<input type="search" placeholder="Search titles…" value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="field">Language<select aria-label="Language" value={language} onChange={e=>setLanguage(e.target.value)}><option value="all">All languages</option>{[...new Set([...languages,...(language!=='all'&&language!=='unknown'?[language]:[])])].map(code=><option key={code} value={code}>{languageLabel(code)}</option>)}<option value="unknown">Unknown</option></select></label>{view!=='watchlist'&&<label className="field">Watch status<select aria-label="Watch status" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="all">Any status</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>}<button type="button" className="secondary" aria-expanded={advanced} aria-controls="advanced-shelf-filters" onClick={()=>setAdvanced(!advanced)}>{advanced?'Fewer filters':'More filters'}</button>{(route.tag||route.collection||route.releaseYear||route.language||advanced||query||filter!=='all'||statusFilter!=='all'||collection!=='all'||genre!=='all'||language!=='all'||ratingFilter!=='all'||favourites||rewatchOnly||watchedEpisodes||sort!=='title')&&<button className="secondary" onClick={clearFilters}>Clear filters</button>}</div>{advanced&&<div id="advanced-shelf-filters" className="private-panel shelf-advanced" role="group" aria-label="Advanced filters"><div className="shelf-advanced-fields">{(view==='watchlist'||view==='collections'||!!route.tag||!!route.releaseYear||!!route.language)&&<label className="field">Media type<select aria-label="Media type" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All types</option>{mediaCategories.map(category=><option key={category.id} value={category.id}>{category.label}</option>)}</select></label>}<label className="field">Collection<select aria-label="Collection" value={collection==='all'?'all':'name:'+(collections.find(c=>tagKey(c)===tagKey(collection.slice(5)))??collection.slice(5))} onChange={e=>{if(route.collection){go(e.target.value==='all'?shelfUrl('collections'):collectionUrl(e.target.value.slice(5)));}else setCollection(e.target.value);}}><option value="all">All collections</option>{collections.map(c=><option value={'name:'+c} key={c}>{c}</option>)}</select></label><label className="field">Genre<select aria-label="Genre" value={genre} onChange={e=>setGenre(e.target.value)}><option value="all">All genres</option>{genres.map(g=><option value={'name:'+g} key={g}>{g}</option>)}</select></label><label className="field">Rating filter<select aria-label="Rating filter" value={ratingFilter} onChange={e=>setRatingFilter(e.target.value)}><option value="all">Any rating</option><option value="unrated">Unrated</option><option value="rated">Rated titles</option><option value="8">8–10</option><option value="5">5–10</option></select></label><label className="field">Sort by<select aria-label="Sort by" value={sort} onChange={e=>setSort(e.target.value as SortOrder)}><option value="title">Title A–Z</option><option value="rating">Highest rating</option><option value="year">Newest release</option><option value="recent">Recently viewed</option></select></label></div><div className="private-toolbar"><label className="private-check"><input type="checkbox" checked={favourites} onChange={e=>setFavourites(e.target.checked)}/> Favourites only</label><label className="private-check"><input type="checkbox" checked={rewatchOnly} onChange={e=>setRewatchOnly(e.target.checked)}/> Worth a rewatch only</label>{(view==='tv'||view==='drama'||view==='library')&&<label className="private-check"><input type="checkbox" checked={watchedEpisodes} onChange={e=>setWatchedEpisodes(e.target.checked)}/> Has watched episodes</label>}</div></div>}</section></>}
    {rows.filter(r=>r.conflict).map(row=><section className="private-panel" key={row.remote.key}><h3>Sync conflict: {row.draft?.entry.title??row.conflict?.value?.entry.title??row.remote.key}</h3><details><summary>Compare local and remote</summary><div className="private-versions"><pre>{JSON.stringify(row.draft,null,2)}</pre><pre>{JSON.stringify(row.conflict?.value,null,2)}</pre></div></details><div className="private-toolbar">{(['local','remote'] as const).map(choice=><button className="secondary" key={choice} disabled={!canEdit} onClick={()=>{if(window.confirm('Keep '+choice+' version? Export a backup first if needed.'))void db.resolve(row.remote.key,choice).then(()=>refresh(db)).then(()=>sync(db)).catch(e=>setNotice(message(e)));}}>Keep {choice}</button>)}</div></section>)}
    {browsing&&!selected&&<>{tagGenres.checking&&!route.tag&&<p role="status" className="private-muted">Loading catalogue metadata… {tagGenres.loaded}/{tagGenres.total} titles</p>}{!route.tag&&!tagGenres.checking&&tagGenres.failed>0&&online&&<p className="private-muted">Some linked title metadata is unavailable. <button className="secondary" onClick={tagGenres.retry} >Retry metadata</button></p>}{!visible.length?<section className="library-empty"><h2>{tagGenres.checking?'Checking catalogue metadata…':records.length?'No matching titles':'Your collection starts here'}</h2><p>{tagGenres.checking?'Loading linked title information.':records.length?'Try changing your filters.':'Add a film or TV series to begin.'}</p><button className="primary" disabled={!records.length&&!canEdit} onClick={()=>records.length?clearFilters():navigate('add')}>{records.length?'Reset filters':'Add your first title'}</button></section>:<div className="private-grid">{visible.map((record,i)=><LibraryTile priority={i<6} key={recordKey(record)} record={record} originalLanguage={summaryFor(record,tagGenres.items)?.originalLanguage} path={tagGenres.items?.get(genreIdentity(record)??'')?.poster??posterPath(record.entry)??undefined} onOpen={openRecord}/>)}</div>}</>}
    {selected&&<section className="record-detail"><h2 ref={detailHeading} tabIndex={-1} className="sr-only">Title details</h2><fieldset className="private-editing" disabled={!canEdit}><RecordCard drafts={drafts} key={recordKey(selected)} record={selected} summaryLanguage={summaryFor(selected,tagGenres.items)?.originalLanguage} summaryYear={summaryFor(selected,tagGenres.items)?.year} summaryPoster={summaryFor(selected,tagGenres.items)?.poster} save={save} link={linkExisting} knownTags={knownTags} go={go} openCollections={()=>setCollectionTarget(recordKey(selected))}/></fieldset></section>}
    </div>{view==='settings'&&<Credits/>}</>}
    </main><SiteFooter onCredits={db&&!locked&&view!=='settings'?()=>{navigate('settings');requestAnimationFrame(()=>document.getElementById('provider-credits')?.scrollIntoView({block:'start'}));}:undefined}/>{!locked&&collectionRecord&&<CollectionPicker drafts={drafts} record={collectionRecord} names={collections} canSave={canEdit} onSave={async names=>save({...collectionRecord,annotations:{...collectionRecord.annotations,collections:names}},collectionRecord)} onClose={()=>setCollectionTarget(null)}/>}<div className="library-toast-stack" aria-label="Library notifications">{!locked&&(notice?<LibraryToast key={'notice:'+notice} notice={{id:0,title:'Library notice',detail:notice}} persistent onDismiss={()=>setNotice('')}/>:success&&<LibraryToast key={success.id} notice={success} onDismiss={()=>setSuccess(current=>current?.id===success.id?null:current)}/>)}</div>{db&&!locked&&addSelection&&<AddTitleDialog drafts={drafts} key={addSelection.entry.id} entry={addSelection.entry} candidate={addSelection.candidate} canSave={canEdit} onSave={confirmCandidate} onCancel={()=>setAddSelection(null)}/>}</div>;
}
function LibraryTile({record,path,onOpen,originalLanguage,priority}:{record:PersonalRecord;path?:string;originalLanguage?:string;priority?:boolean;onOpen:(record:PersonalRecord)=>void}){return <article className="poster-tile"><a href={titleUrl(record.entry)} id={'open-'+recordKey(record)} className="poster-button" aria-label={'Open '+record.entry.title} onClick={e=>followLink(e,()=>onOpen(record))}><Artwork title={record.entry.title} kind={record.entry.kind} path={path} identity={record.entry.id} thumbnail priority={priority}/></a><div className="tile-caption"><h2>{record.entry.title}</h2><p>{record.entry.kind==='movie'?'Film':mediaCategory(record,originalLanguage)==='drama'?'Drama':'TV series'}{record.entry.releaseYear?' · '+record.entry.releaseYear:''}{record.annotations.favourite?' · Favourite':''}{record.annotations.rewatch?' · Worth a rewatch':''}</p><div className="tile-meta"><span className={'tile-status status-'+record.progress.status}>{record.progress.status}</span>{record.annotations.rating!==null&&<strong>{record.annotations.rating}/10</strong>}</div></div></article>;}
function RecordCard({drafts,record:r,save,link,knownTags,go,openCollections,summaryLanguage,summaryYear,summaryPoster}:{drafts:DraftStore;summaryLanguage?:string;summaryYear?:number;summaryPoster?:string;knownTags:string[];go:(url:string)=>void;openCollections:()=>void;record:PersonalRecord;save:(record:PersonalRecord,expected:PersonalRecord)=>Promise<void>;link:(record:PersonalRecord,candidate:MetadataCandidate)=>Promise<void>}){
  const [date,setDate]=useState(localViewingDate());
  const [details,setDetails]=useState<Details|null>(null),[showCast,setShowCast]=useState(false),[castOpen,setCastOpen]=useState<boolean|null>(null);
  const providerId=r.entry.sourceIds?.find(s=>s.provider==='tmdb')?.id;
  const [linkQuery,setLinkQuery]=useState(r.entry.title),[linkResults,setLinkResults]=useState<MetadataCandidate[]>([]),[linkNotice,setLinkNotice]=useState(''),[linkBusy,setLinkBusy]=useState(false);
  const linkVersion=useRef(0);
  const metadataPanel=useRef<HTMLDetailsElement>(null);
  function openMetadata(){const panel=metadataPanel.current;if(panel){panel.open=true;panel.querySelector('summary')?.focus();panel.scrollIntoView({block:'nearest'});if(!providerId&&!linkBusy&&!linkResults.length)void findLink();}}
  async function findLink(){const version=++linkVersion.current;setLinkBusy(true);setLinkResults([]);setLinkNotice('Searching TMDB…');try{const candidates=await metadata(r.entry.kind,linkQuery.trim());if(version!==linkVersion.current)return;setLinkResults(candidates);setLinkNotice(candidates.length?'Choose the matching title. Your personal records will not change.':'No matching titles.');}catch(error){if(version===linkVersion.current)setLinkNotice(message(error));}finally{if(version===linkVersion.current)setLinkBusy(false);}}
  async function selectLink(candidate:MetadataCandidate){setLinkBusy(true);try{await link(r,candidate);setLinkResults([]);setLinkNotice('Link saved. Check the cloud synchronisation status.');}catch(error){setLinkNotice(message(error));}finally{setLinkBusy(false);}}
  // Live display metadata is deliberately transient; never merge it into a personal record.
  const [liveNotice,setLiveNotice]=useState(''),[retry,setRetry]=useState(0),[detailLoading,setDetailLoading]=useState(false);
  useEffect(()=>{setDetails(null);setLiveNotice('');if(!providerId)return;const controller=new AbortController();setDetailLoading(true);
    void metadataDetails(r.entry.kind,providerId,controller.signal,true).then(result=>{if(controller.signal.aborted)return;if(result.id!==providerId||result.kind!==r.entry.kind)throw new Error('Unexpected metadata identity');setDetails(result);}).catch(error=>{if(!controller.signal.aborted)setLiveNotice(message(error));}).finally(()=>{if(!controller.signal.aborted)setDetailLoading(false);});
    return()=>controller.abort();},[providerId,r.entry.kind,retry]);
  const comments=useDraftForm(drafts,recordKey(r),'comments',{notes:r.annotations.notes});
  const fields=useDraftForm(drafts,recordKey(r),'details',{title:r.entry.title,year:r.entry.releaseYear?.toString()??'',genres:r.entry.genres.join(', '),synopsis:r.entry.synopsis??''});
  const [restoredFields]=useState(fields.dirty);
  const update=(next:PersonalRecord,saved?:()=>void)=>void save(next,r).then(saved,()=>{});
  function saveDetails(){
    const {values}=fields,genres=[...new Set(values.genres.split(',').map(x=>x.trim()).filter(Boolean))],releaseYear=values.year?Number(values.year):undefined;
    const title=values.title.trim(),synopsis=values.synopsis.trim();
    // Match the stored form first, so our own save is not mistaken for a change made elsewhere.
    fields.set('title',title);fields.set('genres',genres.join(', '));fields.set('year',releaseYear?.toString()??'');fields.set('synopsis',synopsis);
    update({...r,entry:{...r.entry,title,genres,releaseYear,synopsis:synopsis||undefined}},fields.clear);
  }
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
  const live=details?.id===providerId&&details?.kind===r.entry.kind?details:null;
  const displayLanguage=recordLanguage(r,live?.originalLanguage??summaryLanguage);
  const displayYear=r.entry.releaseYear??live?.year??summaryYear,displayGenres=displayGenresFor(live?.genres??[],r.entry.genres),displaySynopsis=r.entry.synopsis||live?.synopsis;
  const runtime=(r.entry.kind==='movie'?r.entry.runtimeMinutes:undefined)??live?.runtime;
  const seasonTotal=live?.seasonCount??(live?.seasons.length?live.seasons.filter(x=>x.number!==0).length:undefined),episodeTotal=live?.episodeCount??(live?.seasons.length?live.seasons.filter(x=>x.number!==0).reduce((sum,x)=>sum+x.episodeCount,0):undefined);
  const localSeasons=r.entry.kind==='tv'?r.entry.seasons:[];
  const seasons=live?.seasons.length?[...live.seasons].sort((a,b)=>(a.number===0?Infinity:a.number)-(b.number===0?Infinity:b.number)).map(item=>({key:'provider:'+item.number,name:item.name,count:item.episodeCount})):localSeasons.map(item=>({key:item.id,name:item.title,count:item.episodes.length})).sort((a,b)=>Number(/^specials?$/i.test(a.name.trim()))-Number(/^specials?$/i.test(b.name.trim())));
  const cast=live?.cast??[];
  const castExpanded=castOpen??mediaCategory(r,live?.originalLanguage??summaryLanguage)!=='drama';
  const allTags=recordTags(r,displayGenres),memberships=r.annotations.collections??[];
  const backdrop=scenicBackdrop(r.entry.id);
  const [failedScenery,setFailedScenery]=useState(false);
  return <article className="private-record refined-record"><div className="record-summary record-hero cinema-hero">{!failedScenery&&<img className="cinema-backdrop" alt="" aria-hidden="true" referrerPolicy="no-referrer" src={scenicUrl(backdrop.photoId)} srcSet={scenicUrl(backdrop.photoId,840)+' 840w, '+scenicUrl(backdrop.photoId)+' 1500w'} sizes="100vw" style={{objectPosition:backdrop.position}} onError={()=>setFailedScenery(true)}/>}<div className="hero-tools"><button type="button" className="hero-favourite" aria-label="Favourite" aria-pressed={r.annotations.favourite} title={r.annotations.favourite?'Remove from favourites':'Add to favourites'} onClick={()=>annotate({favourite:!r.annotations.favourite})}><svg viewBox="0 0 24 24" width="23" height="23" fill={r.annotations.favourite?'currentColor':'none'} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z"/></svg></button><nav className="hero-memberships" aria-label="In collections"><button type="button" className="secondary hero-collection-action" onClick={openCollections}>＋ Add to collection</button>{memberships.length>0&&<div className="hero-membership-list"><span><DetailCardIcon kind="collections"/> IN COLLECTIONS</span>{memberships.map(c=>validLabel(tagKey(c),80)?<a key={c} href={collectionUrl(c)} onClick={e=>followLink(e,()=>go(collectionUrl(c)))}>{c}</a>:<span key={c}>{c}</span>)}</div>}</nav></div><div className="cinema-cover"><Artwork title={r.entry.title} kind={r.entry.kind} path={live?.poster??summaryPoster??posterPath(r.entry)??undefined} identity={r.entry.id} priority/></div><div className="record-overview"><div className="cinema-heading"><p className="eyebrow">{r.entry.kind==='movie'?'MOTION PICTURE':'TELEVISION SERIES'} {displayYear??''}</p><div className="hero-title-row"><h2>{r.entry.title}</h2></div></div><div className="record-facts"><span className="record-status">{r.progress.status}</span>{r.annotations.rating!==null&&<span className="record-score"><span aria-hidden="true">★</span> {r.annotations.rating}<small>/10</small></span>}{runtime&&<span>{runtime} min{r.entry.kind==='tv'?' / episode':''}</span>}{seasonTotal!==undefined&&<span>{seasonTotal} seasons</span>}{episodeTotal!==undefined&&<span>{episodeTotal} episodes</span>}</div>{allTags.length>0&&<nav className="hero-tag-links" aria-label="Browse tags"><ul aria-label="Genres">{allTags.map(tag=><li key={tag}><a href={tagUrl(tag)} onClick={e=>followLink(e,()=>go(tagUrl(tag)))}>{tag}</a></li>)}</ul></nav>}<div className="cinema-controls"><div role="group" aria-label="Viewing status" className="cinema-choice-group"><span>Viewing status</span><div className="cinema-choices">{(r.entry.kind==='movie'?films:statuses).map(value=><button type="button" key={value} aria-pressed={r.progress.status===value} onClick={()=>status(value)}>{value}</button>)}</div></div><div role="group" aria-label="Your rating" className="cinema-choice-group"><span>My rating{ratingSummary(r.annotations.rating)&&<> · {ratingSummary(r.annotations.rating)}</>}</span><div className="cinema-choices rating-choices">{Array.from({length:10},(_,i)=><button type="button" key={i+1} aria-label={'Rate '+(i+1)+' out of 10'} aria-description={ratingLabel(i+1)} title={ratingLabel(i+1)} aria-pressed={r.annotations.rating===i+1} onClick={()=>annotate({rating:i+1})}>{i+1}</button>)}<button type="button" aria-label="Clear rating" disabled={r.annotations.rating===null} onClick={()=>annotate({rating:null})}>Clear</button></div></div></div>
    <div className="record-hero-actions"><button type="button" className="secondary hero-collection-action" aria-label="Worth a rewatch" aria-pressed={r.annotations.rewatch===true} onClick={()=>annotate({rewatch:!r.annotations.rewatch})}>{r.annotations.rewatch?'✓ Worth a rewatch':'Worth a rewatch'}</button>{!providerId&&<button type="button" className="primary" onClick={openMetadata}>Match on TMDB</button>}</div></div></div>
    <div className="record-columns"><aside className="record-side"><section className="detail-card record-information" aria-label="Title information"><DetailCardIcon kind="info"/><span className="detail-kicker">TITLE INFORMATION</span><h3>Details</h3><dl><div><dt>Release year</dt><dd>{displayYear?<a href={yearUrl(displayYear)} onClick={e=>followLink(e,()=>go(yearUrl(displayYear)))}>{displayYear}</a>:'Not set'}</dd></div><div><dt>Original language</dt><dd>{validBrowseLanguage(displayLanguage)?<a href={languageUrl(displayLanguage)} onClick={e=>followLink(e,()=>go(languageUrl(displayLanguage)))}>{languageLabel(displayLanguage)}</a>:languageLabel(displayLanguage)}</dd></div>{runtime&&<div><dt>{r.entry.kind==='tv'?'Episode runtime':'Runtime'}</dt><dd>{runtime} min</dd></div>}{seasonTotal!==undefined&&<div><dt>Seasons</dt><dd>{seasonTotal}</dd></div>}{episodeTotal!==undefined&&<div><dt>Episodes</dt><dd>{episodeTotal}</dd></div>}<div><dt>Viewing events</dt><dd>{r.history.length}</dd></div><div><dt>Metadata source</dt><dd>{providerId?'TMDB':'Not linked'}</dd></div></dl>{r.entry.kind==='tv'&&<label className="field">Library category<select aria-label="Library category" value={mediaCategory(r,live?.originalLanguage??summaryLanguage)} onChange={e=>annotate({seriesCategory:e.target.value as SeriesCategory})}><option value="drama">Drama</option><option value="tv">TV Series</option></select></label>}</section><TagEditor drafts={drafts} record={r} liveGenres={displayGenres} knownTags={knownTags} onSave={tags=>save({...r,annotations:{...r.annotations,personalTags:tags}},r)} go={go}/><section className="detail-card personal-notes"><DetailCardIcon kind="star"/><span className="detail-kicker">YOUR PERSONAL IMPRESSIONS</span><h3>Comments &amp; viewing notes</h3><div className="detail-fields"><label className="field">Notes<textarea value={comments.values.notes} maxLength={10000} onChange={e=>comments.set('notes',e.target.value)} placeholder="Memorable scenes, thoughts, or recommendations…"/></label><DraftReview form={comments} labels={{notes:'comments'}}/><button className="primary" disabled={!comments.dirty||comments.stale.length>0} onClick={()=>update({...r,annotations:{...r.annotations,notes:comments.values.notes}},comments.clear)}>Save comments</button></div></section><details className="detail-card" ref={metadataPanel} open={restoredFields||undefined}><summary>Metadata and notes</summary><div className="detail-fields">{!providerId&&<section className="link-provider detail-fields"><h4>Link to TMDB</h4><p>Match this existing title to load its artwork and live information without changing your title, rating, notes or viewing history.</p><div className="detail-inline"><label className="field">TMDB title search<input value={linkQuery} maxLength={150} onChange={e=>{linkVersion.current++;setLinkQuery(e.target.value);setLinkResults([]);setLinkNotice('');setLinkBusy(false);}}/></label><button className="secondary" disabled={linkBusy||linkQuery.trim().length<2||linkQuery.trim().length>150} onClick={()=>void findLink()}>Find matching title</button></div>{linkNotice&&<p role="status">{linkNotice}</p>}{linkResults.map(c=><div className="metadata-match" key={c.id}><Artwork title={c.title} kind={c.kind} path={c.poster} identity={c.id}/><div><h4>{c.title} {c.year??''}</h4><button className="secondary" disabled={linkBusy} onClick={()=>void selectLink(c)}>Link {c.title}</button></div></div>)}</section>}{providerId&&<p className="private-muted">Linked to TMDB. Live information appears automatically. Your own genres supplement provider genres; other personal overrides remain yours.</p>}<div className="detail-form-grid"><label className="field">Title<input value={fields.values.title} maxLength={200} onChange={e=>fields.set('title',e.target.value)}/></label><label className="field">Release year<input type="number" min={1870} max={2200} value={fields.values.year} onChange={e=>fields.set('year',e.target.value)}/></label><label className="field detail-span">Genres (comma separated)<input value={fields.values.genres} maxLength={1000} onChange={e=>fields.set('genres',e.target.value)}/></label><label className="field detail-span">Synopsis<textarea maxLength={2000} value={fields.values.synopsis} onChange={e=>fields.set('synopsis',e.target.value)}/></label></div><DraftReview form={fields} labels={{title:'title',year:'release year',genres:'genres',synopsis:'synopsis'}}/><button className="primary" disabled={fields.stale.length>0} onClick={saveDetails}>Save details</button>{!!r.annotations.personalTags?.length&&<section className="detail-fields" aria-label="Manage personal tags"><h4>Manage personal tags</h4><div className="organise-chips">{[...r.annotations.personalTags].sort((a,b)=>a.localeCompare(b,undefined,{sensitivity:'base',numeric:true})||a.localeCompare(b)).map(tag=><button type="button" className="secondary" key={tagKey(tag)} aria-label={'Remove tag '+tag} onClick={()=>annotate({personalTags:(r.annotations.personalTags??[]).filter(t=>tagKey(t)!==tagKey(tag))})}>{tag} <span aria-hidden="true">×</span></button>)}</div></section>}</div></details></aside><div className="record-content"><section className="detail-card story-card"><span className="detail-kicker">ABOUT THE STORY</span><h3>Synopsis</h3>{displaySynopsis?<p className="story-synopsis">{displaySynopsis}</p>:<p className="private-muted">{detailLoading?'Loading synopsis…':providerId?'No synopsis available.':'Match this title on TMDB to discover its synopsis, runtime and artwork.'}</p>}{liveNotice&&<div className="detail-fields"><p role="status">{liveNotice}</p><button type="button" className="secondary" onClick={()=>setRetry(n=>n+1)}>Retry metadata</button></div>}{!providerId&&<button type="button" className="secondary" onClick={openMetadata}>Find a TMDB match</button>}</section>
    {r.entry.kind==='movie'&&<section className="detail-card"><span className="detail-kicker">YOUR VIEWING JOURNAL</span><h3>Log a viewing</h3><div className="private-toolbar"><label className="field">Viewing date (optional)<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><button className="secondary" onClick={()=>update(recordViewing(r,{id:crypto.randomUUID(),date:date||null}))}>Log viewing</button></div></section>}
    <section className="detail-card cast-card" aria-label="Cast"><span className="detail-kicker">ON SCREEN</span><div className="cast-heading"><h3>Cast</h3><button type="button" className="secondary" aria-expanded={castExpanded} aria-controls="title-cast-content" onClick={()=>setCastOpen(!castExpanded)}>{castExpanded?'Hide cast':'Show cast'}</button></div><div id="title-cast-content" hidden={!castExpanded}>{cast.length?<><div className="cast-grid">{cast.slice(0,showCast?24:8).map(person=><a className="cast-person" key={person.id} href={'https://www.themoviedb.org/person/'+person.id} target="_blank" rel="noopener noreferrer" aria-label={'View '+person.name+' filmography on TMDB (opens in a new tab)'}><div className="cast-portrait"><span aria-hidden="true">{person.name.slice(0,1)}</span>{person.profile&&<img loading="lazy" decoding="async" alt="" src={'/api/private/metadata/poster?'+new URLSearchParams({path:person.profile})} onError={e=>{e.currentTarget.hidden=true;}}/>}</div><strong>{person.name}</strong>{person.character&&<small>{person.character}</small>}</a>)}</div>{cast.length>8&&<button type="button" className="secondary cast-more" aria-expanded={showCast} onClick={()=>setShowCast(v=>!v)}>{showCast?'Show less':'Show more cast'}</button>}</>:<p className="private-muted">{detailLoading?'Loading cast…':providerId?'No cast information available.':'Match this title on TMDB to see its cast.'}</p>}</div></section>
    {r.entry.kind==='tv'&&<section className="detail-card season-summary" aria-label="Seasons and episodes"><span className="detail-kicker">SERIES GUIDE</span><h3>Seasons &amp; episodes</h3>{seasons.length?<div className="season-summary-list">{seasons.map(item=><div className="season-summary-row" key={item.key}><strong>{item.name}</strong><span>{item.count} {item.count===1?'episode':'episodes'}</span></div>)}</div>:<p className="private-muted">{detailLoading?'Loading seasons…':providerId?'No season information available.':'Match this series on TMDB to see its seasons.'}</p>}</section>}
    {r.history.length>0&&<details className="detail-card"><summary>{r.history.length} viewing events</summary><ul>{r.history.map(h=><li key={h.id}>{h.date??'Unknown date'}{h.episodeId&&r.entry.kind==='tv'?' · '+(r.entry.seasons.flatMap(s=>s.episodes).find(ep=>ep.id===h.episodeId)?.title??'Unknown episode'):''}</li>)}</ul></details>}{!r.history.length&&<section className="detail-card"><span className="detail-kicker">PERSONAL HISTORY</span><h3>Viewing history</h3><p className="private-muted">No viewing events logged yet.</p></section>}</div></div>
  </article>;
}
