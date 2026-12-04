---
name: web-workers
description: "The app's Web Worker contract: one long-lived classic worker for OpenCV, the message protocol, transferables, job ids, timeouts and terminate/restart. Use when writing or calling the worker."
metadata:
  roster-id: "S16"
  owner: "wasm-expert"
  used-by: "opencv-js-expert, wasm-expert, indexeddb-expert, frontend-engineer, qa-test-engineer, netlify-deploy-engineer"
---
# Web Workers

**Contract** (shared by wasm-expert, frontend-engineer, indexeddb-expert, qa-test-engineer and netlify-deploy-engineer; changes need orchestrator approval):
```
page -> worker : { id, op: 'pixel'|'ascii'|'autocrop', settings, width, height, buf }   // buf transferred
worker -> page : { type: 'ready' } | { type: 'fatal', message }
                 { id, ok: true, result: { pngBlob?, text?, ms, width?, height? } }
                 { id, ok: false, error }
```

Rules:
- **One** classic worker (`public/js/cv-worker.js`) loads OpenCV once and stays alive.
- The page never calls `cv.*`. Workers have no DOM: no `cv.imread`/`cv.imshow` there.
- Transfer big buffers (`postMessage(msg, [buf])`).
- One job at a time. A new slider value replaces the queued job. Debounce input by about 150 ms.
- Per-job timeout of 20 s: on expiry, `worker.terminate()`, create a new worker, reject the job with a readable error.
- Handle `worker.onerror` and `messageerror`; always clear "Processing…" in both success and error paths.
- Encode results in the worker (`OffscreenCanvas.convertToBlob`), so the main thread only displays them.
