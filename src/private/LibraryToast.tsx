import {useEffect,useRef} from 'react';
import type {PersonalRecord} from './records';
import {same} from './sync';

export interface ToastMessage {id:number;title:string;detail:string}
export function describeSave(next:PersonalRecord,previous:PersonalRecord|null):string{
 if(!previous)return 'Added to your library';
 const a=next.annotations,b=previous.annotations;
 if(a.favourite!==b.favourite)return a.favourite?'Added to favourites':'Removed from favourites';
 if(a.rating!==b.rating)return a.rating===null?'Rating cleared':'Rating saved';
 if(next.progress.status!==previous.progress.status)return 'Viewing status updated';
 if(!same(a.collections??[],b.collections??[]))return (a.collections??[]).length>(b.collections??[]).length?'Added to collection':'Removed from collection';
 if(a.notes!==b.notes)return 'Comments saved';
 if(!same(next.history,previous.history))return 'Viewing logged';
 if(!same(next.entry.sourceIds??[],previous.entry.sourceIds??[]))return 'TMDB match saved';
 return 'Details saved';
}
export function LibraryToast({notice,persistent=false,onDismiss}:{notice:ToastMessage;persistent?:boolean;onDismiss:()=>void}){
 const dismiss=useRef(onDismiss);dismiss.current=onDismiss;
 useEffect(()=>{if(persistent)return;const timer=window.setTimeout(()=>dismiss.current(),4500);return()=>window.clearTimeout(timer);},[notice.id,persistent]);
 return <div className={'library-toast '+(persistent?'library-toast-notice':'library-toast-success')} role="status" aria-live="polite" aria-label={persistent?'Library notice':'Library update'}><span className="library-toast-symbol" aria-hidden="true">{persistent?'!':'✓'}</span><span className="library-toast-copy"><strong>{notice.title}</strong><small>{notice.detail}</small></span><button type="button" className="library-toast-dismiss" aria-label="Dismiss notification" onClick={onDismiss}>×</button></div>;
}
