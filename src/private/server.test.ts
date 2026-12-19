import {describe,it,expect,vi} from 'vitest';
import {privateApi,type PrivateEnv} from './server';
import type {PrivateDatabase} from './d1';
const origin='https://private.example';
const req=(path:string,init?:RequestInit)=>new Request(origin+path,init);
const db={prepare:vi.fn(()=>{throw new Error('unexpected DB call');})} as unknown as PrivateDatabase;
const config:PrivateEnv={PRIVATE_ENABLED:'true',PRIVATE_ORIGIN:origin,HF_CLIENT_ID:'test',HF_CLIENT_SECRET:'test-secret',HF_OWNER_SUBJECT:'owner-1',TV_DB:db};
describe('private HTTP boundary',()=>{
  it('fails closed when disabled or on a preview origin',async()=>{
    expect((await privateApi(req('/api/private/records'),{})).status).toBe(503);
    expect((await privateApi(new Request('https://preview.example/api/private/records'),config)).status).toBe(503);
  });
  it('rejects missing sessions without a database lookup and avoids caching',async()=>{
    const response=await privateApi(req('/api/private/records'),config);
    const outbound=vi.fn<typeof fetch>();expect((await privateApi(req('/api/private/metadata/catalogue?ids=movie:1'),config,outbound)).status).toBe(401);expect((await privateApi(req('/api/private/metadata/catalogue-cache?ids=movie:1'),config,outbound)).status).toBe(401);expect(outbound).not.toHaveBeenCalled();
    expect(response.status).toBe(401);
    expect(response.headers.get('Cache-Control')).toContain('no-store');
  });
  it('rejects callback without matching state before token exchange',async()=>{
    const outbound=vi.fn<typeof fetch>();
    expect((await privateApi(req('/api/private/callback?state=bad&code=code'),config,outbound)).status).toBe(400);
    expect(outbound).not.toHaveBeenCalled();
  });
});

it('rejects fabricated session cookies without D1 or provider calls',async()=>{const outbound=vi.fn<typeof fetch>();const fake='a'.repeat(64)+'.'+(Math.floor(Date.now()/1000)+600)+'.'+'b'.repeat(64);for(const token of ['a'.repeat(64),fake]){const result=await privateApi(req('/api/private/records',{headers:{Cookie:'__Host-taiyou-screen-session='+token}}),config,outbound);expect(result.status).toBe(401);}expect(db.prepare).not.toHaveBeenCalled();expect(outbound).not.toHaveBeenCalled();});
