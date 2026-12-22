import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {describe,it,expect,vi} from 'vitest';
import {privateApi} from './server';
function database(){
  const sqlite=new DatabaseSync(':memory:');
  for(const path of ['0001_private_records.sql','0002_private_auth.sql'])sqlite.exec(readFileSync(new URL('../../migrations/'+path,import.meta.url),'utf8'));
  const db={prepare(sql){return {bind(...values){return {async first(){return sqlite.prepare(sql).get(...values)??null;},async all(){return {results:sqlite.prepare(sql).all(...values)};}};}};}};
  return {sqlite,db};
}
const origin='https://private.example';
const make=(path,init)=>new Request(origin+'/api/private/'+path,init);
const getCookie=(response,name)=>response.headers.getSetCookie().find(s=>s.startsWith(name+'='))?.split(';')[0];
describe('OAuth and private HTTP integration (mock provider, local SQLite)',()=>{
  it('consumes state once, isolates owner identity and revokes server session on logout',async()=>{
    const {sqlite,db}=database();
    const env={PRIVATE_ENABLED:'true',PRIVATE_ORIGIN:origin,HF_CLIENT_ID:'client',HF_CLIENT_SECRET:'secret',HF_OWNER_SUBJECT:'owner-123',TV_DB:db};
    const provider=vi.fn(async url=>String(url).endsWith('/token')?Response.json({access_token:'synthetic-token'}):Response.json({sub:'owner-123'}));
    try{
      const login=await privateApi(make('login'),env,provider);
      expect(login.status).toBe(303);
      expect(sqlite.prepare('SELECT COUNT(*) AS count FROM oauth_attempts').get().count).toBe(0);
      const auth=new URL(login.headers.get('Location'));
      const state=auth.searchParams.get('state');
      expect(auth.searchParams.get('code_challenge_method')).toBe('S256');
      const oauth=getCookie(login,'__Host-taiyou-screen-oauth');
      expect(oauth).toBeTruthy();
      const callback=()=>make('callback?code=synthetic-code&state='+state,{headers:{Cookie:oauth}});
      const accepted=await privateApi(callback(),env,provider);
      expect(accepted.status).toBe(303);
      expect(provider).toHaveBeenCalledTimes(2);
      expect((await privateApi(callback(),env,provider)).status).toBe(400);
      expect(provider).toHaveBeenCalledTimes(2);
      const session=getCookie(accepted,'__Host-taiyou-screen-session');
      const headers={Cookie:session};
      expect(await (await privateApi(make('session',{headers}),env)).json()).toMatchObject({owner:'owner-123',expiresAt:expect.any(Number)});
      expect(accepted.headers.getSetCookie().join(';')).toContain('Max-Age=28800');
      expect(await (await privateApi(make('records',{headers}),env)).json()).toEqual({records:[],next:null});
      expect((await privateApi(make('logout',{method:'POST',headers:{...headers,Origin:'https://other.example','X-Taiyou-Request':'1'}}),env)).status).toBe(403);
      expect((await privateApi(make('logout',{method:'POST',headers:{...headers,Origin:origin,'X-Taiyou-Request':'1'}}),env)).status).toBe(200);
      expect((await privateApi(make('session',{headers}),env)).status).toBe(401);
    }finally{sqlite.close();}
  });
  it('rejects another provider subject and issues no app session',async()=>{
    const {sqlite,db}=database();
    const env={PRIVATE_ENABLED:'true',PRIVATE_ORIGIN:origin,HF_CLIENT_ID:'client',HF_CLIENT_SECRET:'secret',HF_OWNER_SUBJECT:'owner-123',TV_DB:db};
    const provider=vi.fn(async url=>String(url).endsWith('/token')?Response.json({access_token:'synthetic-token'}):Response.json({sub:'another-subject'}));
    try{
      const login=await privateApi(make('login'),env,provider);
      const state=new URL(login.headers.get('Location')).searchParams.get('state');
      const cookie=getCookie(login,'__Host-taiyou-screen-oauth');
      const response=await privateApi(make('callback?code=synthetic-code&state='+state,{headers:{Cookie:cookie}}),env,provider);
      expect(response.status).toBe(403);
      expect(getCookie(response,'__Host-taiyou-screen-session')).toBeUndefined();
    }finally{sqlite.close();}
  });
});


describe('disabled deployment readiness (SQLite)',()=>{
  it('verifies table shape without reading catalogue values or contacting the provider',async()=>{
    const {sqlite,db}=database();
    const env={PRIVATE_ENABLED:'false',PRIVATE_ORIGIN:origin,HF_CLIENT_ID:'client',HF_CLIENT_SECRET:'secret',HF_OWNER_SUBJECT:'owner-123',TV_DB:db};
    const provider=vi.fn();
    const request=()=>make('readiness',{headers:{'X-Taiyou-Request':'1'}});
    try{
      const response=await privateApi(request(),env,provider);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({status:'ready'});
      expect(response.headers.get('Cache-Control')).toContain('no-store');
      expect((await privateApi(make('readiness'),env,provider)).status).toBe(503);
      expect((await privateApi(make('records'),env,provider)).status).toBe(503);
      expect((await privateApi(make('login'),env,provider)).status).toBe(503);
      expect((await privateApi(request(),{...env,PRIVATE_ENABLED:'true'},provider)).status).toBe(503);
      expect((await privateApi(request(),{...env,PRIVATE_ORIGIN:'https://other.example'},provider)).status).toBe(503);
      expect((await privateApi(request(),{...env,HF_CLIENT_SECRET:undefined},provider)).status).toBe(503);
      sqlite.exec('DROP TABLE private_sessions');
      expect((await privateApi(request(),env,provider)).status).toBe(503);
      expect(provider).not.toHaveBeenCalled();
    }finally{sqlite.close();}
  });
});


describe('Cloudflare-compatible OAuth fetch redirects',()=>{
  it.each(['token','userinfo'])('rejects redirects at %s without following or issuing a session',async(stage)=>{
    const {sqlite,db}=database();
    const env={PRIVATE_ENABLED:'true',PRIVATE_ORIGIN:origin,HF_CLIENT_ID:'client',HF_CLIENT_SECRET:'secret',HF_OWNER_SUBJECT:'owner-123',TV_DB:db};
    const provider=vi.fn(async(url,init)=>{
      expect(init.redirect).toBe('manual');
      expect(init.signal).toBeDefined();
      if(String(url).endsWith('/'+stage))return new Response(null,{status:302,headers:{Location:'https://unexpected.example/'}});
      return Response.json({access_token:'synthetic-token'});
    });
    try{
      const login=await privateApi(make('login'),env,provider);
      const state=new URL(login.headers.get('Location')).searchParams.get('state');
      const cookie=getCookie(login,'__Host-taiyou-screen-oauth');
      const response=await privateApi(make('callback?code=synthetic-code&state='+state,{headers:{Cookie:cookie}}),env,provider);
      expect(response.status).toBe(401);
      expect(provider).toHaveBeenCalledTimes(stage==='token'?1:2);
      expect(getCookie(response,'__Host-taiyou-screen-session')).toBeUndefined();
    }finally{sqlite.close();}
  });
});


describe('TMDB activation and search error boundary',()=>{
  it('requires an authenticated owner, explicit terms approval and token; maps provider failure',async()=>{
    const {sqlite,db}=database();
    const env={PRIVATE_ENABLED:'true',PRIVATE_ORIGIN:origin,HF_CLIENT_ID:'client',HF_CLIENT_SECRET:'secret',HF_OWNER_SUBJECT:'owner-123',TV_DB:db};
    const provider=vi.fn(async url=>String(url).endsWith('/token')?Response.json({access_token:'synthetic-token'}):Response.json({sub:'owner-123'}));
    try{
      const login=await privateApi(make('login'),env,provider);
      const state=new URL(login.headers.get('Location')).searchParams.get('state');
      const cookie=getCookie(login,'__Host-taiyou-screen-oauth');
      const accepted=await privateApi(make('callback?code=synthetic-code&state='+state,{headers:{Cookie:cookie}}),env,provider);
      const session=getCookie(accepted,'__Host-taiyou-screen-session');
      const search=()=>make('metadata?kind=movie&q=Synthetic',{headers:{Cookie:session}});
      const upstream=vi.fn(async()=>new Response('Do not expose this payload',{status:401}));
      expect((await privateApi(make('metadata?kind=movie&q=Synthetic'),env,upstream)).status).toBe(401);
      expect(await (await privateApi(search(),{...env,TMDB_READ_TOKEN:'fake'},upstream)).json()).toMatchObject({code:'TMDB_TERMS_REQUIRED'});
      expect(await (await privateApi(search(),{...env,TMDB_TERMS_APPROVED:'true'},upstream)).json()).toMatchObject({code:'TMDB_TOKEN_MISSING'});
      expect(upstream).not.toHaveBeenCalled();
      const rejected=await privateApi(search(),{...env,TMDB_TERMS_APPROVED:'true',TMDB_READ_TOKEN:'fake'},upstream);
      expect(rejected.status).toBe(502);expect(await rejected.json()).toEqual({error:'TMDB search unavailable',code:'TMDB_AUTH_FAILED'});
    }finally{sqlite.close();}
  });
});

describe('login initiation browser boundary',()=>{
  it('blocks cross-site and subresource login attempts before writing OAuth state',async()=>{
    const {sqlite,db}=database();
    const env={PRIVATE_ENABLED:'true',PRIVATE_ORIGIN:origin,HF_CLIENT_ID:'client',HF_CLIENT_SECRET:'secret',HF_OWNER_SUBJECT:'owner-123',TV_DB:db};
    const provider=vi.fn();
    try{
      for(const headers of [{'Sec-Fetch-Site':'cross-site','Sec-Fetch-Mode':'navigate'},{'Sec-Fetch-Site':'same-site','Sec-Fetch-Mode':'navigate'},{'Sec-Fetch-Site':'same-origin','Sec-Fetch-Mode':'no-cors'}]){
        const result=await privateApi(make('login',{headers}),env,provider);
        expect(result.status).toBe(403);expect(result.headers.get('Cache-Control')).toContain('no-store');expect(result.headers.getSetCookie()).toEqual([]);
      }
      expect(sqlite.prepare('SELECT COUNT(*) AS count FROM oauth_attempts').get().count).toBe(0);
      const accepted=await privateApi(make('login',{headers:{'Sec-Fetch-Site':'same-origin','Sec-Fetch-Mode':'navigate'}}),env,provider);
      expect(accepted.status).toBe(303);expect(provider).not.toHaveBeenCalled();
    }finally{sqlite.close();}
  });
});

it('does not allocate DB rows before verified ownership, rejects tampered state and revokes all sessions',async()=>{
 const {sqlite,db}=database();const env={PRIVATE_ENABLED:'true',PRIVATE_ORIGIN:origin,HF_CLIENT_ID:'client',HF_CLIENT_SECRET:'secret',HF_OWNER_SUBJECT:'owner-123',TV_DB:db};const provider=vi.fn(async url=>String(url).endsWith('/token')?Response.json({access_token:'synthetic-token'}):Response.json({sub:'owner-123'}));
 try{async function begin(){const login=await privateApi(make('login', {headers:{'CF-Connecting-IP':'192.0.2.123'}}),env,provider);return {state:new URL(login.headers.get('Location')).searchParams.get('state'),cookie:getCookie(login,'__Host-taiyou-screen-oauth')};}async function finish(a){return privateApi(make('callback?code=synthetic-code&state='+a.state,{headers:{Cookie:a.cookie,'CF-Connecting-IP':'192.0.2.123'}}),env,provider);}
 const a=await begin();expect(sqlite.prepare('SELECT COUNT(*) AS count FROM oauth_attempts').get().count).toBe(0);const bad={...a,cookie:a.cookie.slice(0,-1)+(a.cookie.endsWith('a')?'b':'a')};expect((await finish(bad)).status).toBe(400);expect(provider).not.toHaveBeenCalled();const one=getCookie(await finish(a),'__Host-taiyou-screen-session');const two=getCookie(await finish(await begin()),'__Host-taiyou-screen-session');expect(one).not.toBe(two);expect(sqlite.prepare('SELECT COUNT(*) AS count FROM private_sessions').get().count).toBe(2);const req=(cookie,originValue)=>make('logout-all',{method:'POST',headers:{Cookie:cookie,Origin:originValue,'X-Taiyou-Request':'1'}});expect((await privateApi(req(one,'https://other.example'),env)).status).toBe(403);expect((await privateApi(req(one,origin),env)).status).toBe(200);for(const Cookie of [one,two])expect((await privateApi(make('records',{headers:{Cookie}}),env)).status).toBe(401);expect(sqlite.prepare('SELECT COUNT(*) AS count FROM private_sessions').get().count).toBe(0);
 }finally{sqlite.close();}
});

it('gates persistent summaries, reads warm D1 metadata without upstream calls and refreshes only missing or expired keys',async()=>{
 const {sqlite,db}=database();
 const env={PRIVATE_ENABLED:'true',PRIVATE_ORIGIN:origin,HF_CLIENT_ID:'client',HF_CLIENT_SECRET:'secret',HF_OWNER_SUBJECT:'owner-123',TV_DB:db,TMDB_TERMS_APPROVED:'true',TMDB_READ_TOKEN:'fake'};
 const loginProvider=vi.fn(async url=>String(url).endsWith('/token')?Response.json({access_token:'synthetic-token'}):Response.json({sub:'owner-123'}));
 const upstream=vi.fn(async url=>{const id=Number(new URL(url).pathname.split('/').at(-1));return Response.json({id,genres:[{name:'Drama'}],poster_path:'/synthetic.jpg',original_language:'ko',first_air_date:'2010-01-01'});});
 try{
  const login=await privateApi(make('login'),env,loginProvider),state=new URL(login.headers.get('Location')).searchParams.get('state');
  const accepted=await privateApi(make('callback?code=synthetic-code&state='+state,{headers:{Cookie:getCookie(login,'__Host-taiyou-screen-oauth')}}),env,loginProvider);
  const headers={Cookie:getCookie(accepted,'__Host-taiyou-screen-session')};
  const call=(path,flags=env)=>privateApi(make(path,{headers}),flags,upstream);
  expect(await (await call('metadata/catalogue-cache?ids=tv:90101')).json()).toEqual({enabled:false,items:[]});
  const active={...env,TMDB_PERSISTENT_CACHE_APPROVED:'true'};
  expect((await call('metadata/catalogue-cache?ids=tv:90101',active)).status).toBe(503);
  expect(upstream).not.toHaveBeenCalled();
  sqlite.exec(readFileSync(new URL('../../migrations/0003_provider_summary_cache.sql',import.meta.url),'utf8'));
  const keys='tv:90101,tv:90102';
  expect(await (await call('metadata/catalogue-cache?ids='+keys,active)).json()).toEqual({enabled:true,items:[]});
  const cold=await (await call('metadata/catalogue?ids='+keys,active)).json();
  expect(cold.items).toHaveLength(2);expect(upstream).toHaveBeenCalledTimes(2);
  expect(sqlite.prepare('SELECT COUNT(*) AS n FROM provider_summary_cache').get().n).toBe(2);
  expect((await (await call('metadata/catalogue-cache?ids='+keys,active)).json()).items).toHaveLength(2);
  expect((await (await call('metadata/catalogue?ids='+keys,active)).json()).items).toHaveLength(2);
  expect(upstream).toHaveBeenCalledTimes(2);
  const mixed=await (await call('metadata/catalogue?ids=tv:90101,tv:90103',active)).json();expect(mixed.items).toHaveLength(2);expect(upstream).toHaveBeenCalledTimes(3);
  const old={kind:'tv',id:'90104',genres:[],year:1900};
  sqlite.prepare('INSERT INTO provider_summary_cache VALUES(?,?,?,?)').run('owner-123','tv:90104',JSON.stringify(old),1);
  expect((await (await call('metadata/catalogue-cache?ids=tv:90104',active)).json()).items).toEqual([]);
  expect((await (await call('metadata/catalogue?ids=tv:90104',active)).json()).items[0].year).toBe(2010);expect(upstream).toHaveBeenCalledTimes(4);
  await call('metadata/catalogue?ids=tv:90101&refresh=1',active);expect(upstream).toHaveBeenCalledTimes(5);
  expect((await privateApi(make('metadata/catalogue-cache?ids=tv:90101'),active,upstream)).status).toBe(401);
  expect(await (await call('metadata/catalogue-cache?ids=tv:90101',{...active,TMDB_TERMS_APPROVED:'false'})).json()).toEqual({enabled:false,items:[]});
  expect(await (await call('records?limit=100',active)).json()).toEqual({records:[],next:null});
  expect((await call('records?limit=10000',active)).status).toBe(400);
  expect(sqlite.prepare('SELECT COUNT(*) AS n FROM private_records').get().n).toBe(0);
 }finally{sqlite.close();}
});

it('serves only approved fixed-size artwork to a valid owner and retains no-store and response bounds',async()=>{
 const {sqlite,db}=database();
 const env={PRIVATE_ENABLED:'true',PRIVATE_ORIGIN:origin,HF_CLIENT_ID:'client',HF_CLIENT_SECRET:'secret',HF_OWNER_SUBJECT:'owner-123',TV_DB:db,TMDB_TERMS_APPROVED:'true',TMDB_READ_TOKEN:'fake'};
 const loginProvider=vi.fn(async url=>String(url).endsWith('/token')?Response.json({access_token:'synthetic-token'}):Response.json({sub:'owner-123'}));
 const upstream=vi.fn(async()=>new Response(new Uint8Array([1,2,3]),{headers:{'Content-Type':'image/jpeg'}}));
 try{
  const login=await privateApi(make('login'),env,loginProvider),state=new URL(login.headers.get('Location')).searchParams.get('state');
  const accepted=await privateApi(make('callback?code=synthetic-code&state='+state,{headers:{Cookie:getCookie(login,'__Host-taiyou-screen-oauth')}}),env,loginProvider);
  const headers={Cookie:getCookie(accepted,'__Host-taiyou-screen-session')};
  const path='metadata/poster?path=%2Fsynthetic.jpg';
  expect((await privateApi(make(path+'&size=thumbnail'),env,upstream)).status).toBe(401);
  for(const size of ['original','https://evil.example','w185'])expect((await privateApi(make(path+'&size='+encodeURIComponent(size),{headers}),env,upstream)).status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
  for(const [suffix,expected] of [['&size=thumbnail','w185'],['','w342'],['&size=backdrop','w1280']]){
   const res=await privateApi(make(path+suffix,{headers}),env,upstream);expect(res.status).toBe(200);expect(res.headers.get('Cache-Control')).toBe('private, no-store');expect(res.headers.get('Cross-Origin-Resource-Policy')).toBe('same-origin');expect(upstream.mock.lastCall[0]).toBe('https://image.tmdb.org/t/p/'+expected+'/synthetic.jpg');
  }
  upstream.mockImplementationOnce(async()=>new Response(new Uint8Array(1000001),{headers:{'Content-Type':'image/jpeg'}}));
  expect((await privateApi(make(path+'&size=thumbnail',{headers}),env,upstream)).ok).toBe(false);
 }finally{sqlite.close();}
});

describe('callback failures seen by a browser',()=>{
  const env=db=>({PRIVATE_ENABLED:'true',PRIVATE_ORIGIN:origin,HF_CLIENT_ID:'client',HF_CLIENT_SECRET:'secret',HF_OWNER_SUBJECT:'owner-123',TV_DB:db});
  const navigate={'Sec-Fetch-Mode':'navigate','Sec-Fetch-Site':'cross-site','CF-Connecting-IP':'192.0.2.50'};
  const expectFailure=(response,code)=>{
    expect(response.status).toBe(303);expect(response.headers.get('Location')).toBe('/private?sign-in='+code);
    expect(response.headers.get('Cache-Control')).toBe('no-store');expect(response.headers.get('Referrer-Policy')).toBe('no-referrer');expect(response.headers.getSetCookie()).toEqual([]);
  };
  it('redirects to a fixed path without reflecting provider parameters or contacting the provider',async()=>{
    const {sqlite,db}=database(),provider=vi.fn();
    try{
      const cancelled='callback?error=access_denied&error_description=Provider%20text&redirect=https%3A%2F%2Fevil.example&state=x';
      expectFailure(await privateApi(make(cancelled,{headers:navigate}),env(db),provider),'cancelled');
      expectFailure(await privateApi(make('callback?error=%3Cscript%3E&state=x',{headers:navigate}),env(db),provider),'expired');
      expectFailure(await privateApi(make('callback?code=x&state='+'a'.repeat(64),{headers:{Accept:'text/html,*/*','CF-Connecting-IP':'192.0.2.50'}}),env(db),provider),'expired');
      const json=await privateApi(make(cancelled,{headers:{...navigate,'Sec-Fetch-Mode':'cors',Accept:'text/html'}}),env(db),provider);
      expect(json.status).toBe(400);expect(await json.json()).toEqual({error:'Invalid login attempt'});expect(json.headers.get('Content-Security-Policy')).toContain('sandbox');
      expect(provider).not.toHaveBeenCalled();
      // Session and other API denials stay JSON even for a navigation.
      expect((await privateApi(make('session',{headers:navigate}),env(db),provider)).status).toBe(401);
    }finally{sqlite.close();}
  });
  it('maps provider, owner, throttle and unexpected failures and issues no session',async()=>{
    const {sqlite,db}=database();
    const attempt=async(provider,ip)=>{
      const login=await privateApi(make('login',{headers:{'CF-Connecting-IP':ip}}),env(db),provider),state=new URL(login.headers.get('Location')).searchParams.get('state');
      return privateApi(make('callback?code=synthetic-code&state='+state,{headers:{...navigate,'CF-Connecting-IP':ip,Cookie:getCookie(login,'__Host-taiyou-screen-oauth')}}),env(db),provider);
    };
    try{
      expectFailure(await attempt(async()=>new Response('Provider detail',{status:400}),'192.0.2.51'),'failed');
      expectFailure(await attempt(async url=>String(url).endsWith('/token')?Response.json({access_token:'synthetic-token'}):Response.json({sub:'another-subject'}),'192.0.2.51'),'owner');
      expectFailure(await attempt(async()=>{throw new Error('Synthetic network failure');},'192.0.2.51'),'unavailable');
      const headers={...navigate,'CF-Connecting-IP':'192.0.2.52'};
      for(let i=0;i<20;i++)await privateApi(make('callback',{headers}),env(db));
      expectFailure(await privateApi(make('callback',{headers}),env(db)),'busy');
      expect(sqlite.prepare('SELECT COUNT(*) AS count FROM private_sessions').get().count).toBe(0);
    }finally{sqlite.close();}
  });
});
