/**
 * Example 02: save a project and its first render (a PNG Blob) atomically, list newest-first through
 * an index, and delete a project together with its renders.
 *
 * Rules shown (MDN "Using IndexedDB" and IDBTransaction):
 *  - "All reading and writing of data is done within transactions."
 *  - A transaction auto-commits when no requests are pending, so DON'T `await` other work
 *    (fetch, timers, blob.arrayBuffer(), ...) inside it. Prepare data first, then make the requests.
 *  - Use `readwrite` only when writing; resolve on `complete`, reject on `error`/`abort`.
 *  - Blobs and Files can be stored directly (structured clone).
 * References:
 *  - https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
 *  - https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction
 *  - https://developer.mozilla.org/en-US/docs/Web/API/IDBIndex
 *  - https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Basic_Terminology
 */
const done = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = () => reject(tx.error);
  tx.onabort = () => reject(tx.error || new DOMException('Transaction aborted', 'AbortError'));
});

/** @returns {Promise<{projectId:number, renderId:number}>} */
export async function saveProjectWithRender(db, { title, mode, settings }, pngBlob) {
  const createdAt = Date.now(); // everything prepared BEFORE the transaction starts
  const tx = db.transaction(['projects', 'renders'], 'readwrite');
  const ids = {};
  const pReq = tx.objectStore('projects').add({ title, mode, settings, createdAt });
  pReq.onsuccess = () => {
    ids.projectId = pReq.result;
    // still inside the transaction: chained from a request's success handler
    const rReq = tx.objectStore('renders').add({ projectId: ids.projectId, blob: pngBlob, settings, createdAt });
    rReq.onsuccess = () => { ids.renderId = rReq.result; };
  };
  await done(tx);
  return ids;
}

/** Newest first, using a cursor on the by_createdAt index in 'prev' direction. */
export function listProjects(db, limit = 50) {
  return new Promise((resolve, reject) => {
    const out = [];
    const req = db.transaction('projects').objectStore('projects').index('by_createdAt').openCursor(null, 'prev');
    req.onsuccess = () => {
      const cur = req.result;
      if (cur && out.length < limit) { out.push(cur.value); cur.continue(); } else resolve(out);
    };
    req.onerror = () => reject(req.error);
  });
}

export function getRenders(db, projectId) {
  return new Promise((resolve, reject) => {
    const req = db.transaction('renders').objectStore('renders').index('by_projectId').getAll(projectId);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Delete a project and all its renders in ONE transaction (all or nothing). */
export async function deleteProject(db, projectId) {
  const tx = db.transaction(['projects', 'renders'], 'readwrite');
  tx.objectStore('projects').delete(projectId);
  const idx = tx.objectStore('renders').index('by_projectId');
  idx.openKeyCursor(IDBKeyRange.only(projectId)).onsuccess = (e) => {
    const cur = e.target.result;
    if (cur) { tx.objectStore('renders').delete(cur.primaryKey); cur.continue(); }
  };
  await done(tx);
}

/** Wrap writes so a full disk produces a helpful message. */
export async function safeWrite(fn) {
  try { return await fn(); } catch (err) {
    if (err && err.name === 'QuotaExceededError') {
      const { usage, quota } = await navigator.storage.estimate();
      throw new Error(`Storage full (${Math.round(usage / 1e6)} of ${Math.round(quota / 1e6)} MB). Delete or export old projects.`);
    }
    throw err;
  }
}
