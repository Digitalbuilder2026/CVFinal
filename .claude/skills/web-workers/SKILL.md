---
name: web-workers
description: "The app's Web Worker contract: one long-lived classic worker for OpenCV, the message protocol, transferables, job ids, timeouts and terminate/restart. Use when writing or calling the worker."
metadata:
  roster-id: "S16"
  owner: "wasm-expert"
  used-by: "opencv-js-expert, wasm-expert, indexeddb-expert, frontend-engineer, qa-test-engineer, netlify-deploy-engineer"
---
# Web Workers

**Contract v1 + v1.1** (full text: `docs/build/contract.md`; shared by wasm-expert, opencv-js-expert, frontend-engineer, indexeddb-expert, qa-test-engineer and netlify-deploy-engineer; changes need orchestrator approval). Shipped code: `public/js/cv-worker.js` (classic worker) and `public/js/worker-client.js` (ES module).
```
page -> worker : { id, op: 'pixel'|'ascii', settings, width, height, buf }   // buf = RGBA ArrayBuffer, transferred
worker -> page : { type: 'ready', ms } | { type: 'fatal', message }
                 { id, ok: true, result } | { id, ok: false, error: string }
pixel result   : { kind: 'png', pngBlob, width, height, ms, palette?: string[] }
ascii result   : { kind: 'text', text, columns, rows, ms }
```
`ms` is worker-side time for the whole op including PNG encode. The client adds `result.totalMs` (page round trip).

**Client API** (`export class CvWorkerClient`):
- `new CvWorkerClient({ url = 'js/cv-worker.js', loadTimeoutMs = 60000, jobTimeoutMs = 20000, debounceMs = 0 })`. `debounceMs` is an optional delay before a queued job is sent (sliders: about 150).
- `.ready`: `Promise<{ms}>`; rejects with a readable Error on fatal or load timeout.
- `.run(op, imageData, settings)`: one job at a time. A newer `run()` replaces a queued one; the older promise rejects with `AbortError`. The caller's ImageData stays usable (a copy is transferred).
- `.onStatus(cb)`: `cb({ state, message })`; returns an unsubscribe function. `state` is exactly `'loading' | 'ready' | 'busy' | 'error' | 'restarting'`.
- `.restart()`: terminate and start a fresh worker (for a Retry button after a `LoadError`). `.dispose()`: stop for good; pending work rejects with `AbortError`.

**Error names** (`error.name`, v1.1): `TimeoutError` (job > 20 s; the worker was terminated and restarted), `AbortError` (superseded, restarted or disposed), `LoadError` (OpenCV failed to load or took > 60 s), `JobError` (the pipeline threw; the message is readable, numeric OpenCV errors are decoded).

Rules:
- **One** classic worker loads OpenCV once and stays alive.
- The page never calls `cv.*`. Workers have no DOM: no `cv.imread`/`cv.imshow` there.
- Transfer big buffers (`postMessage(msg, [buf])`).
- Handle `worker.onerror` and `messageerror`; always clear "Processing..." in both the success and the error path.
- Encode results in the worker (`OffscreenCanvas.convertToBlob`), so the main thread only displays them.
- Pipelines (`public/js/pipelines/`) are classic scripts loaded with `importScripts`; they return plain data, never a Mat.
