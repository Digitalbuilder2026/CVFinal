# What to test for this app: hang scenarios and storage (from MDN + Chrome DevTools)

**Sources:**
- MDN, *Using Web Workers* (onerror, terminate): https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers
- MDN, `blocked` event: https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/blocked_event
- MDN, *Storage quotas and eviction criteria* (`QuotaExceededError`): https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- Chrome DevTools, *View and change IndexedDB data*: https://developer.chrome.com/docs/devtools/storage/indexeddb
- Chrome DevTools, *Application panel* (Storage → Simulate custom storage quota, Clear site data): https://developer.chrome.com/docs/devtools/application

## Facts to build tests on
- Worker: "When a runtime error occurs in the worker, its `onerror` event handler is called." `terminate()` stops it immediately. **Test:** a job that never returns must end with "timed out" within the job timeout, and the next job must succeed (proven in `knowledge/wasm-expert/examples/03-opencv-worker`, op `hang`).
- IndexedDB `blocked` fires "when an open connection to a database is blocking a versionchange transaction." **Test:** two connections, old one without `onversionchange` → `blocked`; with it → `upgraded` (proven in the indexeddb test page).
- "Once this limit is reached, browsers throw a `QuotaExceededError`." **Test:** use DevTools → Application → Storage → *Simulate custom storage quota* for a manual check. In Playwright, stub `IDBObjectStore.prototype.add` to throw `new DOMException('', 'QuotaExceededError')` and assert the "Storage full" message.
- DevTools "values … do not update in real-time": in manual checks, click **Refresh database** before reading results.

## Mapping to the hang list (docs/05) and the acceptance list
| Hang | How we test it | Example |
|---|---|---|
| H1–H3 OpenCV never ready | 60 s cap → status shows "failed", not a spinner; 404 path → "HTTP 404" | wasm-expert 03 (fatal path) |
| H4 stuck worker | op `hang` → timeout + restart | wasm-expert 03 |
| H5 leaks | `cv.HEAPU8.length` equal after 50 jobs | wasm-expert 03, opencv examples |
| H6 blocked upgrade | two connections | indexeddb test page / QA 02 |
| H7 await in tx | `TransactionInactiveError` | indexeddb test page |
| H9 main-thread freeze | slider spam → ≤ 2 jobs, page responsive | frontend 02 |
| H10 stale SW | versioned cache name, one cache after activate | netlify 02 / QA 03 |
