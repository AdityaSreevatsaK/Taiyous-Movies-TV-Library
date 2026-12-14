import type {ImportProgress as Progress} from './import-save';
export default function ImportProgress({progress,canRetry,onRetry,onDismiss}:{progress:Progress;canRetry:boolean;onRetry:()=>void;onDismiss:()=>void}){
 const {phase,total,saved,skipped,detail}=progress;
 const heading=phase==='complete'?'Import complete':phase==='paused'?'Import incomplete':phase==='preparing'?'Preparing import':phase==='verifying'?'Verifying cloud saves':'Saving imported titles';
 return <section id="import-progress" className="private-panel detail-fields" aria-label="Import progress" style={{marginBottom:12}}>
  <div aria-live="polite" aria-atomic="true"><h3>{heading}</h3><p><strong>{saved} of {total} titles saved to cloud</strong>{skipped>0?' · '+skipped+' skipped':''}</p></div>
  {total>0&&<progress aria-label="Confirmed cloud saves" value={saved} max={total} style={{width:'100%',height:12,accentColor:'var(--screen-accent)'}}/>}
  <p className="private-muted">{phase==='complete'?(total===0?'No new titles needed saving.':'Cloud verification complete. These titles are saved.'):phase==='paused'?detail:phase==='preparing'?'Checking existing titles. Keep this tab open.':phase==='verifying'?'Checking cloud acknowledgements and reconciling if needed. Keep this tab open.':'Saving up to four titles at a time. Keep this tab open.'}</p>
  {(phase==='complete'||phase==='paused')&&<div className="private-toolbar">{phase==='paused'&&progress.canRetry&&<button type="button" className="primary" disabled={!canRetry} onClick={onRetry}>Retry import sync</button>}<button type="button" className="secondary" onClick={onDismiss}>Dismiss import summary</button></div>}
 </section>;
}
