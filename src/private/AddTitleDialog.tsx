import {useEffect,useRef,useState} from 'react';
import type {VideoEntry} from '../domain/types';
import type {MetadataCandidate} from './tmdb';
import {type PersonalRecord} from './records';
import {defaultInitialDetails,initialRecord,movieStatuses,seriesStatuses,type InitialDetails} from './initial-details';
import {Artwork} from './Artwork';
import type {DraftStore} from './drafts';
import {useDraftForm} from './DraftForm';
import {ratingLabel,ratingSummary} from './ratings';
import {sourceSeriesCategory,languageLabel} from './series-category';

export function AddTitleDialog({drafts,entry,candidate,canSave,onSave,onCancel}:{drafts:DraftStore;entry:VideoEntry;candidate:MetadataCandidate;canSave:boolean;onSave:(record:PersonalRecord)=>Promise<void>;onCancel:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),locked=useRef(false);
 // Each selection gets a new entry ID, so key the draft by provider identity.
 const form=useDraftForm(drafts,candidate.kind+':'+candidate.id,'add',{details:JSON.stringify(defaultInitialDetails)});
 const details=JSON.parse(form.values.details) as InitialDetails;
 const [saving,setSaving]=useState(false),[error,setError]=useState('');
 useEffect(()=>{const element=dialog.current;if(!element)return;const previous=document.activeElement;element.showModal();return()=>{element.close();if(previous instanceof HTMLElement&&previous.isConnected)previous.focus();};},[]);
 const statuses=entry.kind==='movie'?movieStatuses:seriesStatuses;
 const set=<K extends keyof InitialDetails>(key:K,value:InitialDetails[K])=>form.set('details',JSON.stringify({...details,[key]:value}));
 function cancel(){if(!locked.current){form.clear();onCancel();}}
 async function submit(skip:boolean){
  if(locked.current||!canSave)return;
  locked.current=true;setSaving(true);setError('');
  try{await onSave(initialRecord(entry,skip?defaultInitialDetails:details));form.clear();}
  catch(e){setError(e instanceof Error?e.message:'Unable to add this title');}
  finally{locked.current=false;setSaving(false);}
 }
 return <dialog ref={dialog} className="add-title-dialog" aria-labelledby="add-title-heading" aria-describedby="add-title-description" onCancel={e=>{e.preventDefault();cancel();}}>
  <div className="add-dialog-heading"><div><p className="detail-kicker">ADD TO YOUR LIBRARY</p><h2 id="add-title-heading">Personal details</h2></div><button type="button" className="add-dialog-close" aria-label="Close add title" disabled={saving} onClick={cancel}>×</button></div>
  <div className="add-dialog-title"><Artwork title={candidate.title} kind={candidate.kind} path={candidate.poster} identity={entry.id}/><div><h3>{candidate.title}</h3><p>{entry.kind==='movie'?'Movie':'TV series'}{candidate.year?' · '+candidate.year:''}{candidate.originalLanguage?' · '+languageLabel(candidate.originalLanguage):''}</p></div></div>
  <p id="add-title-description" className="private-muted">Add your viewing details now, or skip and fill them in later.</p>
  <form onSubmit={e=>{e.preventDefault();void submit(false);}}>
   <fieldset disabled={saving||!canSave} className="add-dialog-fields">
    <div role="group" aria-label="Viewing status"><span className="add-field-label">Viewing status</span><div className="add-status-options">{statuses.map(status=><button type="button" key={status} aria-pressed={details.status===status} onClick={()=>set('status',status)}>{status.charAt(0).toUpperCase()+status.slice(1)}</button>)}</div></div>
    <div role="group" aria-label="Your rating"><div className="add-rating-heading"><span className="add-field-label">Your rating</span><span className="private-muted">{ratingSummary(details.rating)||'Unrated'}</span></div><div className="add-rating-options">{Array.from({length:10},(_,i)=><button type="button" key={i+1} aria-label={'Rate '+(i+1)+' out of 10'} aria-description={ratingLabel(i+1)} title={ratingLabel(i+1)} aria-pressed={details.rating===i+1} onClick={()=>set('rating',i+1)}>{i+1}</button>)}</div><button type="button" className="add-clear-rating" disabled={details.rating===null} onClick={()=>set('rating',null)}>Clear rating</button></div>
    {entry.kind==='tv'&&<label className="field">Library category<select aria-label="Library category" value={details.seriesCategory??sourceSeriesCategory(candidate.originalLanguage)??'tv'} onChange={e=>set('seriesCategory',e.target.value as 'drama'|'tv')}><option value="drama">Drama</option><option value="tv">TV Series</option></select></label>}
    <label className="add-favourite"><input type="checkbox" checked={details.favourite} onChange={e=>set('favourite',e.target.checked)}/> Favourite</label>
    <label className="add-favourite"><input type="checkbox" checked={details.rewatch??false} onChange={e=>set('rewatch',e.target.checked)}/> Worth a rewatch</label>
    <label className="field">Notes (optional)<textarea rows={3} maxLength={10000} value={details.notes} placeholder="Your thoughts about this title…" onChange={e=>set('notes',e.target.value)}/></label>
   </fieldset>
   {error&&<p role="alert" className="add-dialog-error">{error}</p>}
   {!canSave&&!saving&&<p role="status" className="private-muted">Reconnect or finish synchronising before adding this title.</p>}
   <div className="add-dialog-actions"><button type="button" className="secondary add-cancel" disabled={saving} onClick={cancel}>Cancel</button><button type="button" className="secondary" disabled={saving||!canSave} onClick={()=>void submit(true)}>Skip &amp; add</button><button type="submit" className="primary" disabled={saving||!canSave}>{saving?'Adding…':'Add to library'}</button></div>
   <p className="add-dialog-defaults private-muted">Skipping adds the title as Planned, unrated, with no favourite or notes.</p>
  </form>
 </dialog>;
}
