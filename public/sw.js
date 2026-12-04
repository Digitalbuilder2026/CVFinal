// Service worker for the Pixel Art & ASCII Art Studio (offline mode).
// Sources (MDN): Using Service Workers https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
//                Cache https://developer.mozilla.org/en-US/docs/Web/API/Cache
// Served with Cache-Control: no-cache (netlify.toml), so a fixed sw.js always reaches users.
//
// Update flow: a new deploy with a new VERSION installs in the background and then WAITS.
// The page shows "Update available. Reload" and sends {type:'skipWaiting'} only on the user's click.
// The worker never swaps itself in silently.
//
// Install is all-or-nothing: if any PRECACHE file is missing, the install fails and the
// old worker keeps running. This is deliberate, because every file exists at release. During
// development a missing file means offline mode is off, and the page reports that. The
// app still works online.

// Bump VERSION whenever a precached file changes. Old caches are deleted on activate.
const VERSION = 'pixel-studio-v2';

// Paths are relative to this file, which sits at the site root, so the scope is "/".
const PRECACHE = [
  './',
  'favicon.svg',
  'index.html',
  'how-it-works.html',
  'resources.html',
  'css/tokens.css',
  'css/app.css',
  'js/main.js',
  'js/ui.js',
  'js/db.js',
  'js/worker-client.js',
  'js/cv-worker.js',
  'js/pipelines/pixel.js',
  'js/pipelines/ascii.js',
  'vendor/opencv-4.13.0.js.gz',
];

self.addEventListener('install', (event) => {
  // addAll is atomic: one failed fetch rejects the whole install (see the note above).
  event.waitUntil(
    caches.open(VERSION).then((cache) =>
      cache.addAll(PRECACHE.map((p) => new URL(p, self.registration.scope).href)),
    ),
  );
});

self.addEventListener('activate', (event) => {
  // Delete every cache except this version, so old precached code cannot be served.
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Sent by the page only after the user clicks "Reload" on the update prompt.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // Only same-origin GETs are cached. Anything else goes straight to the network.
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Cache-first. Requests not in the precache go to the network and are not stored,
  // so the cache holds only the release files listed above.
  event.respondWith(
    caches.open(VERSION).then((cache) => cache.match(req)).then((hit) => hit || fetch(req)),
  );
});
