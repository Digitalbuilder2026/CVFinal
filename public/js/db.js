/**
 * db.js - the ONLY module that touches indexedDB (owner: Archie).
 *
 * Database 'pixel-ascii-studio' v1 (shared contract v1):
 *   projects { id (UUID, keyPath), name, createdAt, updatedAt, sourceBlob, thumbBlob, width, height }  index: updatedAt
 *   renders  { id (UUID, keyPath), projectId, mode 'pixel'|'ascii', settings, blob, ms, createdAt }     index: projectId
 *   settings { key (keyPath) }  one record, key 'app': { key:'app', value:{...}, updatedAt }
 * Blobs and JSON only, never base64, never cv.Mat.
 *
 * Rules kept everywhere below:
 *  - One transaction, no awaits: callers prepare every Blob first; inside a transaction we only
 *    issue requests (chained from request callbacks) and resolve on tx.oncomplete.
 *  - Every connection gets onversionchange -> close() the moment it opens.
 *  - Error names (contract v1.1): 'TimeoutError' (open > 10 s), 'BlockedError' (open/upgrade/delete blocked by
 *    another tab), 'QuotaExceededError' (storage full); others keep the native DOMException name.
 */
export const DB_NAME = 'pixel-ascii-studio';
export const DB_VERSION = 1;
export const OPEN_TIMEOUT_MS = 10000;
export const SETTINGS_KEY = 'app';

/** Each step upgrades (n-1) -> n and is additive. Never edit an old step; add a new one and bump DB_VERSION. */
const MIGRATIONS = {
  1(db) {
    const projects = db.createObjectStore('projects', { keyPath: 'id' });
    projects.createIndex('updatedAt', 'updatedAt');
    const renders = db.createObjectStore('renders', { keyPath: 'id' });
    renders.createIndex('projectId', 'projectId');
    db.createObjectStore('settings', { keyPath: 'key' });
  },
  // 2(db, tx) { tx.objectStore('renders').createIndex('createdAt', 'createdAt'); },
};

let cached = null; // Promise<IDBDatabase> | null, reset when the connection closes
let versionChangeListener = () => {};
let blockedListener = () => {};

/**
 * Register a callback fired at once when an open is blocked by another tab (the open keeps waiting
 * until the 10 s timeout, which then rejects with name 'BlockedError'). Lets the UI show
 * "close the other tab" immediately instead of after 10 s.
 * @param {(e: Event) => void} fn
 */
export function onDbBlocked(fn) { blockedListener = typeof fn === 'function' ? fn : () => {}; }

/**
 * Register a callback for "another tab wants a newer schema; this connection was closed".
 * @param {(e: Event) => void} fn
 */
export function onDbVersionChange(fn) { versionChangeListener = typeof fn === 'function' ? fn : () => {}; }

const named = (name, message) => { const e = new Error(message); e.name = name; return e; };

/** Turn raw DOM errors into readable Errors; keeps the original name for QuotaExceededError. */
function readable(err, what = 'saving') {
  if (!err) return new Error(`Storage error while ${what}.`);
  if (err.name === 'QuotaExceededError') {
    const e = new Error('Storage full: delete or export old projects, then try again.');
    e.name = 'QuotaExceededError'; e.cause = err; return e;
  }
  if (err instanceof Error && !(typeof DOMException !== 'undefined' && err instanceof DOMException)) return err;
  const e = new Error(`Storage error while ${what}: ${err.message || err.name}`);
  e.name = err.name || 'Error'; e.cause = err; return e;
}

/**
 * Open (and cache) the database. With no options the one shared connection is reused and reopened
 * if it was closed (e.g. by versionchange). Any option (name/version) opens a separate, uncached
 * connection - meant for tests.
 * Rejects with a readable Error after timeoutMs (default 10 s); if a blocked event was seen the
 * message says to close other tabs.
 * @param {{name?:string, version?:number, timeoutMs?:number, onBlocked?:Function}} [opts]
 * @returns {Promise<IDBDatabase>}
 */
export function openDB(opts) {
  const custom = opts && Object.keys(opts).length > 0;
  if (!custom && cached) return cached;
  const p = rawOpen(opts || {});
  if (!custom) {
    cached = p;
    p.catch(() => { if (cached === p) cached = null; });
  }
  return p;
}

function rawOpen({ name = DB_NAME, version = DB_VERSION, timeoutMs = OPEN_TIMEOUT_MS, onBlocked } = {}) {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('Saving is not available in this browser (IndexedDB missing).')); return; }
    let settled = false, blocked = false;
    const timer = setTimeout(() => {
      settled = true;
      reject(named(blocked ? 'BlockedError' : 'TimeoutError', blocked
        ? 'The library is waiting for another tab of this app. Close other tabs of this app and reload.'
        : 'Opening saved projects timed out. Reload the page; if it keeps happening, reset app data.'));
    }, timeoutMs);
    let req;
    try { req = indexedDB.open(name, version); } catch (e) { clearTimeout(timer); reject(readable(e, 'opening')); return; }
    req.onupgradeneeded = (e) => {
      const db = req.result, tx = req.transaction;
      for (let v = e.oldVersion + 1; v <= (e.newVersion || version); v++) MIGRATIONS[v]?.(db, tx);
    };
    req.onblocked = (e) => { blocked = true; try { blockedListener(e); onBlocked?.(e); } catch { /* UI callback must not break open */ } };
    req.onsuccess = () => {
      const db = req.result;
      // Attach immediately: a missing handler hung upgrades in testing.
      db.onversionchange = (e) => {
        db.close();
        cached = null;
        try { versionChangeListener(e); } catch { /* ignore */ }
      };
      db.onclose = () => { cached = null; };
      clearTimeout(timer);
      if (settled) { db.close(); return; } // arrived after the timeout: don't leak a connection
      settled = true;
      resolve(db);
    };
    req.onerror = () => { clearTimeout(timer); if (!settled) { settled = true; reject(readable(req.error, 'opening')); } };
  });
}

/** Resolve on tx.oncomplete (data is durable), reject on error/abort with a readable Error. */
function done(tx, what) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(readable(tx.error, what));
    tx.onabort = () => reject(readable(tx.error || new DOMException('Transaction aborted', 'AbortError'), what));
  });
}

/** Open a transaction; synchronous failures (closed connection, bad store) become readable rejections. */
async function begin(stores, mode) {
  const db = await openDB();
  try { return db.transaction(stores, mode); } catch (e) {
    cached = null; // closed meanwhile: reopen once
    const db2 = await openDB();
    return db2.transaction(stores, mode);
  }
}

const req2p = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(readable(req.error, 'reading'));
});

const uuid = () => (crypto.randomUUID ? crypto.randomUUID()
  : 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10));

/**
 * Create or update a project (id absent = create). Optionally store its first render in the SAME
 * transaction (all or nothing). Blobs (sourceBlob, thumbBlob, render.blob) must already exist.
 * Update keeps the stored createdAt and any field you leave out (shallow merge).
 * @param {{id?:string,name?:string,sourceBlob?:Blob,thumbBlob?:Blob,width?:number,height?:number}} project
 * @param {object} [firstRender] render fields (mode, settings, blob, ms); projectId is filled in.
 * @returns {Promise<{project:object, render:object|null}>} the stored records
 * @throws {Error} name 'QuotaExceededError' when storage is full
 */
export async function saveProject(project, firstRender) {
  if (!project || typeof project !== 'object') throw new Error('saveProject needs a project object.');
  const now = Date.now();
  const tx = await begin(['projects', 'renders'], 'readwrite');
  const out = { project: null, render: null };
  try {
    const store = tx.objectStore('projects');
    const write = (existing) => {
      const rec = { ...(existing || {}), ...project, id: project.id || uuid(), updatedAt: now };
      rec.createdAt = existing?.createdAt ?? project.createdAt ?? now;
      out.project = rec;
      store.put(rec);
      if (firstRender) {
        const r = { ...firstRender, id: firstRender.id || uuid(), projectId: rec.id, createdAt: firstRender.createdAt ?? now };
        out.render = r;
        tx.objectStore('renders').put(r);
      }
    };
    if (project.id) {
      const g = store.get(project.id);
      g.onsuccess = () => write(g.result);
    } else write(null);
  } catch (e) { try { tx.abort(); } catch { /* already done */ } throw readable(e); }
  await done(tx, 'saving the project');
  return out;
}

/**
 * Store one render (PNG Blob, or text/plain Blob for ASCII) and bump the project's updatedAt,
 * in one transaction. Rejects if the project does not exist.
 * @param {{projectId:string, mode:'pixel'|'ascii', settings:object, blob:Blob, ms?:number}} render
 * @returns {Promise<object>} the stored render
 */
export async function addRender(render) {
  if (!render?.projectId) throw new Error('addRender needs a projectId.');
  if (!(render.blob instanceof Blob)) throw new Error('addRender needs a Blob (never base64).');
  const now = Date.now();
  const tx = await begin(['projects', 'renders'], 'readwrite');
  const rec = { ...render, id: render.id || uuid(), createdAt: render.createdAt ?? now };
  let missing = false;
  try {
    const g = tx.objectStore('projects').get(render.projectId);
    g.onsuccess = () => {
      if (!g.result) { missing = true; tx.abort(); return; }
      tx.objectStore('projects').put({ ...g.result, updatedAt: now });
      tx.objectStore('renders').put(rec);
    };
  } catch (e) { try { tx.abort(); } catch { /* ignore */ } throw readable(e); }
  try { await done(tx, 'saving the render'); } catch (e) {
    if (missing) throw new Error('That project no longer exists, so the render was not saved.');
    throw e;
  }
  return rec;
}

/**
 * Gallery list, newest first (by updatedAt index, 'prev').
 * Records are returned WITHOUT sourceBlob (thumbBlob is kept) so the gallery never holds full
 * images in memory; use getProject(id) to get the source. Cost: the cursor still reads each record's
 * metadata; Blob bytes are not loaded until used.
 * @param {{limit?:number}} [opts] default limit 50
 * @returns {Promise<object[]>}
 */
export async function listProjects({ limit = 50 } = {}) {
  const tx = await begin('projects', 'readonly');
  return new Promise((resolve, reject) => {
    const out = [];
    const r = tx.objectStore('projects').index('updatedAt').openCursor(null, 'prev');
    r.onsuccess = () => {
      const cur = r.result;
      if (cur && out.length < limit) { const { sourceBlob, ...rest } = cur.value; out.push(rest); cur.continue(); }
      else resolve(out);
    };
    r.onerror = () => reject(readable(r.error, 'listing projects'));
  });
}

/** @param {string} id @returns {Promise<object|null>} full record incl. sourceBlob, or null */
export async function getProject(id) {
  const tx = await begin('projects', 'readonly');
  const v = await req2p(tx.objectStore('projects').get(id));
  return v ?? null;
}

/** Renders of a project, newest first (blobs included; they are handles until read).
 * @param {string} projectId @returns {Promise<object[]>} */
export async function listRenders(projectId) {
  const tx = await begin('renders', 'readonly');
  const all = await req2p(tx.objectStore('renders').index('projectId').getAll(projectId));
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Delete a project and all its renders in ONE transaction (all or nothing).
 * The UI must confirm first; this call does not ask.
 * @param {string} id @returns {Promise<void>}
 */
export async function deleteProject(id) {
  const tx = await begin(['projects', 'renders'], 'readwrite');
  tx.objectStore('projects').delete(id);
  const renders = tx.objectStore('renders');
  renders.index('projectId').openKeyCursor(IDBKeyRange.only(id)).onsuccess = (e) => {
    const cur = e.target.result;
    if (cur) { renders.delete(cur.primaryKey); cur.continue(); }
  };
  await done(tx, 'deleting the project');
}

/** @returns {Promise<object>} the saved app settings (plain JSON), or {} if none yet */
export async function getSettings() {
  const tx = await begin('settings', 'readonly');
  const rec = await req2p(tx.objectStore('settings').get(SETTINGS_KEY));
  return rec?.value ?? {};
}

/** Replace the app settings. Must be structured-cloneable JSON.
 * @param {object} value @returns {Promise<void>} */
export async function putSettings(value) {
  const tx = await begin('settings', 'readwrite');
  tx.objectStore('settings').put({ key: SETTINGS_KEY, value, updatedAt: Date.now() });
  await done(tx, 'saving settings');
}

/**
 * Export everything for backup. Nothing is stored as base64 and nothing is base64 here either:
 * returns a JSON-serialisable manifest plus the Blobs as separate files, so the UI can offer
 * "download manifest.json" and each file (or a zip it builds itself).
 * Reads happen in one readonly transaction; Blobs are handles, no bytes are read here.
 * @returns {Promise<{manifest:object, files:{name:string, blob:Blob}[], blobCount:number}>}
 */
export async function exportAll() {
  const tx = await begin(['projects', 'renders', 'settings'], 'readonly');
  const [projects, renders, settingsRec] = await Promise.all([
    req2p(tx.objectStore('projects').getAll()),
    req2p(tx.objectStore('renders').getAll()),
    req2p(tx.objectStore('settings').get(SETTINGS_KEY)),
  ]);
  const files = [];
  const add = (name, blob) => { if (blob instanceof Blob) { files.push({ name, blob }); return name; } return null; };
  const pm = projects.map((p) => ({
    id: p.id, name: p.name, createdAt: p.createdAt, updatedAt: p.updatedAt, width: p.width, height: p.height,
    sourceFile: add(`projects/${p.id}/source`, p.sourceBlob), thumbFile: add(`projects/${p.id}/thumb`, p.thumbBlob),
  }));
  const rm = renders.map((r) => {
    const ext = r.blob?.type === 'image/png' ? 'png' : (r.blob?.type || '').startsWith('text/') ? 'txt' : 'bin';
    return { id: r.id, projectId: r.projectId, mode: r.mode, settings: r.settings, ms: r.ms, createdAt: r.createdAt,
      type: r.blob?.type, file: add(`renders/${r.id}.${ext}`, r.blob) };
  });
  return {
    manifest: { app: 'pixel-ascii-studio', dbVersion: DB_VERSION, exportedAt: new Date().toISOString(),
      settings: settingsRec?.value ?? {}, projects: pm, renders: rm },
    files, blobCount: files.length,
  };
}

/**
 * Delete the whole database (Reset app data). Closes our connection first. Other tabs close theirs
 * through onversionchange. If still blocked after timeoutMs, rejects with a readable Error.
 * The UI must confirm first and also clear caches / service worker (not db.js's job).
 * @param {{timeoutMs?:number, name?:string}} [opts]
 * @returns {Promise<void>}
 */
export async function resetAll({ timeoutMs = OPEN_TIMEOUT_MS, name = DB_NAME } = {}) {
  if (name === DB_NAME && cached) { const p = cached; cached = null; try { (await p).close(); } catch { /* not open */ } }
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(named('BlockedError', 'Reset is waiting for another tab of this app. Close other tabs and try again.')), timeoutMs);
    const r = indexedDB.deleteDatabase(name);
    r.onsuccess = () => { clearTimeout(timer); resolve(); };
    r.onerror = () => { clearTimeout(timer); reject(readable(r.error, 'resetting')); };
    // onblocked: keep waiting; open connections close themselves on versionchange.
  });
}

/**
 * Addition: storage usage for a Storage panel.
 * @returns {Promise<{usage:number|null, quota:number|null, persisted:boolean|null}>}
 */
export async function storageEstimate() {
  const s = globalThis.navigator?.storage;
  let usage = null, quota = null, persisted = null;
  try { ({ usage, quota } = await s.estimate()); } catch { /* unsupported */ }
  try { persisted = await s.persisted(); } catch { /* unsupported */ }
  return { usage, quota, persisted };
}

/** Addition: ask the browser to keep our data (call after the first save). @returns {Promise<boolean>} */
export async function requestPersist() {
  try { return await navigator.storage.persist(); } catch { return false; }
}
