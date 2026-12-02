import {useEffect,useRef,useState} from 'react';
import {metadata} from './client';
import {Artwork} from './Artwork';
import {recordKey,type PersonalRecord} from './records';
import type {MetadataCandidate} from './tmdb';

type Link=(record:PersonalRecord,candidate:MetadataCandidate)=>Promise<void>;
export function MatchQueue({records,link,disabled}:{records:PersonalRecord[];link:Link;disabled:boolean}){
 const [skipped,setSkipped]=useState<string[]>([]);
 const unmatched=records.filter(r=>!r.entry.sourceIds?.some(s=>s.provider==='tmdb'));
 const current=unmatched.find(r=>!skipped.includes(recordKey(r)));
 return <section className="private-panel match-queue"><h3>Match imported titles</h3><p>{unmatched.length} titles without a TMDB link. Review one title at a time; no automatic matches or changes to your ratings, notes or history.</p>
 {disabled&&<p className="private-muted">Synchronise pending changes before linking another title.</p>}
 {current?<QueueItem key={recordKey(current)} record={current} disabled={disabled} link={link} skip={()=>setSkipped(previous=>[...previous,recordKey(current)])}/>:<p>{unmatched.length?'All remaining titles skipped for this session.':'All titles are linked.'}</p>}
 {skipped.length>0&&<button className="secondary" type="button" onClick={()=>setSkipped([])}>Revisit skipped titles</button>}
 </section>;
}
function QueueItem({record,link,skip,disabled}:{record:PersonalRecord;link:Link;skip:()=>void;disabled:boolean}){
 const [query,setQuery]=useState(record.entry.title.slice(0,150)),[results,setResults]=useState<MetadataCandidate[]>([]),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const request=useRef<AbortController|null>(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 function change(value:string){request.current?.abort();setQuery(value);setResults([]);setNotice('');setBusy(false);}
 async function search(){
  request.current?.abort();const controller=new AbortController();request.current=controller;
  setBusy(true);setNotice('Searching TMDB…');setResults([]);
  try{
   const matches=await metadata(record.entry.kind,query.trim(),controller.signal);
   if(!controller.signal.aborted){setResults(matches);setNotice(matches.length?'Select the correct match below.':'No matching titles. Try a different search or skip.');}
  }catch(error){if(!controller.signal.aborted)setNotice(error instanceof Error?error.message:'Search failed');}
  finally{if(!controller.signal.aborted)setBusy(false);}
 }
 async function choose(candidate:MetadataCandidate){setBusy(true);try{await link(record,candidate);setResults([]);setNotice('Link saved locally; check cloud status.');}catch(error){setNotice(error instanceof Error?error.message:'Link failed');}finally{setBusy(false);}}
 return <div className="queue-item"><h4>{record.entry.title}</h4><p className="private-muted">{record.entry.kind==='movie'?'Film':'TV series'}{record.entry.releaseYear?' · '+record.entry.releaseYear:''}</p>
 <div className="private-toolbar"><label className="field">Title to match<input value={query} maxLength={150} onChange={e=>change(e.target.value)}/></label><button className="primary" type="button" disabled={disabled||busy||query.trim().length<2} onClick={()=>void search()}>Find match</button><button className="secondary" type="button" disabled={busy} onClick={skip}>Skip title</button></div>
 {notice&&<p role="status">{notice}</p>}
 {results.map(c=><div className="metadata-match" key={c.id}><Artwork title={c.title} kind={c.kind} path={c.poster} identity={c.id}/><div><h4>{c.title} {c.year??''}</h4><button type="button" className="secondary" disabled={disabled||busy} onClick={()=>void choose(c)}>Link {c.title}</button></div></div>)}
 </div>;
}
