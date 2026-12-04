---
name: service-worker-offline
description: "Optional offline mode with a service worker and Cache API (versioned precache of HTML/CSS/JS/opencv gz, cache-first, old-cache cleanup, update prompt). Use when building or debugging offline support."
metadata:
  roster-id: "S34"
  owner: "netlify-deploy-engineer"
  used-by: "frontend-engineer, qa-test-engineer, netlify-deploy-engineer"
---
# Service worker & Cache API (offline mode)

```js
// public/sw.js
const VERSION = 'pixel-studio-v1';             // bump on every release that changes cached files
const PRECACHE = ['/', '/index.html', '/css/tokens.css', '/css/app.css', '/js/main.js', '/js/db.js',
  '/js/worker-client.js', '/js/ui.js', '/js/cv-worker.js', '/vendor/opencv-4.13.0.js.gz'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(PRECACHE))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys =>
  Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request)));
});
```

Rules:
- Register it from `main.js` after the page loads. Show "Ready to work offline" once installed.
- When a new worker is waiting, show "Update available → Reload" (`skipWaiting` on the user's click), never a silent swap.
- `sw.js` is served with `Cache-Control: no-cache` (skill `http-caching-headers`).
- Test with DevTools → Application → Service workers → **Offline**, and in Playwright with `context.setOffline(true)`.
- Debugging stale code: use Update on reload / Bypass for network / Unregister (skill `chrome-devtools-application`).
