// Example 02: versioned precache, cache-first fetch, old-cache cleanup.
// Sources (MDN): Using Service Workers https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
//                Cache https://developer.mozilla.org/en-US/docs/Web/API/Cache
const VERSION = 'example-v1'; // bump when any precached file changes
const PRECACHE = ['./', './index.html']; // the app also lists css/js/worker and /vendor/opencv-4.13.0.js.gz

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => { if (event.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
