# 03 — IndexedDB: Projects, Settings and History

**Topic owner:** Storage Engineer agent

---

## 1. Why IndexedDB (and not localStorage)

From MDN and the course deck (slide 8, "A Database Hiding in Your Browser"):
- IndexedDB is a **real, structured, transactional database inside the browser**. It is asynchronous, same-origin, and stores **objects and Blobs**.
- `localStorage` stores **strings only** and is capped at **5 MiB per origin** (MDN quotas page), which is far too small for images.
- IndexedDB **can store `Blob`/`File` objects directly**. No base64 conversion is needed. *Verified:* a 200 KB `image/png` Blob round-tripped with `instanceof Blob === true` and the same size and type.
- Deck caveat: *"Refresh survives ≠ permanent backup."* Data is local to one browser profile and can be cleared, so offer **Export** (download PNG/TXT/JSON).

---

## 2. Schema (database `pixel-ascii-studio`, version 1)

| Object store | keyPath | Indexes | Contents |
|---|---|---|---|
| `projects` | `id` (autoIncrement) | `by_createdAt` (`createdAt`), `by_mode` (`mode`) | `{ id, name, mode: 'pixel'\|'ascii', createdAt, updatedAt, originalBlob, originalW, originalH, thumbBlob }` |
| `renders` | `id` (autoIncrement) | `by_projectId` (`projectId`), `by_createdAt` | `{ id, projectId, createdAt, settings, outputBlob?` (PNG) `, outputText?` (ASCII) `, ms }`. This store is the **history** of every saved render. |
| `settings` | `key` | none | `{ key: 'defaults', value: { mode, blockW, colors, outline, asciiCols, ramp, invert } }`, `{ key: 'ui', value: {...} }` |

Design rules:
- Store **Blobs, never `cv.Mat`** (Mats live in Wasm memory and can't be structured-cloned), and never base64 strings.
- Store a **downscaled original** (long side ≤ 2048 px) and a **small thumbnail** (≤ 256 px) for the gallery grid, so the gallery doesn't decode full images.
- `settings` objects are plain JSON, so a render can be **reproduced** from `originalBlob` + `settings`. That's the deck's "Reopen + Compare" loop.

---

## 3. Versions and upgrades

- `indexedDB.open(name, version)`: the version is a **positive integer**. If it's **higher** than the stored version, `upgradeneeded` fires; if it's **lower**, the open **fails** (`VersionError`).
- `createObjectStore` / `createIndex` / `deleteObjectStore` are **only allowed inside `onupgradeneeded`** (the `versionchange` transaction).
- Write upgrades **incrementally**, so users on any old version get migrated:

```js
const DB_NAME = 'pixel-ascii-studio';
const DB_VERSION = 1;          // bump by 1 for every schema change, never decrease

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = req.result, tx = req.transaction;
      if (e.oldVersion < 1) {
        const p = db.createObjectStore('projects', { keyPath: 'id', autoIncrement: true });
        p.createIndex('by_createdAt', 'createdAt');
        p.createIndex('by_mode', 'mode');
        const r = db.createObjectStore('renders', { keyPath: 'id', autoIncrement: true });
        r.createIndex('by_projectId', 'projectId');
        r.createIndex('by_createdAt', 'createdAt');
        db.createObjectStore('settings', { keyPath: 'key' });
      }
      // if (e.oldVersion < 2) { tx.objectStore('renders').createIndex('by_mode', 'mode'); }
    };
    req.onsuccess = () => {
      const db = req.result;
      // REQUIRED, and must be attached immediately (see "blocked" below):
      db.onversionchange = () => { db.close(); showBanner('A newer version of the app is open. Please reload.'); };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => showBanner('Please close other tabs of this app to finish updating.');
  });
}
```

### `blocked` and `versionchange`: verified behaviour
- MDN: the `blocked` event fires *"when an open connection to a database is blocking a `versionchange` transaction on the same database."* MDN's Using IndexedDB guidance: **always close the db on version change**.
- **Verified in Chromium 158:**
  1. With a v1 connection open and **no** `onversionchange` handler, `open(name, 2)` fired `blocked` and then **hung indefinitely** (still pending after 3 s; in real life, until the other tab closes).
  2. Adding `onversionchange = () => db.close()` **after** the blocked request was already queued **did not help**: the event had already been sent. **Attach `onversionchange` in `onsuccess`, the moment every connection opens.**
- Practical cause: the app is open in **two tabs**, or an old tab survives a redeploy that bumped `DB_VERSION`.

---

## 4. Transactions

- Modes: `readonly` (default), `readwrite`; `versionchange` only during upgrades.
- Use the **smallest scope**: list only the stores you need, e.g. `db.transaction(['projects', 'renders'], 'readwrite')`. That makes "save project + first render" **atomic**: both are written or neither is.
- Transactions **auto-commit** as soon as no requests are pending and control returns to the event loop.
- **Never `await` non-IndexedDB work inside a transaction** (worker jobs, `fetch`, `blob.arrayBuffer()`, timers). *Verified:* awaiting a 50 ms timer and then calling `store.add()` threw **`TransactionInactiveError`**. Prepare all Blobs and data **first**, then open the transaction and issue the requests synchronously.
- Resolve "saved" on `tx.oncomplete`, not on the request's `onsuccess` (the transaction can still abort). Handle `tx.onerror` / `tx.onabort`; errors bubble from the request to the transaction to the database.

```js
function saveProjectWithRender(db, project, render) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['projects', 'renders'], 'readwrite');
    let projectId;
    tx.objectStore('projects').add(project).onsuccess = (e) => {
      projectId = e.target.result;
      tx.objectStore('renders').add({ ...render, projectId });
    };
    tx.oncomplete = () => resolve(projectId);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
  });
}

// Gallery, newest first: walk the index with a cursor
function listProjects(db, limit = 50) {
  return new Promise((resolve, reject) => {
    const out = [];
    const req = db.transaction('projects').objectStore('projects')
      .index('by_createdAt').openCursor(null, 'prev');
    req.onsuccess = () => {
      const cur = req.result;
      if (cur && out.length < limit) { out.push(cur.value); cur.continue(); } else resolve(out);
    };
    req.onerror = () => reject(req.error);
  });
}
```

Deleting a project must delete its renders in the **same** transaction (walk `renders.by_projectId` with a cursor and call `cursor.delete()`).

---

## 5. Storage limits and eviction (MDN "Storage quotas and eviction criteria")

| Browser | Per-origin quota (IndexedDB + Cache API + OPFS combined) |
|---|---|
| Chrome / Edge (Chromium) | Up to **60% of total disk**, in both best-effort and persistent modes |
| Firefox | Best-effort: smaller of **10% of disk** or **10 GiB** (group limit); persistent: up to 50% of disk (max 8 TiB) |
| Safari (macOS 14 / iOS 17+) | About **60% of disk** for browser apps; about 15% for apps embedding web views |

- Over quota, writes fail with **`QuotaExceededError`**. Wrap saves in `try/catch` and tell the user to delete old projects or export them.
- **Best-effort is the default.** Under storage pressure the browser evicts the **least recently used** origin, and eviction deletes **all** of that origin's data (IndexedDB and Cache together).
- **Safari** deletes script-created data for sites with no user interaction in the last **7 days of browser use** when tracking prevention is on. Mention this in the README and support Export.
- `navigator.storage.persist()` asks for persistent storage (Chrome/Safari decide automatically; Firefox shows a prompt). `navigator.storage.estimate()` returns `{ usage, quota }`. Show it in a "Storage" panel. *Verified:* headless Chromium reported a 10.7 GB quota.
- Private/Incognito windows may have smaller quotas, and their data is deleted when the window closes.

```js
async function storageInfo() {
  const { usage, quota } = await navigator.storage.estimate();
  const persisted = await navigator.storage.persisted?.();
  return { usedMB: (usage / 1e6).toFixed(1), quotaMB: (quota / 1e6).toFixed(0), persisted };
}
```

---

## 6. Export / import (backup)
- **Export one render:** `URL.createObjectURL(outputBlob)` → `<a download="pixel-art.png">`; ASCII → `new Blob([text], { type: 'text/plain' })`.
- **Export all:** JSON of metadata + settings (Blobs as separate files, or base64 only inside the export file).
- **Clear all data** button: close the connection first, then `indexedDB.deleteDatabase(DB_NAME)`. Its `onblocked` fires if another tab holds a connection.

---

## Sources
- MDN IndexedDB API: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API
- MDN Using IndexedDB: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
- MDN `blocked` event: https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/blocked_event
- MDN `versionchange` event: https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/versionchange_event
- MDN Storage quotas and eviction criteria: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- Course deck slide 8, "A Database Hiding in Your Browser"
