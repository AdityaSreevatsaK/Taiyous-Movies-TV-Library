import {readBoundedJson} from './bounded-json';
import {issueOAuth,validateOAuth,AuthThrottle,issueSession,validSession,SESSION_AGE} from './auth-state';
import { D1Records, type PrivateDatabase } from './d1';
import {searchMetadata,MetadataProviderError} from './tmdb';
import {getDetails,getSeason,validPoster} from './enrichment';
import {catalogueMetadata,summaryKeys,summaryKey,CACHE_READ_BATCH} from './catalogue-metadata';
import {ProviderSummaryCache} from './provider-summary-cache';
import {signInFailureUrl,type SignInFailure} from './sign-in-failure';
import { checkedValue, parseRemote, type WriteOperation } from './sync';

export interface PrivateEnv {
  PRIVATE_ENABLED?: string;
  PRIVATE_ORIGIN?: string;
  HF_CLIENT_ID?: string;
  HF_CLIENT_SECRET?: string;
  HF_OWNER_SUBJECT?: string;
  TV_DB?: PrivateDatabase;
  TMDB_READ_TOKEN?: string;
  TMDB_TERMS_APPROVED?: string;
  TMDB_PERSISTENT_CACHE_APPROVED?: string;
}
type Config = {origin:string; clientId:string; secret:string; owner:string; db:PrivateDatabase};
const sessionCookie = '__Host-taiyou-screen-session';
const stateCookie = '__Host-taiyou-screen-oauth';
const now = () => Math.floor(Date.now()/1000);
async function digest(s:string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
}
async function hash(s:string) {return Array.from(await digest(s),x=>x.toString(16).padStart(2,'0')).join('');}
async function challenge(s:string) {return btoa(String.fromCharCode(...await digest(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
const tokenPattern = /^[a-f0-9]{64}$/;
const authThrottle=new AuthThrottle();
const sessionHash=(token:string)=>hash('taiyou-session-v2:'+token);
function allowAuth(req:Request,c:Config,path:string){const ip=req.headers.get('CF-Connecting-IP');return authThrottle.allow(c.origin+':'+path+':'+(ip&&ip.length<=64?ip:'unknown'),now());}
function cookie(req:Request,name:string):string {
  return (req.headers.get('Cookie')??'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1)??'';
}
function setCookie(name:string,value:string,age:number) {
  return name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;
}
function respond(body:unknown,status=200,extra?:HeadersInit):Response {
  const h=new Headers(extra);
  h.set('Content-Type','application/json; charset=utf-8');
  h.set('Cache-Control','private, no-store');
  h.set('Referrer-Policy','no-referrer');
  h.set('X-Content-Type-Options','nosniff');
  h.set('Cross-Origin-Resource-Policy','same-origin');
  h.set('X-Frame-Options','DENY');
  h.set('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'; sandbox");
  return new Response(JSON.stringify(body),{status,headers:h});
}
function redirect(location:string,cookies:string[]):Response {
  const h=new Headers({Location:location,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
  for(const c of cookies) h.append('Set-Cookie',c);
  return new Response(null,{status:303,headers:h});
}
/** A person returning from the provider gets a readable page in the app; other clients keep the JSON response. */
function callbackFailure(req:Request,url:URL,response:Response):Response {
  const mode=req.headers.get('Sec-Fetch-Mode');
  const navigation=mode===null?(req.headers.get('Accept')??'').includes('text/html'):mode==='navigate';
  if(response.status<400||!navigation) return response;
  // The provider error is only compared with one fixed value, never copied into the redirect.
  const code:SignInFailure=response.status===400?(url.searchParams.get('error')==='access_denied'?'cancelled':'expired'):response.status===401?'failed':response.status===403?'owner':response.status===429?'busy':'unavailable';
  return redirect(signInFailureUrl(code),[]);
}
function config(env:PrivateEnv,url:URL):Config|null {
  if(!env.TV_DB||!env.HF_CLIENT_ID||!env.HF_CLIENT_SECRET||!env.HF_OWNER_SUBJECT||env.HF_OWNER_SUBJECT.length>200||env.PRIVATE_ORIGIN!==url.origin||url.protocol!=='https:') return null;
  return {origin:url.origin,clientId:env.HF_CLIENT_ID,secret:env.HF_CLIENT_SECRET,owner:env.HF_OWNER_SUBJECT,db:env.TV_DB};
}
async function session(req:Request,c:Config):Promise<{expires:number}|null> {
  const t=cookie(req,sessionCookie);
  if(!await validSession(c,t,now())) return null;
  const row=await c.db.prepare('SELECT owner_subject, expires FROM private_sessions WHERE token_hash = ? AND expires > ?').bind(await sessionHash(t),now()).first<{owner_subject:string;expires:number}>();
  return row?.owner_subject===c.owner?{expires:row.expires}:null;
}
async function login(c:Config):Promise<Response> {
  const {state,verifier,cookie}=await issueOAuth(c,now());
  const url=new URL('https://huggingface.co/oauth/authorize');
  url.search=new URLSearchParams({client_id:c.clientId,redirect_uri:c.origin+'/api/private/callback',response_type:'code',scope:'openid profile',state,code_challenge:await challenge(verifier),code_challenge_method:'S256'}).toString();
  return redirect(url.toString(),[setCookie(stateCookie,cookie,600)]);
}
async function callback(req:Request,url:URL,c:Config,request:typeof fetch):Promise<Response> {
  const state=url.searchParams.get('state')??'', code=url.searchParams.get('code')??'';
  if(!tokenPattern.test(state)||!code||code.length>4096) return respond({error:'Invalid login attempt'},400);
  const attempt=await validateOAuth(c,state,cookie(req,stateCookie),now());
  if(!attempt)return respond({error:'Invalid or expired login attempt'},400);
  const stateHash=await hash('taiyou-oauth-v2:'+state);
  if(await c.db.prepare('SELECT state_hash FROM oauth_attempts WHERE state_hash = ?').bind(stateHash).first())return respond({error:'Expired or consumed login attempt'},400);
  const token=await request('https://huggingface.co/oauth/token',{method:'POST',redirect:'manual',signal:AbortSignal.timeout(15000),headers:{Authorization:'Basic '+btoa(c.clientId+':'+c.secret),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',client_id:c.clientId,code,redirect_uri:c.origin+'/api/private/callback',code_verifier:attempt.verifier})});
  if(!token.ok){await token.body?.cancel().catch(()=>{});return respond({error:'Sign-in failed'},401);}
  const data=await readBoundedJson(token,65536) as {access_token?:unknown};
  if(typeof data.access_token!=='string'||!data.access_token||data.access_token.length>8192) return respond({error:'Sign-in failed'},401);
  const info=await request('https://huggingface.co/oauth/userinfo',{headers:{Authorization:'Bearer '+data.access_token},redirect:'manual',signal:AbortSignal.timeout(15000)});
  if(!info.ok){await info.body?.cancel().catch(()=>{});return respond({error:'Sign-in failed'},401);}
  const user=await readBoundedJson(info,65536) as {sub?:unknown};
  if(user.sub!==c.owner) return respond({error:'Owner account required'},403);
  if(attempt.expiry<=now())return respond({error:'Expired login attempt'},400);
  // Provider authorization codes are single-use. Also atomically consume verified owner state before issuing a session.
  await c.db.prepare('DELETE FROM oauth_attempts WHERE expires <= ? RETURNING state_hash').bind(now()).first();
  const consumed=await c.db.prepare('INSERT INTO oauth_attempts (state_hash,verifier,expires) VALUES (?,?,?) ON CONFLICT(state_hash) DO NOTHING RETURNING state_hash').bind(stateHash,'',attempt.expiry).first();
  if(!consumed)return respond({error:'Expired or consumed login attempt'},400);
  const prior=cookie(req,sessionCookie);
  if(await validSession(c,prior,now())) await c.db.prepare('DELETE FROM private_sessions WHERE token_hash = ? RETURNING token_hash').bind(await sessionHash(prior)).first();
  const {token:t,expiry}=await issueSession(c,now());
  await c.db.prepare('DELETE FROM private_sessions WHERE expires <= ? RETURNING token_hash').bind(now()).first();
  await c.db.prepare('INSERT INTO private_sessions (token_hash,owner_subject,expires) VALUES (?,?,?) RETURNING token_hash').bind(await sessionHash(t),c.owner,expiry).first();
  return redirect('/private',[setCookie(sessionCookie,t,SESSION_AGE),setCookie(stateCookie,'',0)]);
}
async function body(req:Request):Promise<unknown> {
  if(req.headers.get('Content-Type')?.toLowerCase().split(';')[0]?.trim()!=='application/json') throw new Error('JSON required');
  const reader=req.body?.getReader();
  if(!reader) throw new Error('Body required');
  let size=0; const decoder=new TextDecoder('utf-8',{fatal:true}); let result='';
  try {
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>550000)throw new Error('Body too large');result+=decoder.decode(value,{stream:true});}
    result+=decoder.decode();
    return JSON.parse(result);
  } finally {await reader.cancel().catch(()=>{});reader.releaseLock();}
}
function operation(input:unknown):WriteOperation {
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).sort().join(',')!=='baseRevision,id,key,value') throw new Error('Invalid operation');
  const o=input as WriteOperation;
  if(typeof o.id!=='string'||!/^[a-zA-Z0-9-]{16,100}$/.test(o.id)||!Number.isSafeInteger(o.baseRevision)||o.baseRevision<0||o.baseRevision>=Number.MAX_SAFE_INTEGER) throw new Error('Invalid operation');
  parseRemote({key:o.key,revision:0,value:null});
  return {...o,value:checkedValue(o.key,o.value)};
}
export async function privateApi(req:Request,env:PrivateEnv,request:typeof fetch=fetch):Promise<Response> {
  const url=new URL(req.url),response=await handle(req,url,env,request);
  return req.method==='GET'&&url.pathname.replace(/\/$/,'')==='/api/private/callback'?callbackFailure(req,url,response):response;
}
async function handle(req:Request,url:URL,env:PrivateEnv,request:typeof fetch):Promise<Response> {
  const c=config(env,url);
  const path=url.pathname.replace(/\/$/,'');
  // Pre-activation probe is intentionally restricted to the exact configured origin,
  // the explicitly disabled state and an operator-supplied same-origin request header.
  // It checks schema shape only, never reads rows, writes data or contacts providers.
  if(req.method==='GET'&&path==='/api/private/readiness'){
    if(!c||env.PRIVATE_ENABLED!=='false'||req.headers.get('X-Taiyou-Request')!=='1')return respond({status:'unavailable'},503);
    try{
      for(const sql of [
        'SELECT owner_subject, media_key, revision, value_json, last_operation FROM private_records LIMIT 0',
        'SELECT state_hash, verifier, expires FROM oauth_attempts LIMIT 0',
        'SELECT token_hash, owner_subject, expires FROM private_sessions LIMIT 0'
      ])await c.db.prepare(sql).bind().all();
      return respond({status:'ready'});
    }catch{return respond({status:'unavailable'},503);}
  }
  if(!c||env.PRIVATE_ENABLED!=='true') return respond({error:'Private service is not configured'},503);
  try {
    if(req.method==='GET'&&(path==='/api/private/login'||path==='/api/private/callback')&&!allowAuth(req,c,path))return respond({error:'Too many sign-in requests. Try again shortly.'},429,{'Retry-After':'60'});
    if(req.method==='GET'&&path==='/api/private/login'){
      // Modern browsers must initiate login from this application or the address bar.
      // Keep direct non-browser clients and older browsers compatible; this is not a rate limiter.
      const site=req.headers.get('Sec-Fetch-Site'),mode=req.headers.get('Sec-Fetch-Mode');
      if((site!==null&&site!=='same-origin'&&site!=='none')||(mode!==null&&mode!=='navigate'))return respond({error:'Open the library to sign in'},403);
      return await login(c);
    }
    if(req.method==='GET'&&path==='/api/private/callback') return await callback(req,url,c,request);
    const active=await session(req,c);
    if(!active) return respond({error:'Sign-in required'},401);
    if(req.method!=='GET'&&(req.method!=='POST'||req.headers.get('Origin')!==c.origin||req.headers.get('X-Taiyou-Request')!=='1')) return respond({error:'Forbidden request'},403);
    if(req.method==='GET'&&path==='/api/private/session') return respond({owner:c.owner,expiresAt:active.expires});
    if(req.method==='POST'&&(path==='/api/private/logout'||path==='/api/private/logout-all')){
      if(path.endsWith('/logout-all'))await c.db.prepare('DELETE FROM private_sessions WHERE owner_subject = ? RETURNING token_hash').bind(c.owner).first();
      else await c.db.prepare('DELETE FROM private_sessions WHERE token_hash = ? RETURNING token_hash').bind(await sessionHash(cookie(req,sessionCookie))).first();
      return respond({ok:true},200,{'Set-Cookie':setCookie(sessionCookie,'',0)});
    }
    // Fixed official brand asset, no user-controlled URLs, provider credentials or search text.
    if(req.method==='GET'&&path==='/api/private/metadata/logo'){
      try{
        const upstream=await request('https://www.themoviedb.org/assets/v4/logos/v2/blue_square_2-d537fb228cf3ded904ef09b136fe3fec72548ebc1fea3fbbd1ad9e36364db38b.svg',{redirect:'manual',signal:AbortSignal.timeout(10000)});
        if(!upstream.ok||!upstream.headers.get('content-type')?.toLowerCase().startsWith('image/svg+xml')||!upstream.body){await upstream.body?.cancel();return respond({error:'Logo unavailable'},502);}
        const reader=upstream.body.getReader();let size=0;const chunks:Uint8Array[]=[];
        try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536)throw new Error('Logo too large');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
        const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
        return new Response(bytes,{headers:{'Content-Type':'image/svg+xml','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"sandbox; default-src 'none'; style-src 'unsafe-inline'","Referrer-Policy":"no-referrer"}});
      }catch{return respond({error:'Logo unavailable'},502);}
    }
    if(req.method==='GET'&&path==='/api/private/metadata'){
      if(env.TMDB_TERMS_APPROVED!=='true')return respond({error:'Metadata provider not configured',code:'TMDB_TERMS_REQUIRED'},503);
      if(!env.TMDB_READ_TOKEN?.trim())return respond({error:'Metadata provider not configured',code:'TMDB_TOKEN_MISSING'},503);
      const kind=url.searchParams.get('kind'),query=(url.searchParams.get('q')??'').trim();
      if((kind!=='movie'&&kind!=='tv')||query.length<2||query.length>150)return respond({error:'Invalid search'},400);
      try{return respond({results:await searchMetadata(kind,query,env.TMDB_READ_TOKEN.trim(),request)});}
      catch(error){return respond({error:'TMDB search unavailable',code:error instanceof MetadataProviderError?error.code:'TMDB_UNAVAILABLE'},502);}
    }
    if(req.method==='GET'&&path==='/api/private/metadata/catalogue-cache'){
      let keys:string[];try{keys=summaryKeys(url.searchParams.get('ids'),CACHE_READ_BATCH);}catch{return respond({error:'Invalid catalogue cache identities'},400);}
      if(env.TMDB_TERMS_APPROVED!=='true'||env.TMDB_PERSISTENT_CACHE_APPROVED!=='true')return respond({enabled:false,items:[]});
      const cache=new ProviderSummaryCache(c.db,c.owner);
      return respond({enabled:true,items:await cache.read(keys)});
    }
    if(req.method==='GET'&&path==='/api/private/metadata/catalogue'){
      if(env.TMDB_TERMS_APPROVED!=='true')return respond({error:'Metadata provider not configured',code:'TMDB_TERMS_REQUIRED'},503);
      if(!env.TMDB_READ_TOKEN?.trim())return respond({error:'Metadata provider not configured',code:'TMDB_TOKEN_MISSING'},503);
      let keys:string[];try{keys=summaryKeys(url.searchParams.get('ids'));}catch{return respond({error:'Invalid catalogue metadata identities'},400);}
      const refresh=url.searchParams.get('refresh');
      if(refresh!==null&&refresh!=='1')return respond({error:'Invalid metadata refresh'},400);
      if(env.TMDB_PERSISTENT_CACHE_APPROVED!=='true')return respond(await catalogueMetadata(keys,env.TMDB_READ_TOKEN.trim(),request,refresh==='1'));
      const cache=new ProviderSummaryCache(c.db,c.owner);
      const stored=await cache.read(keys);
      const found=refresh==='1'?[]:stored;
      const available=new Set(found.map(summaryKey)),missing=keys.filter(key=>!available.has(key));
      if(!missing.length)return respond({items:found});
      const fresh=await catalogueMetadata(missing,env.TMDB_READ_TOKEN.trim(),request,refresh==='1');
      await cache.write(missing,fresh.items);
      return respond({items:[...found,...fresh.items]});
    }
    if(req.method==='GET'&&['/api/private/metadata/details','/api/private/metadata/season','/api/private/metadata/poster'].includes(path)){
      if(env.TMDB_TERMS_APPROVED!=='true')return respond({error:'Metadata provider not configured',code:'TMDB_TERMS_REQUIRED'},503);
      if(!env.TMDB_READ_TOKEN?.trim())return respond({error:'Metadata provider not configured',code:'TMDB_TOKEN_MISSING'},503);
      if(path.endsWith('/poster')){
        const image=url.searchParams.get('path'),artworkSize=url.searchParams.get('size');
        if(artworkSize!==null&&artworkSize!=='backdrop'&&artworkSize!=='thumbnail')return respond({error:'Invalid artwork size'},400);
        const backdrop=artworkSize==='backdrop';
        if(!validPoster(image))return respond({error:'Invalid poster path'},400);
        const upstream=await request('https://image.tmdb.org/t/p/'+(backdrop?'w1280':artworkSize==='thumbnail'?'w185':'w342')+image,{redirect:'manual',signal:AbortSignal.timeout(10000)});
        const contentType=upstream.headers.get('Content-Type')??'';
        if(!upstream.ok||!['image/jpeg','image/png','image/webp'].includes(contentType)||!upstream.body){await upstream.body?.cancel().catch(()=>{});return respond({error:'Poster unavailable'},404);}
        const reader=upstream.body.getReader();let size=0;const chunks:Uint8Array[]=[];
        try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>(backdrop?2_000_000:1_000_000))throw new Error('Artwork too large');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
        const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
        return new Response(bytes,{headers:{'Content-Type':contentType,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}});
      }
      const kind=url.searchParams.get('kind'),id=url.searchParams.get('id')??'';
      if(!/^[1-9]\d{0,14}$/.test(id))return respond({error:'Invalid provider ID'},400);
      if(path.endsWith('/details')){
        if(kind!=='movie'&&kind!=='tv')return respond({error:'Invalid media kind'},400);
        const include=url.searchParams.get('include');if(include!==null&&include!=='cast')return respond({error:'Invalid metadata include'},400);
        return respond(await getDetails(kind,id,env.TMDB_READ_TOKEN,request,include==='cast'));
      }
      const season=url.searchParams.get('season')??'';
      if(!/^\d{1,6}$/.test(season)||Number(season)>100000)return respond({error:'Invalid season number'},400);
      return respond(await getSeason(id,Number(season),env.TMDB_READ_TOKEN,request));
    }
    const repo=new D1Records(c.db,c.owner);
    if(req.method==='GET'&&path==='/api/private/records'){
      const after=url.searchParams.get('after')??'';
      if(after){try{parseRemote({key:after,revision:0,value:null});}catch{return respond({error:'Invalid cursor'},400);}}
      const limit=url.searchParams.get('limit');
      if(limit!==null&&limit!=='100')return respond({error:'Invalid page limit'},400);
      if(limit==='100')return respond(await repo.listPage(after));
      const records=await repo.list(after);
      return respond({records,next:records.length===20?records[19]!.key:null});
    }
    if(req.method==='POST'&&path==='/api/private/records'){
      let op:WriteOperation;
      try{op=operation(await body(req));}catch{return respond({error:'Invalid record operation'},400);}
      const result=await repo.write(op);
      return respond(result,result.status==='conflict'?409:200);
    }
    return respond({error:'Not found'},404);
  }catch{
    // Stable stage only; never log provider payloads, tokens, cookies or URLs.
    const stage=path==='/api/private/login'?'login-start':path==='/api/private/callback'?'login-callback':'private-request';
    return respond({error:'Private service temporarily unavailable',stage},503);
  }
}
