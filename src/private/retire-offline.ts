// Do not delete the old encrypted IndexedDB vault. It may contain unsynchronised edits.
export async function retireOfflineShell(){
  if('serviceWorker' in navigator){
    for(const registration of await navigator.serviceWorker.getRegistrations()){
      if([registration.active,registration.waiting,registration.installing].some(worker=>worker&&new URL(worker.scriptURL).pathname==='/screen-offline.js'))await registration.unregister();
    }
  }
  if('caches' in window)for(const key of await caches.keys())if(key.startsWith('taiyou-screen-shell-'))await caches.delete(key);
}
