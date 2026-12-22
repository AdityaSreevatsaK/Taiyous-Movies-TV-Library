/** Unsaved form text, held in this tab's memory only. Never write it to browser storage or logs. */
type Draft={base:string;value:string};
export interface DraftView<F extends string>{values:Record<F,string>;dirty:boolean;stale:F[]}
const id=(key:string,form:string,field:string)=>JSON.stringify([key,form,field]);
export class DraftStore{
 private owner:string|null=null;
 private drafts=new Map<string,Draft>();
 get size(){return this.drafts.size;}
 /** Drafts never carry over to a different account. */
 open(owner:string){if(this.owner!==owner)this.clear();this.owner=owner;}
 clear(){this.drafts.clear();}
 /** The first edit records the saved value it started from; later edits keep that base. */
 set(key:string,form:string,field:string,value:string,saved:string){
  const at=id(key,form,field);
  if(value===saved)this.drafts.delete(at);else this.drafts.set(at,{base:this.drafts.get(at)?.base??saved,value});
 }
 /** Stale fields have a draft whose saved value has since changed to something else. */
 view<F extends string>(key:string,form:string,saved:Record<F,string>):DraftView<F>{
  const values:Record<F,string>={...saved},stale:F[]=[];let dirty=false;
  for(const field of Object.keys(saved) as F[]){
   const draft=this.drafts.get(id(key,form,field));
   if(!draft||draft.value===saved[field])continue;
   dirty=true;values[field]=draft.value;if(draft.base!==saved[field])stale.push(field);
  }
  return {values,dirty,stale};
 }
 /** Forget drafts that now match the saved record. */
 settle<F extends string>(key:string,form:string,saved:Record<F,string>){
  for(const field of Object.keys(saved) as F[]){const at=id(key,form,field);if(this.drafts.get(at)?.value===saved[field])this.drafts.delete(at);}
 }
 discard(key:string,form:string,fields:readonly string[]){for(const field of fields)this.drafts.delete(id(key,form,field));}
 /** The owner has reviewed the newer saved values and chosen to keep the typed text. */
 rebase<F extends string>(key:string,form:string,saved:Record<F,string>){
  for(const field of Object.keys(saved) as F[]){const draft=this.drafts.get(id(key,form,field));if(draft)draft.base=saved[field];}
 }
}
