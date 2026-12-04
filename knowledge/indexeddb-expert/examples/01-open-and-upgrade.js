/**
 * Example 01: open the database with a versioned upgrade path, safe connection handling and a timeout.
 *
 * Official references (MDN):
 *  - IDBFactory.open(): https://developer.mozilla.org/en-US/docs/Web/API/IDBFactory/open
 *  - upgradeneeded: https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/upgradeneeded_event
 *  - blocked: https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/blocked_event
 *  - versionchange: https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/versionchange_event
 *  - createObjectStore / createIndex:
 *    https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/createObjectStore
 *    https://developer.mozilla.org/en-US/docs/Web/API/IDBObjectStore/createIndex
 */
export const DB_NAME = 'pixel-ascii-studio';
export const DB_VERSION = 1;

/** Each step upgrades from version (n-1) to n. Never edit an old step; add a new one. */
const MIGRATIONS = {
  1(db) {
    const projects = db.createObjectStore('projects', { keyPath: 'id', autoIncrement: true });
    projects.createIndex('by_createdAt', 'createdAt');
    projects.createIndex('by_mode', 'mode');
    const renders = db.createObjectStore('renders', { keyPath: 'id', autoIncrement: true });
    renders.createIndex('by_projectId', 'projectId');
    renders.createIndex('by_createdAt', 'createdAt');
    db.createObjectStore('settings', { keyPath: 'key' });
  },
  // 2(db, tx) { tx.objectStore('projects').createIndex('by_title', 'title'); },
};

/**
 * @param {{name?: string, version?: number, timeoutMs?: number, onBlocked?: Function, onVersionChange?: Function}} [opts]
 * @returns {Promise<IDBDatabase>}
 */
export function openDB({ name = DB_NAME, version = DB_VERSION, timeoutMs = 10000,
  onBlocked = () => {}, onVersionChange = () => {} } = {}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Opening "${name}" timed out. Close other tabs of this app and reload.`)), timeoutMs);
    const req = indexedDB.open(name, version);
    req.onupgradeneeded = (e) => {
      const db = req.result;
      const tx = req.transaction; // the versionchange transaction
      for (let v = e.oldVersion + 1; v <= e.newVersion; v++) MIGRATIONS[v]?.(db, tx);
    };
    req.onblocked = (e) => onBlocked(e); // another tab holds an older connection open; keep waiting (timeout above)
    req.onsuccess = () => {
      clearTimeout(timer);
      const db = req.result;
      // Attach IMMEDIATELY: if a newer version is opened elsewhere, close so its upgrade isn't blocked.
      db.onversionchange = (e) => { db.close(); onVersionChange(e); };
      resolve(db);
    };
    req.onerror = () => { clearTimeout(timer); reject(req.error); }; // e.g. VersionError if version < current
  });
}
