import type {ExtractedRow} from './guided-import';
import type {MetadataCandidate} from './tmdb';

export const IMPORT_SEARCH_CONCURRENCY=4;
export const IMPORT_SEARCH_START_INTERVAL=100;
type Search=(kind:ExtractedRow['kind'],title:string,signal:AbortSignal)=>Promise<MetadataCandidate[]>;
type Outcome={state:'complete'|'stopped'|'failed';completed:number;error?:string};

function wait(ms:number,signal:AbortSignal):Promise<void>{
 if(ms<=0||signal.aborted)return Promise.resolve();
 return new Promise(resolve=>{
  const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',finish);resolve();};
  const timer=setTimeout(finish,ms);
  signal.addEventListener('abort',finish,{once:true});
 });
}

/** One request per identical query/kind; bound concurrency and stagger starts.
 * A provider failure stops new requests (including rate-limit responses).
 * Already-running successes are retained; no automatic retry storm. */
export async function runImportSearches(rows:readonly ExtractedRow[],search:Search,signal:AbortSignal,onMatches:(row:ExtractedRow,matches:MetadataCandidate[])=>void,onError:(row:ExtractedRow,error:string)=>void,onProgress:(done:number,total:number)=>void):Promise<Outcome>{
 const groups=new Map<string,ExtractedRow[]>();
 for(const row of rows){const key=JSON.stringify([row.kind,row.title.trim().normalize('NFC').toLowerCase()]);const group=groups.get(key);if(group)group.push(row);else groups.set(key,[row]);}
 const queue=[...groups.values()];let cursor=0,completed=0,nextStart=0,error:string|undefined;
 async function worker(){
  while(!signal.aborted&&error===undefined&&cursor<queue.length){
   const group=queue[cursor++]!;
   const row=group[0]!;
   const start=Math.max(Date.now(),nextStart);nextStart=start+IMPORT_SEARCH_START_INTERVAL;
   await wait(start-Date.now(),signal);
   if(signal.aborted||error!==undefined)return;
   let matches:MetadataCandidate[];
   try{matches=await search(row.kind,row.title.trim(),signal);}
   catch(cause){
    if(signal.aborted)return;
    const message=cause instanceof Error?cause.message:'TMDB unavailable';
    error??=message;
    for(const item of group)onError(item,message);
    return;
   }
   if(signal.aborted)return;
   for(const item of group)onMatches(item,matches);
   completed+=group.length;onProgress(completed,rows.length);
  }
 }
 await Promise.all(Array.from({length:Math.min(IMPORT_SEARCH_CONCURRENCY,queue.length)},worker));
 return signal.aborted?{state:'stopped',completed}:error!==undefined?{state:'failed',completed,error}:{state:'complete',completed};
}
