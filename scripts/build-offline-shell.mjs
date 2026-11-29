import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const assets=(await readdir('dist/assets')).filter(x=>/^[a-zA-Z0-9_.-]+\.(js|css)$/.test(x)).sort().map(x=>'/assets/'+x);
if(!assets.length)throw new Error('No offline shell assets');
const html=await readFile('dist/index.html','utf8');
const version=createHash('sha256').update(JSON.stringify(assets)+html).digest('hex').slice(0,20);
const script=`
const CACHE='taiyou-screen-shell-${version}';
const ASSETS=new Set(${JSON.stringify(assets)});
const SHELL='/private';
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  for(const path of [SHELL,...ASSETS]){
    const response=await fetch(path,{cache:'reload',credentials:'omit',redirect:'error'});
    if(!response.ok)throw new Error('Offline shell unavailable');
    await cache.put(path,response);
  }
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('taiyou-screen-shell-')&&name!==CACHE)await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin||url.search)return;
  // Only the known static application shell is cached. Never intercept API, auth or private JSON.
  if(req.mode==='navigate'&&url.pathname===SHELL){
    event.respondWith(caches.open(CACHE).then(cache=>cache.match(SHELL)).then(hit=>hit||fetch(req)));
  }else if(ASSETS.has(url.pathname)){
    event.respondWith(caches.open(CACHE).then(cache=>cache.match(url.pathname)).then(hit=>hit||fetch(req)));
  }
});
`;
await writeFile('dist/screen-offline.js',script);
console.log('Built versioned private offline app shell; no API responses cached.');
