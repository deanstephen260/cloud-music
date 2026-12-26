self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
// Playback and account requests remain network-only.
self.addEventListener('fetch',()=>{});
