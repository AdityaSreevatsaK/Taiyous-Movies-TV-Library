// Anonymous, read-only production smoke. Never follows OAuth or sends cookies.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const origin='https://taiyous-movies-tv-library.pages.dev';
const expected=await readFile('dist/index.html','utf8');
const entry=expected.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
assert(entry,'Missing local release entry');
async function check(){
 for(const path of ['/','/private','/library','/overview','/drama','/movies','/tv-series','/movies/synthetic-route','/tv-series/synthetic-route','/tags/synthetic','/collections/synthetic']){
  const response=await fetch(origin+path,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
  assert.equal(response.status,200);
  assert.match(response.headers.get('content-type')??'',/text\/html/);
  assert.match(response.headers.get('content-security-policy')??'',/default-src 'self'/);
  assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  assert((await response.text()).includes(entry),'Live shell does not yet match the tested release');
 }
 const asset=await fetch(origin+entry,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
 assert.equal(asset.status,200);assert.match(asset.headers.get('content-type')??'',/javascript/);await asset.body?.cancel();
 for(const path of ['/api/private/session','/api/private/records','/api/private/metadata?kind=movie&q=synthetic','/api/private/metadata/logo','/api/private/metadata/catalogue?ids=movie%3A42','/api/private/metadata/catalogue-cache?ids=movie%3A42','/api/private/metadata/poster?path=%2Fsynthetic.jpg','/api/private/metadata/details?kind=movie&id=42','/api/private/metadata/season?id=42&season=1']){
  const response=await fetch(origin+path,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
  assert.equal(response.status,401,'Anonymous access must be denied: '+path);
  assert.match(response.headers.get('cache-control')??'',/no-store/);
  assert.equal((await response.json()).error,'Sign-in required');
 }
 // Empty unauthenticated mutation requests cannot modify records or revoke sessions.
 for(const path of ['/api/private/records','/api/private/logout','/api/private/logout-all']){
  const response=await fetch(origin+path,{method:'POST',headers:{Origin:origin,'X-Taiyou-Request':'1','Content-Type':'application/json'},body:'{}',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
  assert.equal(response.status,401,'Anonymous mutation must be denied: '+path);assert.match(response.headers.get('cache-control')??'',/no-store/);await response.body?.cancel();
 }
 const invalid=await fetch(origin+'/api/private/callback?state=invalid&code=invalid',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});assert.equal(invalid.status,400);await invalid.body?.cancel();
 console.log('Live release shell, security headers, eight anonymous read denials, three mutation denials and invalid OAuth callback verified. No owner data accessed.');
}
for(let attempt=1;attempt<=10;attempt++){try{await check();break;}catch(error){if(attempt===10)throw error;console.log('Release check '+attempt+': '+error.message);await new Promise(resolve=>setTimeout(resolve,15000));}}
