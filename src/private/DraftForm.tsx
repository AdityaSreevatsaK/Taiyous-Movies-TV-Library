import {useEffect,useState} from 'react';
import type {DraftStore} from './drafts';
/** Typed text is read from the shared store, so unmounting or saving another form cannot reset it. */
export function useDraftForm<F extends string>(drafts:DraftStore,key:string,form:string,saved:Record<F,string>){
 const [,redraw]=useState(0),refresh=()=>redraw(n=>n+1);
 const view=drafts.view(key,form,saved);
 useEffect(()=>drafts.settle(key,form,saved));
 return {...view,saved,
  set(field:F,value:string){drafts.set(key,form,field,value,saved[field]);refresh();},
  clear(){drafts.discard(key,form,Object.keys(saved));refresh();},
  takeSaved(){drafts.discard(key,form,view.stale);refresh();},
  keepDraft(){drafts.rebase(key,form,saved);refresh();}
 };
}
export function DraftReview<F extends string>({form,labels}:{form:{saved:Record<F,string>;stale:F[];takeSaved:()=>void;keepDraft:()=>void};labels:Record<F,string>}){
 if(!form.stale.length)return null;
 return <div role="alert" className="detail-fields"><p>The saved version changed while you were typing. Your text is kept here but is not saved. Choose which version to use.</p>{form.stale.map(field=><p key={field}>Saved {labels[field]}: {form.saved[field]||'(empty)'}</p>)}<button type="button" className="secondary" onClick={form.takeSaved}>Use saved version</button><button type="button" className="secondary" onClick={form.keepDraft}>Keep my text</button></div>;
}
