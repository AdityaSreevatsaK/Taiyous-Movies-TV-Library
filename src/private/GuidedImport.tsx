import {useEffect,useRef,useState} from 'react';
import {metadata} from './client';
import {buildImported,normalTitle,suggestedMatch,type ExtractedRow} from './guided-import';
import type {MetadataCandidate} from './tmdb';
import type {PersonalRecord} from './records';
import type {WatchStatus} from '../domain/types';

type Checked={matches:MetadataCandidate[];chosen?:MetadataCandidate;error?:string;manual?:boolean};
export default function GuidedImport({initial,existing,onPreview,onCancel,disabled}:{initial:ExtractedRow[];existing:PersonalRecord[];onPreview:(records:PersonalRecord[])=>void;onCancel:()=>void;disabled:boolean}){
 const [rows,setRows]=useState(initial),[checks,setChecks]=useState<Record<string,Checked>>({}),[excluded,setExcluded]=useState<Set<string>>(new Set()),[sheet,setSheet]=useState('all'),[filter,setFilter]=useState('all'),[blankPlanned,setBlankPlanned]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[page,setPage]=useState(1);
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>active.current?.abort(),[]);
 useEffect(()=>{if(disabled)active.current?.abort();},[disabled]);
 const resolved=rows.map(r=>({...r,status:r.status||(!r.rawStatus&&blankPlanned?'planned':'')} as ExtractedRow));
 const existingNames=new Set(existing.map(r=>r.entry.kind+':'+normalTitle(r.entry.title)));
 const existingProviders=new Set(existing.flatMap(r=>(r.entry.sourceIds??[]).filter(s=>s.provider==='tmdb').map(s=>r.entry.kind+':'+s.id)));
 const key=(r:ExtractedRow)=>r.kind+':'+normalTitle(r.title);
 const duplicate=(r:ExtractedRow)=>existingNames.has(key(r))||resolved.some(other=>other.id!==r.id&&!excluded.has(other.id)&&(key(other)===key(r)||!!checks[r.id]?.chosen&&other.kind===r.kind&&checks[other.id]?.chosen?.id===checks[r.id]?.chosen?.id))||!!checks[r.id]?.chosen&&existingProviders.has(r.kind+':'+checks[r.id]!.chosen!.id);
 const ready=(r:ExtractedRow)=>{if(excluded.has(r.id)||duplicate(r)||!checks[r.id]||!checks[r.id]!.chosen&&!checks[r.id]!.manual)return false;try{buildImported(r,checks[r.id]!.chosen,'review-id');return true;}catch{return false;}};
 const selected=resolved.filter(r=>!excluded.has(r.id)&&(sheet==='all'||r.sheet===sheet));
 const filtered=resolved.filter(r=>(sheet==='all'||r.sheet===sheet)&&(filter==='all'||(filter==='review'?!ready(r)&&!excluded.has(r.id):ready(r))));
 const pending=selected.filter(r=>!existingNames.has(key(r))&&r.title.trim().length>=2&&r.title.trim().length<=150&&(!checks[r.id]||checks[r.id]!.error));
 const update=(id:string,patch:Partial<ExtractedRow>)=>{setRows(old=>old.map(r=>r.id===id?{...r,...patch}:r));if('title'in patch||'kind'in patch||'year'in patch)setChecks(old=>{const next={...old};delete next[id];return next;});};
 async function check(){
  if(active.current||disabled)return;const controller=new AbortController();active.current=controller;setBusy(true);let completed=0;
  // Sequential provider search avoids bursty bulk calls; only title and media kind leave the browser.
  try{for(const row of pending){if(controller.signal.aborted)break;try{
    const matches=await metadata(row.kind,row.title,controller.signal);if(controller.signal.aborted)break;
    setChecks(old=>({...old,[row.id]:{matches,chosen:suggestedMatch(row,matches)}}));
   }catch(error){if(controller.signal.aborted)break;setChecks(old=>({...old,[row.id]:{matches:[],error:error instanceof Error?error.message:'TMDB unavailable'}}));setNotice('TMDB check stopped. Review completed rows or retry remaining titles.');return;}
   completed++;setNotice('Checked '+completed+' of '+pending.length+' titles.');
  }}finally{if(active.current===controller){active.current=null;setBusy(false);}}
 }
 function preview(){try{const list=selected.filter(ready).map(row=>buildImported(row,checks[row.id]!.chosen));onPreview(list);}catch(error){setNotice(error instanceof Error?error.message:'Invalid import');}}
 return <section aria-label="Spreadsheet review" className="detail-fields">
  <p>{rows.length} extracted rows · {new Set(rows.map(r=>r.sheet)).size} worksheets. Existing titles are skipped, not overwritten. Blank statuses need review; IMDb and Rotten Tomatoes are source notes, not personal ratings.</p>
  <div className="private-toolbar"><label className="field">Worksheet<select value={sheet} disabled={busy} onChange={e=>{setSheet(e.target.value);setPage(1);}}><option value="all">All worksheets</option>{[...new Set(rows.map(r=>r.sheet))].map(s=><option key={s}>{s}</option>)}</select></label><label className="field">Review filter<select value={filter} onChange={e=>{setFilter(e.target.value);setPage(1);}}><option value="all">All rows</option><option value="review">Needs review</option><option value="ready">Ready</option></select></label><label className="private-check"><input type="checkbox" disabled={busy} checked={blankPlanned} onChange={e=>setBlankPlanned(e.target.checked)}/>Blank status means Planned</label></div>
  <p>{selected.filter(ready).length} ready · {selected.filter(r=>duplicate(r)).length} possible duplicates · {pending.length} awaiting TMDB checks</p>
  <div className="private-toolbar"><button type="button" className="primary" disabled={busy||disabled||!pending.length} onClick={()=>void check()}>Check with TMDB</button>{busy&&<button type="button" className="secondary" onClick={()=>active.current?.abort()}>Stop checking</button>}<button type="button" className="secondary" disabled={busy} onClick={onCancel}>Cancel review</button></div>
  {notice&&<p role="status">{notice}</p>}
  {filtered.slice((page-1)*20,page*20).map(row=>{const result=checks[row.id];return <section className="private-panel detail-fields" key={row.id}>
   <strong>{row.title} · {row.sheet}</strong><p className="private-muted">Source: {row.rawStatus||'Blank'}{row.language?' · '+row.language:''}{row.episodes?' · '+row.episodes:''}</p>
   <label className="private-check"><input type="checkbox" checked={!excluded.has(row.id)} disabled={busy} onChange={e=>setExcluded(old=>{const next=new Set(old);if(e.target.checked)next.delete(row.id);else next.add(row.id);return next;})}/>Include row</label>
   <div className="private-toolbar"><label className="field">Title<input value={row.title} disabled={busy} maxLength={200} onChange={e=>update(row.id,{title:e.target.value})}/></label><label className="field">Media type<select value={row.kind} disabled={busy} onChange={e=>update(row.id,{kind:e.target.value as 'movie'|'tv',status:''})}><option value="movie">Movie</option><option value="tv">TV series</option></select></label><label className="field">Year<input value={row.year} disabled={busy} maxLength={40} onChange={e=>update(row.id,{year:e.target.value})}/></label><label className="field">Viewing status<select value={row.status} disabled={busy} onChange={e=>update(row.id,{status:e.target.value as WatchStatus|''})}><option value="">Needs review</option>{(row.kind==='movie'?['planned','completed','dropped']:['planned','watching','completed','paused','dropped']).map(s=><option key={s}>{s}</option>)}</select></label></div>
   {row.notes&&<details><summary>Source notes</summary><p>{row.notes}</p></details>}
   {duplicate(row)&&<p role="status">Possible duplicate: exclude another copy or keep the existing record.</p>}
   {result?.error&&<p>{result.error}</p>}{!result&&!existingNames.has(key(row))&&(row.title.trim().length<2||row.title.trim().length>150)&&<p>Shorten or correct the search title before checking TMDB.</p>}
   {result&&<label className="field">TMDB match<select value={result.manual?'manual':result.chosen?.id??''} disabled={busy} onChange={e=>setChecks(old=>({...old,[row.id]:{...result,chosen:result.matches.find(m=>m.id===e.target.value),manual:e.target.value==='manual'}}))}><option value="">Choose match / needs review</option>{result.matches.map(m=><option key={m.id} value={m.id}>{m.title} ({m.year??'unknown year'}) · TMDB {m.id}</option>)}<option value="manual">Import without TMDB link</option></select></label>}
   {result?.chosen&&<a href={'https://www.themoviedb.org/'+result.chosen.kind+'/'+result.chosen.id} target="_blank" rel="noreferrer">Review TMDB match</a>}
   {!result&&<button type="button" className="secondary" disabled={busy} onClick={()=>setChecks(old=>({...old,[row.id]:{matches:[],manual:true}}))}>Import without TMDB link</button>}
  </section>;})}
  <div className="private-toolbar"><button type="button" className="secondary" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Previous rows</button><span>Page {page} of {Math.max(1,Math.ceil(filtered.length/20))}</span><button type="button" className="secondary" disabled={page*20>=filtered.length} onClick={()=>setPage(p=>p+1)}>Next rows</button></div>
  <p>Only ready, included rows in the selected worksheet scope enter the final preview. Unresolved and excluded rows are not imported.</p><button type="button" className="primary" disabled={busy||disabled||!selected.some(ready)} onClick={preview}>Review ready titles</button>
 </section>;
}
