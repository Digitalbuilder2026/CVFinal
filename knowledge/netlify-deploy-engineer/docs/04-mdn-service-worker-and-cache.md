# Service worker lifecycle and the Cache API (MDN)

**Sources:**
- MDN, *Using Service Workers*: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
- MDN, `Cache`: https://developer.mozilla.org/en-US/docs/Web/API/Cache

## Lifecycle facts
- After installing and activating, "the service worker will control pages opened within its scope. Existing documents will have to be reloaded to actually be controlled." That's why the offline test reloads once before going offline.
- Updates: "When installation completes successfully, the new version waits while the old version is still controlling clients."
- "Once all pages controlled by the old version … have closed …, the newly installed service worker receives an `activate` event. The primary use of `activate` is to clean up resources" (old caches).
- "The new service worker can call `skipWaiting()` to ask to be activated without waiting for open pages to be closed." We only do this after the user clicks **Reload** on "Update available".
- `event.waitUntil(promise)` keeps install/activate open until the cache work finishes.

## Cache API
- "a persistent storage mechanism for Request / Response object pairs."
- "An origin can have multiple, named Cache objects. You are responsible for implementing how your script … handles Cache updates. **Items in a Cache do not get updated unless explicitly requested; they don't expire unless deleted.**"
- "You are also responsible for periodically purging cache entries." Cache usage counts toward the origin quota reported by `StorageManager.estimate()`.

## Applied (`../examples/02-offline`)
- `VERSION = 'example-v1'` in the cache name, bumped on every release that changes cached files.
- `install`: `cache.addAll(PRECACHE)`. `activate`: delete every cache that isn't `VERSION`, then `clients.claim()`. `fetch`: same-origin GETs are cache-first.
- Verified: after one online visit, an offline reload rendered the page, and exactly one cache (`example-v1`) existed.
- The precache list for the app must include `/vendor/opencv-4.13.0.js.gz` (3.5 MB), or offline mode will load the UI without the engine.
