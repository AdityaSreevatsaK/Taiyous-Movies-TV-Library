import {parseRemote,type RemoteRecord,type WriteOperation,type WriteResult} from './sync';
const path='/api/private/';
export class ApiError extends Error { constructor(public status:number,detail?:string){super(detail??(status===401?'Sign in again to synchronise':status===503?'Private service unavailable':'Private request failed'));} }
async function call(route:string,init?:RequestInit):Promise<Response>{
  const timeout=AbortSignal.timeout(route.startsWith('metadata/catalogue?')?70000:25000);
  const signal=init?.signal?AbortSignal.any([init.signal,timeout]):timeout;
  const response=await fetch(path+route,{...init,signal,credentials:'same-origin',cache:'no-store'});
  if(!response.ok&&!(response.status===409&&route==='records'&&init?.method==='POST')){
    let detail:string|undefined;
    if(route.startsWith('metadata')){
      const data=await response.json().catch(()=>null) as {code?:unknown}|null;
      const messages:Record<string,string>={
        TMDB_TERMS_REQUIRED:'TMDB is not enabled. Review the provider terms, then set TMDB_TERMS_APPROVED=true in Cloudflare Production and redeploy.',
        TMDB_TOKEN_MISSING:'TMDB_READ_TOKEN is missing. Add the API Read Access Token as a Production secret and redeploy.',
        TMDB_AUTH_FAILED:'TMDB rejected the API Read Access Token. Check the Production secret; do not include the Bearer prefix.',
        TMDB_RATE_LIMITED:'TMDB rate limit reached. Try again shortly.',
        TMDB_UNAVAILABLE:'TMDB search is temporarily unavailable. Try again.'
      };
      if(typeof data?.code==='string'&&Object.hasOwn(messages,data.code))detail=messages[data.code];
    }
    throw new ApiError(response.status,detail);
  }
  return response;
}
export async function getSession():Promise<{owner:string;expiresAt?:number}>{
  const data=await (await call('session')).json() as {owner?:unknown;expiresAt?:unknown};
  if(typeof data.owner!=='string'||!data.owner||data.owner.length>200||data.expiresAt!==undefined&&(typeof data.expiresAt!=='number'||!Number.isSafeInteger(data.expiresAt)))throw new Error('Invalid session');
  return {owner:data.owner,expiresAt:data.expiresAt as number|undefined};
}
export async function getOwner():Promise<string>{return (await getSession()).owner;}
export async function pull(receive:(record:RemoteRecord)=>Promise<unknown>):Promise<void>{
  let cursor:string|null='';
  let pages=0;
  do{
    const response=await call('records?limit=100&after='+encodeURIComponent(cursor));
    const data=await response.json() as {records:unknown[];next:string|null};
    if(!Array.isArray(data.records)||data.records.length>100||(data.next!==null&&(typeof data.next!=='string'||data.next<=cursor)))throw new Error('Invalid record page');
    for(const value of data.records)await receive(parseRemote(value));
    cursor=data.next;
    if(++pages>5000)throw new Error('Catalogue pagination limit exceeded');
  }while(cursor!==null);
}
const headers={'Content-Type':'application/json','X-Taiyou-Request':'1'};
export async function write(op:WriteOperation):Promise<WriteResult>{
  const response=await call('records',{method:'POST',headers,body:JSON.stringify(op)});
  const data=await response.json() as WriteResult;
  if(data.status!==(response.status===409?'conflict':'applied'))throw new Error('Invalid sync response');
  return {status:data.status,remote:parseRemote(data.remote)};
}
export async function logout(all=false){await call(all?'logout-all':'logout',{method:'POST',headers});}

export async function metadata(kind:'movie'|'tv',query:string,signal?:AbortSignal):Promise<import('./tmdb').MetadataCandidate[]> {
  const response=await call('metadata?'+new URLSearchParams({kind,q:query}),{signal});
  const data=await response.json() as {results:unknown[]};
  if(!Array.isArray(data.results)||data.results.length>10)throw new Error('Invalid metadata results');
  const {parseCandidate}=await import('./tmdb');
  const results=data.results.map(parseCandidate);
  if(results.some(r=>r.kind!==kind))throw new Error('Unexpected metadata type');
  return results;
}

export async function metadataDetails(kind:'movie'|'tv',id:string,signal?:AbortSignal,withCast=false){
 const {parseDetails}=await import('./enrichment');
 return parseDetails(await (await call('metadata/details?'+new URLSearchParams({kind,id,...(withCast?{include:'cast'}:{})}),{signal})).json());
}
export async function metadataSeason(id:string,season:number){
 const {parseSeason}=await import('./enrichment');
 return parseSeason(await (await call('metadata/season?'+new URLSearchParams({id,season:String(season)}))).json());
}

export async function metadataSummaries(keys:string[],signal:AbortSignal,refresh=false){
 const {parseSummaries,summaryKeys}=await import('./catalogue-metadata');
 const checked=summaryKeys(keys.join(','));
 const response=await call('metadata/catalogue?'+new URLSearchParams({ids:checked.join(','),...(refresh?{refresh:'1'}:{})}),{signal});
 return parseSummaries(await response.json(),checked);
}

/** Reads only persisted, unexpired provider summaries. No upstream requests. */
export async function cachedMetadataSummaries(keys:string[],signal:AbortSignal){
 const {parseSummaries,summaryKeys,CACHE_READ_BATCH}=await import('./catalogue-metadata');
 const checked=summaryKeys(keys.join(','),CACHE_READ_BATCH);
 const response=await call('metadata/catalogue-cache?'+new URLSearchParams({ids:checked.join(',')}),{signal});
 const data=await response.json() as {enabled?:unknown;items?:unknown};
 if(typeof data.enabled!=='boolean')throw Error('Invalid metadata cache status');
 const items=parseSummaries(data,checked);
 if(!data.enabled&&items.length)throw Error('Unexpected disabled cache contents');
 return {enabled:data.enabled,items};
}
