// Replaces the old cache-first static shell at its original URL.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('taiyou-screen-shell-'))await caches.delete(key);
  await self.clients.claim();
  await self.registration.unregister();
  // No fetch handler: subsequent navigations go to the network.
})()));
