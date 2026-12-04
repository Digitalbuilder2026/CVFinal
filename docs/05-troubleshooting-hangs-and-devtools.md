# 05 — Why the App Can Hang, and How to Fix It in Chrome DevTools

**Topic owner:** QA Tester agent (prevention), plus the user-facing help text in the app

Each hang below was either **reproduced in headless Chromium 158** while researching, or is documented by the official sources listed at the end.

---

## 1. Hang causes, symptoms and prevention

| # | Cause | What the user sees | Prevention in code |
|---|---|---|---|
| H1 | **`cv` treated as a Promise.** OpenCV's Module object has its own `.then`, so `return cv` / `resolve(cv)` never settles. *(Reproduced.)* | "Loading OpenCV…" forever, no console error | Return `{ cv }`, never `cv` (doc 01 §4) |
| H2 | **Waiting on `onRuntimeInitialized`** that was replaced or never fires. *(Reproduced.)* | "Loading OpenCV…" forever | Poll for `cv.Mat` with a **timeout**; show an error after 60 s |
| H3 | **`opencv.js` fails to download** (404, file >10 MB rejected by the Netlify deploy, offline without a cache) | Spinner forever, or `HTTP 404` | Check `res.ok`, show the error; keep the file <10 MB (gzipped, doc 04) |
| H4 | **Stuck or crashed worker**: an infinite loop, a huge image, or an uncaught exception | "Processing…" never ends; UI still clickable | Per-job **timeout** → `worker.terminate()` + restart; `worker.onerror`; `try/catch` around every job |
| H5 | **Wasm out of memory**: the heap is capped at **1024 MB** (measured), plus leaked Mats | Random failures after many edits; numeric errors like `7084672` | `.delete()` every Mat in `finally`; downscale input to ≤2048 px; decode errors with `cv.exceptionFromPtr(e).msg` |
| H6 | **Blocked IndexedDB upgrade**: another tab holds an older-version connection without `onversionchange`. *(Reproduced: `open(v2)` fired `blocked`, then never finished.)* | App stuck on "Opening database…" after a redeploy, or with 2 tabs open | `db.onversionchange = () => db.close()` **immediately in `onsuccess`**; handle `onblocked` with a "close other tabs" banner |
| H7 | **`TransactionInactiveError`**: awaiting non-IDB work inside a transaction. *(Reproduced.)* | "Save" fails or the gallery is empty | Prepare Blobs first, then do synchronous IDB requests in one transaction |
| H8 | **`QuotaExceededError`** or Safari's 7-day eviction | Save fails / projects vanish | `try/catch`, show `navigator.storage.estimate()`, offer Export |
| H9 | **Main-thread freeze**: OpenCV run on the page instead of the worker, or huge ASCII text in the DOM | Whole tab unresponsive, "Page unresponsive" dialog | All `cv.*` calls in the worker; cap ASCII columns (≤ 200); debounce sliders |
| H10 | **Stale service worker / cache**: old code served after a fix was deployed | Bug "still there" after deploy; mixed old/new files | Versioned cache names, `sw.js` with `Cache-Control: no-cache`, `skipWaiting` + reload prompt |

---

## 2. Fixing it in Chrome DevTools (step by step for the user)

Open DevTools with **F12** (or **Ctrl+Shift+I** / **Cmd+Opt+I** on Mac) → **Application** panel.

### A. Look at or delete saved data (IndexedDB)
From Chrome's "View and change IndexedDB data":
1. **Application** → expand **IndexedDB** in the left sidebar. Databases are listed as `name - origin` (e.g. `pixel-ascii-studio - https://<site>.netlify.app`).
2. Click the **database** to see its origin and **version number**. A version lower than the app's `DB_VERSION` points to cause H6.
3. Click an **object store** (`projects`, `renders`, `settings`) to see key-value pairs, **Total entries**, and **Key generator value**. Click a **Value** cell to expand it. Click an **index** to sort by it.
4. Values **don't update in real time**. Click **Refresh** (object store) or **Refresh database**.
5. Delete one entry: select the row → press **Delete** or click **Delete Selected**.
6. Empty a store: **Clear object store**.
7. Remove the whole database: select the database → **Delete database**.
8. Values can't be edited in this panel; use the Console or a **Snippet** for that.

### B. Reset everything for the site ("Clear site data")
1. **Application** → **Storage** (called "Clear storage" in older Chrome versions).
2. The pie chart shows usage by IndexedDB, Cache Storage and service workers. You can also **Simulate custom storage quota** to test `QuotaExceededError` (H8).
3. Make sure **IndexedDB**, **Cache storage** and **Unregister service workers** are checked.
4. Click **Clear site data**, then reload the page.
   This fixes H6 (stuck upgrade), H8 (full storage) and H10 (stale service worker) in one go. **It deletes all saved projects**, so export first if possible.
   Shortcut: Command Menu (**Ctrl+Shift+P**) → type "Clear site data".

### C. Service worker problems (H10)
**Application → Service workers**:
- **Update on reload**: always fetch the newest `sw.js` while debugging.
- **Bypass for network**: ignore the service worker and load straight from Netlify.
- **Unregister**: remove a broken service worker.
- **Offline**: test the offline mode from the course brief.
- **Application → Cache storage**: inspect, refresh or delete cached files.

### D. Stuck worker or "Loading OpenCV…" (H1–H5)
1. **Console**: look for red errors. In the context dropdown at the top of the Console, select the worker (`cv-worker.js`) to see the worker's own logs.
2. **Network**: is `opencv-4.13.0.js.gz` **200** and about **3.5 MB**? 404 → wrong path or missing from the deploy (H3). Status **(failed)** while offline → no cache (H10).
3. **Sources → Threads**: pause the worker to see where it's stuck (an infinite loop shows up immediately).
4. **Memory / Performance monitor**: JS heap or memory climbing on every slider move points to un-deleted Mats (H5).
5. Quick reset without losing data: just **reload the tab**. That kills the worker and resets the Wasm heap; IndexedDB data survives.

### E. Two tabs open (H6)
Close every other tab of the app, then reload. If it's still stuck: section B.

---

## 3. Built-in safety nets the app should have (so users rarely need DevTools)

- A status bar showing **OpenCV: loading / ready / failed**, **DB: ready / blocked**, and **storage used / quota**.
- Timeouts everywhere: OpenCV load 60 s, each job 20 s, DB open 10 s. Each one ends in a readable message, never an endless spinner.
- A **"Reset app data"** button in Settings that closes the DB, calls `indexedDB.deleteDatabase`, unregisters the service worker and clears caches. It's the in-app version of **Clear site data**.
- A Help panel linking to this checklist.

---

## Sources
- Chrome DevTools, View and change IndexedDB data: https://developer.chrome.com/docs/devtools/storage/indexeddb
- Chrome DevTools, Application panel overview (Storage tab, clear site data, simulate quota): https://developer.chrome.com/docs/devtools/application
- Chrome DevTools, View cache data (Application > Storage > Clear site data): https://developer.chrome.com/docs/devtools/storage/cache
- Chrome DevTools, Debug Progressive Web Apps (Service workers pane): https://developer.chrome.com/docs/devtools/progressive-web-apps
- Chrome DevTools, Clear site data from the Command Menu (Chrome 75): https://developer.chrome.com/blog/new-in-devtools-75#clear
- MDN `blocked` event: https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/blocked_event
- MDN Storage quotas and eviction criteria: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- MDN Using Web Workers: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers
- Netlify Large files: https://docs.netlify.com/build/configure-builds/troubleshooting-tips/#large-files-or-sites
