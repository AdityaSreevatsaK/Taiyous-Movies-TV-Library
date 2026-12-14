import {useEffect,useMemo,useRef,useState} from 'react';
import {metadata} from './client';
import {buildImported,languageName,normalTitle,suggestedMatch,type ExtractedRow} from './guided-import';
import type {MetadataCandidate} from './tmdb';
import type {PersonalRecord} from './records';
import type {WatchStatus} from '../domain/types';

type Checked={matches:MetadataCandidate[];chosen?:MetadataCandidate;error?:string;manual?:boolean};
const nameKey=(r:ExtractedRow)=>r.kind+':'+normalTitle(r.title);
const pageSize=12;
const galleryStyle={display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,260px),1fr))',gap:10};
const posterStyle={width:64,height:96,objectFit:'cover' as const,borderRadius:6,flexShrink:0,background:'var(--screen-pale)'};
function Poster({candidate}:{candidate?:MetadataCandidate}){
 const [failed,setFailed]=useState<string>();
 return candidate?.poster&&failed!==candidate.poster?<img alt="" loading="lazy" decoding="async" style={posterStyle} src={'/api/private/metadata/poster?'+new URLSearchParams({path:candidate.poster})} onError={()=>setFailed(candidate.poster)}/>:<span style={{...posterStyle,display:'grid',placeItems:'center',textAlign:'center',fontSize:11}}>No cover</span>;
}
function MatchLabel({candidate}:{candidate:MetadataCandidate}){
 return <span style={{display:'grid',gap:3,minWidth:0,overflowWrap:'anywhere',textAlign:'left'}}><strong>{candidate.title}</strong><small>{candidate.year??'Year unknown'} · {languageName(candidate.originalLanguage)}</small><small>{candidate.kind==='movie'?'Movie':'TV series'}</small>{candidate.originalTitle&&candidate.originalTitle!==candidate.title&&<small>{candidate.originalTitle}</small>}</span>;
}

function CandidateChoices({matches,onChoose}:{matches:MetadataCandidate[];onChoose:(candidate:MetadataCandidate)=>void}){
 const [expanded,setExpanded]=useState(false);
 return <div className="detail-fields" aria-label="TMDB candidates">{matches.slice(0,expanded?matches.length:3).map(m=><button type="button" key={m.id} className="secondary" style={{display:'flex',gap:9,alignItems:'center',whiteSpace:'normal',minWidth:0}} onClick={()=>onChoose(m)}><Poster candidate={m}/><MatchLabel candidate={m}/></button>)}{matches.length>3&&<button type="button" className="secondary" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'Show fewer matches':'Show all '+matches.length+' matches'}</button>}</div>;
}

export default function GuidedImport({initial,existing,onPreview,onCancel,disabled}:{initial:ExtractedRow[];existing:PersonalRecord[];onPreview:(records:PersonalRecord[])=>void;onCancel:()=>void;disabled:boolean}){
 const [rows,setRows]=useState(initial),[checks,setChecks]=useState<Record<string,Checked>>({}),[excluded,setExcluded]=useState<Set<string>>(new Set()),[sheet,setSheet]=useState('all'),[filter,setFilter]=useState('review'),[blankPlanned,setBlankPlanned]=useState(false),[busy,setBusy]=useState(false),[started,setStarted]=useState(false),[notice,setNotice]=useState(''),[page,setPage]=useState(1);
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>active.current?.abort(),[]);
 useEffect(()=>{if(disabled)active.current?.abort();},[disabled]);
 const resolved=useMemo(()=>rows.map(r=>({...r,status:r.status||(!r.rawStatus&&blankPlanned?'planned':'')} as ExtractedRow)),[rows,blankPlanned]);
 const existingNames=useMemo(()=>new Set(existing.map(r=>r.entry.kind+':'+normalTitle(r.entry.title))),[existing]);
 const existingProviders=useMemo(()=>new Set(existing.flatMap(r=>(r.entry.sourceIds??[]).filter(s=>s.provider==='tmdb').map(s=>r.entry.kind+':'+s.id))),[existing]);
 const scoped=resolved.filter(r=>sheet==='all'||r.sheet===sheet);
 const providerKey=(r:ExtractedRow)=>checks[r.id]?.chosen?r.kind+':'+checks[r.id]!.chosen!.id:undefined;
 const already=(r:ExtractedRow)=>existingNames.has(nameKey(r))||!!providerKey(r)&&existingProviders.has(providerKey(r)!);
 const names=new Map<string,number>(),providers=new Map<string,number>();
 for(const r of resolved){if(excluded.has(r.id)||already(r))continue;const name=nameKey(r),provider=providerKey(r);names.set(name,(names.get(name)??0)+1);if(provider)providers.set(provider,(providers.get(provider)??0)+1);}
 const duplicate=(r:ExtractedRow)=>(names.get(nameKey(r))??0)>1||!!providerKey(r)&&(providers.get(providerKey(r)!)??0)>1;
 const readyIds=new Set<string>();
 for(const r of scoped){const result=checks[r.id];if(excluded.has(r.id)||already(r)||duplicate(r)||!result||!result.chosen&&!result.manual)continue;try{buildImported(r,result.chosen,'review-id');readyIds.add(r.id);}catch{/* Row needs correction. */}}
 const selected=scoped.filter(r=>!excluded.has(r.id)&&!already(r));
 const pending=selected.filter(r=>r.title.trim().length>=2&&r.title.trim().length<=150&&(!checks[r.id]||checks[r.id]!.error));
 const review=selected.filter(r=>!readyIds.has(r.id));
 const skipped=scoped.filter(r=>excluded.has(r.id)||already(r));
 const filtered=filter==='ready'?scoped.filter(r=>readyIds.has(r.id)):filter==='skipped'?skipped:filter==='all'?scoped:review;
 const pages=Math.max(1,Math.ceil(filtered.length/pageSize)),currentPage=Math.min(page,pages);
 const update=(id:string,patch:Partial<ExtractedRow>)=>{setRows(old=>old.map(r=>r.id===id?{...r,...patch}:r));if('title'in patch||'kind'in patch||'year'in patch)setChecks(old=>{const next={...old};delete next[id];return next;});};
 function choose(row:ExtractedRow,candidate?:MetadataCandidate,manual=false){setChecks(old=>({...old,[row.id]:{matches:old[row.id]?.matches??[],chosen:candidate,manual}}));}
 async function check(){
  if(active.current||disabled)return;const controller=new AbortController();active.current=controller;setBusy(true);setStarted(true);setFilter('review');setPage(1);let completed=0;
  setNotice('Checking 0 of '+pending.length+' titles…');
  const searches=new Map<string,MetadataCandidate[]>();
  try{for(const row of pending){if(controller.signal.aborted)break;try{
    const key=nameKey(row),matches=searches.get(key)??await metadata(row.kind,row.title,controller.signal);if(controller.signal.aborted)break;
    searches.set(key,matches);setChecks(old=>({...old,[row.id]:{matches,chosen:suggestedMatch(row,matches)}}));
   }catch(error){if(controller.signal.aborted)break;setChecks(old=>({...old,[row.id]:{matches:[],error:error instanceof Error?error.message:'TMDB unavailable'}}));setNotice('TMDB check stopped. Review completed matches or retry remaining titles.');return;}
   completed++;setNotice('Checked '+completed+' of '+pending.length+' titles.');
  }if(controller.signal.aborted)setNotice('Check stopped. Completed matches retained.');else setNotice('Matching complete. Confident matches are ready to import.');
  }finally{if(active.current===controller){active.current=null;setBusy(false);}}
 }
 function preview(){try{onPreview(scoped.filter(r=>readyIds.has(r.id)).map(row=>buildImported(row,checks[row.id]!.chosen)));}catch(error){setNotice(error instanceof Error?error.message:'Invalid import');}}
 return <section aria-label="Spreadsheet review" className="detail-fields">
  <h3>Match your titles</h3><p>{rows.length} extracted rows · {new Set(rows.map(r=>r.sheet)).size} worksheets. Confident matches are selected automatically; only uncertain rows need attention.</p>
  <div className="private-toolbar"><label className="field">Worksheet<select value={sheet} disabled={busy} onChange={e=>{setSheet(e.target.value);setPage(1);}}><option value="all">All worksheets</option>{[...new Set(rows.map(r=>r.sheet))].map(s=><option key={s}>{s}</option>)}</select></label><label className="private-check"><input type="checkbox" disabled={busy} checked={blankPlanned} onChange={e=>setBlankPlanned(e.target.checked)}/>Blank status means Planned</label></div>
  <p aria-live="polite">{readyIds.size} ready · {review.length} need review · {skipped.length} skipped · {pending.length} awaiting TMDB checks</p>
  <div className="private-toolbar"><button type="button" className="primary" disabled={busy||disabled||!pending.length} onClick={()=>void check()}>Check with TMDB</button>{busy&&<button type="button" className="secondary" onClick={()=>active.current?.abort()}>Stop checking</button>}<button type="button" className="secondary" disabled={busy} onClick={onCancel}>Cancel review</button><button type="button" className="primary" disabled={busy||disabled||!readyIds.size} onClick={preview}>Import ready titles ({readyIds.size})</button></div>
  {notice&&<p role="status">{notice}</p>}
  {busy?<p>Matching titles. You do not need to review each successful match.</p>:<>
  <div className="private-toolbar" aria-label="Match filters">{[['review','Needs review ('+review.length+')'],['ready','Ready ('+readyIds.size+')'],['skipped','Skipped ('+skipped.length+')'],['all','All titles ('+scoped.length+')']].map(([id,label])=><button type="button" key={id} className={filter===id?'primary':'secondary'} aria-pressed={filter===id} onClick={()=>{setFilter(id!);setPage(1);}}>{label}</button>)}</div>
  {!started&&filter==='review'&&pending.length>0?<p>Start the TMDB check to find covers and matches. Use All titles to edit source information before checking.</p>:<>
  {!filtered.length&&<p>{filter==='review'?'No titles need review. You can proceed with the ready titles.':'No titles in this group.'}</p>}
  <div style={galleryStyle}>{filtered.slice((currentPage-1)*pageSize,currentPage*pageSize).map(row=>{const result=checks[row.id],chosen=result?.chosen,done=readyIds.has(row.id),skip=already(row),omit=excluded.has(row.id);const display=chosen??(result?.matches.length===1?result.matches[0]:undefined);
   return <article className="private-panel detail-fields" key={row.id} aria-label={row.title} style={{padding:12,gap:8,overflowWrap:'anywhere'}}>
   <div style={{display:'flex',gap:10,alignItems:'flex-start'}}><Poster candidate={display}/><div style={{minWidth:0,flex:1}}><strong>{row.title}</strong><div className="private-muted">{row.kind==='movie'?'Movie':'TV series'} · {row.year||'Year unknown'}{row.language?' · '+row.language:''}</div><div className="private-muted">{row.status||'Status needs review'} · {row.sheet}</div>{display&&<div className="private-muted">TMDB: {display.title} · {display.year??'Year unknown'} · {languageName(display.originalLanguage)}</div>}<strong>{skip?'Already in library':omit?'Excluded':done?'Ready':duplicate(row)?'Possible duplicate':!row.status?'Status needs review':result?.error?'Search failed':result?.matches.length?'Choose a match':result?'No match found':'Not checked'}</strong></div></div>
   {!skip&&<label className="private-check"><input type="checkbox" checked={!omit} onChange={e=>setExcluded(old=>{const next=new Set(old);if(e.target.checked)next.delete(row.id);else next.add(row.id);return next;})}/>Include title</label>}
   {!done&&!skip&&!omit&&<>
    {result?.error&&<p>{result.error}</p>}
    {duplicate(row)&&<p>Exclude the other copy or change its match.</p>}
    {result?.matches.length&&!chosen&&!result.manual? <CandidateChoices matches={result.matches} onChoose={m=>choose(row,m)}/>:null}
    {!row.status&&<label className="field">Viewing status<select value={row.status} onChange={e=>update(row.id,{status:e.target.value as WatchStatus|''})}><option value="">Needs review</option>{(row.kind==='movie'?['planned','completed','dropped']:['planned','watching','completed','paused','dropped']).map(s=><option key={s}>{s}</option>)}</select></label>}
    {!chosen&&!result?.manual&&<button type="button" className="secondary" onClick={()=>choose(row,undefined,true)}>Import without TMDB link</button>}
   </>}
   {!skip&&<details><summary>Edit / change match</summary><div className="detail-fields"><label className="field">Title<input value={row.title} maxLength={200} onChange={e=>update(row.id,{title:e.target.value})}/></label><label className="field">Media type<select value={row.kind} onChange={e=>update(row.id,{kind:e.target.value as 'movie'|'tv',status:''})}><option value="movie">Movie</option><option value="tv">TV series</option></select></label><label className="field">Year<input value={row.year} maxLength={40} onChange={e=>update(row.id,{year:e.target.value})}/></label><label className="field">Viewing status<select value={row.status} onChange={e=>update(row.id,{status:e.target.value as WatchStatus|''})}><option value="">Needs review</option>{(row.kind==='movie'?['planned','completed','dropped']:['planned','watching','completed','paused','dropped']).map(s=><option key={s}>{s}</option>)}</select></label>{result&&<label className="field">TMDB match<select value={result.manual?'manual':chosen?.id??''} onChange={e=>choose(row,result.matches.find(m=>m.id===e.target.value),e.target.value==='manual')}><option value="">Choose match</option>{result.matches.map(m=><option key={m.id} value={m.id}>{m.title} ({m.year??'unknown'}) · {languageName(m.originalLanguage)}</option>)}<option value="manual">Import without TMDB link</option></select></label>}{chosen&&<a href={'https://www.themoviedb.org/'+chosen.kind+'/'+chosen.id} target="_blank" rel="noreferrer">Open TMDB match</a>}{row.notes&&<details><summary>Source notes</summary><p>{row.notes}</p></details>}</div></details>}
   </article>;})}</div>
  {pages>1&&<div className="private-toolbar"><button type="button" className="secondary" disabled={currentPage<=1} onClick={()=>setPage(currentPage-1)}>Previous titles</button><span>Page {currentPage} of {pages}</span><button type="button" className="secondary" disabled={currentPage>=pages} onClick={()=>setPage(currentPage+1)}>Next titles</button></div>}
  </>}
  </>}
  <p>Only ready titles in the selected worksheet scope will be imported. Unresolved titles and duplicates are left out. Your existing records are never overwritten.</p>
 </section>;
}
