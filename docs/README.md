# Pixel Art & ASCII Art Studio: Research Docs

**Course:** CAI 2840 Introduction to Computer Vision, final project
**What the app does:** The user uploads a photo. The app turns it into **retro pixel art** (downscale + limited colour palette + hard-edged upscale) or **ASCII text art** (brightness → characters). Everything runs **100% in the browser**:
- **OpenCV.js** (OpenCV compiled to **WebAssembly**) does the image work in a **Web Worker**.
- Projects, settings and render history are saved in **IndexedDB**.
- It is deployed as a **static site on Netlify**.

These docs are the shared context for the team of agents that will build the app. Read this page first, then the topic file for your role.

## Index

| # | File | Topic | Primary reader |
|---|---|---|---|
| 01 | [01-opencv-js-functions-and-loading.md](01-opencv-js-functions-and-loading.md) | Which OpenCV.js functions are used and their exact signatures; pixel-art, ASCII and auto-crop pipelines; how to load `opencv.js` and detect readiness; decoding OpenCV errors | CV Engineer |
| 02 | [02-webassembly-memory-and-web-workers.md](02-webassembly-memory-and-web-workers.md) | Why Wasm makes OpenCV.js fast; the Wasm heap; why every `cv.Mat` must be `.delete()`d; running all work in a Web Worker; message protocol | Wasm/Performance Engineer |
| 03 | [03-indexeddb-storage.md](03-indexeddb-storage.md) | Schema (`projects`, `renders`, `settings`), Blob storage, versions/upgrades, `blocked`/`versionchange`, transactions, quotas/eviction, export | Storage Engineer |
| 04 | [04-netlify-deployment.md](04-netlify-deployment.md) | Static deploy with no build step; **10 MB file limit vs 10.96 MB opencv.js**; `netlify.toml`, caching headers, MIME types, service worker, GitHub CD | DevOps |
| 05 | [05-troubleshooting-hangs-and-devtools.md](05-troubleshooting-hangs-and-devtools.md) | 10 ways the app can hang, how to prevent each, and how a user fixes them in Chrome DevTools (Application → IndexedDB, Storage → Clear site data, Service workers) | QA Tester, UI (help text) |
| — | [expert-roster.md](expert-roster.md) | The 10-agent team (orchestrator, meta, OpenCV.js, WebAssembly, IndexedDB, Sable UI, Wren UX, front-end, QA, Netlify), one-line jobs, skills matrix showing shared skills, and phase plan | Orchestrator, meta-agent |

The team is implemented as Claude Code subagents in `.claude/agents/`, with project skills in `.claude/skills/`. See `../CLAUDE.md`.

## Decisions the build team must follow

1. **OpenCV.js 4.13.0, self-hosted, shipped as `public/vendor/opencv-4.13.0.js.gz` (3.54 MB).** The raw file is 10.96 MB, which is over Netlify's documented 10 MB per-file guidance. The worker gunzips it with `DecompressionStream` (doc 04 §1).
2. **All OpenCV work runs in one classic Web Worker** (`importScripts`). The page never calls `cv.*`. Inside the worker, use `cv.matFromImageData`, not `cv.imread`/`cv.imshow`, which need the DOM. Results come back as PNG Blobs (via `OffscreenCanvas.convertToBlob`) or text.
3. **Readiness = poll for `cv.Mat` with a timeout.** Never `return`/`resolve` the `cv` object itself: it is a thenable and the Promise hangs forever (doc 01 §4).
4. **Every `cv.Mat` / `cv.MatVector` (including `MatVector.get(i)` results) is deleted in a `finally` block.** Downscale input to a ≤ 2048 px long side.
5. **IndexedDB `pixel-ascii-studio` v1**: stores `projects`, `renders`, `settings`. Store Blobs, never Mats or base64. Attach `onversionchange → db.close()` on every connection, and never `await` other work inside a transaction.
6. **Netlify:** `publish = "public"`, empty build command, `immutable` caching only for the versioned file in `/vendor/*`.
7. **Every wait has a timeout and a visible message**: OpenCV load, worker jobs, DB open. No endless spinners.
8. **CSP: `script-src 'self' blob: 'unsafe-eval'`.** OpenCV.js 4.13's embind glue calls `new Function(...)`, so `'wasm-unsafe-eval'` alone makes the worker fail. No inline `<script>`: all JS lives in files (verified by `node scripts/run_knowledge_examples.js csp`).

## Facts verified hands-on (headless Chromium 158, OpenCV.js 4.13.0)

| Fact | Result |
|---|---|
| `opencv.js` size / gzip -9 size | 10,964,323 B / 3,543,358 B |
| Separate `.wasm` file? | No. The Wasm is base64-embedded in the single JS file. |
| `cv` right after load (page and worker) | Plain object, **not** a Promise; `cv.Mat` appears ~200–235 ms later |
| `cv` has its own `.then` (thenable) | Yes. `return cv` from an async function **hangs** |
| gzip → `DecompressionStream` → blob URL → `importScripts` loader | Works 3/3, ~0.8 s to ready |
| Pixel pipeline (resize + 8-colour k-means + upscale + Canny + contours + adaptiveThreshold, 640×480) | ~39 ms in a worker |
| Wasm heap initial / maximum | 128 MB / **1024 MB** |
| 40 × 4 MB Mats without / with `.delete()` | +128 MB / 0 MB heap growth |
| OpenCV error type | A **number**. Decode with `cv.exceptionFromPtr(e).msg`. |
| `imencode`/`imdecode` in the build | **Not included.** Use canvas to encode PNG. |
| `OffscreenCanvas` in the worker | Available |
| IndexedDB Blob round trip | Works (`instanceof Blob`, same size and type) |
| `await` a timer inside an IDB transaction | `TransactionInactiveError` |
| Upgrade while an old connection has no `onversionchange` | `blocked` fires, then the open **hangs** |

## How the docs map to the course deck ("The Browser Is the Computer")
- *Muscle* = WebAssembly (doc 02). *Memory* = IndexedDB (doc 03). *Eyes* = OpenCV.js (doc 01).
- Slide 7: "Delete every allocated Mat" → doc 02 §2.
- Slide 8: "IndexedDB remembers what the tab forgets", "Refresh survives ≠ permanent backup" → doc 03 §1, §6.
- Slide 9: "Service Worker + Cache API… then reopen offline" → doc 04 §4.
- Slide 10 mission (3 photos, change a threshold, save, reload, test offline; speed: measure it; storage: export it; edges: question them) → the acceptance checklist below.

## Acceptance checklist for the finished app
- [ ] Upload 3 different photos; each converts to pixel art and to ASCII.
- [ ] Changing a slider (block size, colours, ASCII width, edge threshold) re-renders without freezing the page.
- [ ] Save → reload the page → the project and its render history are still there (IndexedDB).
- [ ] Processing time is shown in ms (Wasm speed: "measure it").
- [ ] Export PNG / TXT works ("storage: export it").
- [ ] Works offline after the first visit (if the service worker is built).
- [ ] Netlify deploy succeeds; `opencv-4.13.0.js.gz` loads with status 200.
- [ ] DevTools → Application → IndexedDB shows `pixel-ascii-studio` with the 3 stores.
- [ ] No un-deleted Mats: memory is stable after 50 slider changes.

## Research method
- Official pages read: OpenCV.js 4.13.0 tutorials (Using OpenCV.js, Build, image display, basic ops, smoothing, thresholding, Canny, geometric transformations, contours), webassembly.org, MDN (WebAssembly concepts, `instantiateStreaming`, Web Workers, IndexedDB, Using IndexedDB, `blocked` event, storage quotas), Chrome DevTools (IndexedDB, Application panel, cache, PWA debugging), Netlify docs (custom headers, caching overview, troubleshooting/large files, deploy overview).
- Hands-on checks: the official `opencv-4.13.0-docs.zip` release asset was downloaded, and the behaviours above were tested with Playwright in headless Chromium. Each topic file lists its sources at the bottom.
