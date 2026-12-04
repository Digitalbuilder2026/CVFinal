---
name: no-hang-error-handling
description: "No-hang design: every wait has a timeout and a visible, human-readable outcome; covers the 10 hang causes in docs/05. Use when writing async code, loaders, workers, DB code or tests."
metadata:
  roster-id: "S26"
  owner: "qa-test-engineer"
  used-by: "opencv-js-expert, wasm-expert, indexeddb-expert, frontend-engineer, qa-test-engineer, netlify-deploy-engineer"
---
# Error handling & no-hang design

Reference: `docs/05-troubleshooting-hangs-and-devtools.md` (H1–H10).

**Timeouts** (each ends in a readable message, never an endless spinner):

| Wait | Timeout | Recovery |
|---|---|---|
| OpenCV load | 60 s | "OpenCV failed to load. Reload the page" |
| Worker job | 20 s | Terminate and restart the worker, show "Processing timed out" |
| DB open | 10 s | If `onblocked`: "Close other tabs of this app" |

Checklist:
- H1: never resolve the thenable `cv`.
- H2: poll `cv.Mat`.
- H3: check `res.ok`.
- H4: job timeout + `worker.onerror`.
- H5: `.delete()` in `finally`, plus input ≤ 2048 px; decode numeric errors with `cv.exceptionFromPtr(e).msg`.
- H6: `onversionchange → close()` right after opening.
- H7: no `await` inside IDB transactions.
- H8: catch `QuotaExceededError`, offer Export.
- H9: no `cv.*` on the main thread; ASCII ≤ 200 columns; debounce.
- H10: versioned service-worker caches, `sw.js` not cached.

UI states: every async action has idle, working, success and error states, and the error state offers a next step (Retry / Reload / Export / Reset app data).
