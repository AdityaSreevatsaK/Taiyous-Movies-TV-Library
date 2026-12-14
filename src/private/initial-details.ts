import type {MovieStatus,TelevisionStatus,VideoEntry} from '../domain/types';
import {newPersonalRecord,parsePersonalRecord,type PersonalRecord} from './records';
export const movieStatuses:readonly MovieStatus[]=['planned','completed','dropped'];
export const seriesStatuses:readonly TelevisionStatus[]=['planned','watching','completed','paused','dropped'];
export type InitialDetails={status:MovieStatus|TelevisionStatus;rating:number|null;favourite:boolean;rewatch?:boolean;seriesCategory?:'drama'|'tv';notes:string};
export const defaultInitialDetails:Readonly<InitialDetails>={status:'planned',rating:null,favourite:false,notes:''};
/** Record only the owner's explicit choices; never infer a viewing date or watched episodes. */
export function initialRecord(entry:VideoEntry,details:Readonly<InitialDetails>=defaultInitialDetails,now=new Date().toISOString()):PersonalRecord{
 const record=newPersonalRecord(entry,now);
 const {status,rating,favourite,rewatch,notes,seriesCategory}=details;
 if(record.progress.kind==='movie'){
  if(!movieStatuses.includes(status as MovieStatus))throw new Error('Invalid film status');
  return parsePersonalRecord({...record,progress:{...record.progress,status,watched:status==='completed'},annotations:{...record.annotations,rating,favourite,notes,...(rewatch===undefined?{}:{rewatch})}});
 }
 if(!seriesStatuses.includes(status))throw new Error('Invalid series status');
 return parsePersonalRecord({...record,progress:{...record.progress,status},annotations:{...record.annotations,rating,favourite,notes,...(rewatch===undefined?{}:{rewatch}),...(seriesCategory===undefined?{}:{seriesCategory})}});
}
