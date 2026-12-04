---
name: indexeddb
description: "The app's IndexedDB scan library: database pixel-ascii-studio v1, stores projects/renders/settings, Blob storage, versioned upgrades, onversionchange/onblocked, transactions without await. Use when reading or writing saved data."
metadata:
  roster-id: "S18"
  owner: "indexeddb-expert"
  used-by: "indexeddb-expert, qa-test-engineer"
---
# IndexedDB

Reference: `docs/03-indexeddb-storage.md`. Module: `public/js/db.js` (owner: indexeddb-expert).

**Schema:** database `pixel-ascii-studio`, `DB_VERSION = 1`.

| Store | Key | Indexes |
|---|---|---|
| `projects` | `id`, autoIncrement | `by_createdAt`, `by_mode` |
| `renders` | `id`, autoIncrement | `by_projectId`, `by_createdAt` |
| `settings` | `key` | none |

Rules:
- Upgrades go in `onupgradeneeded` with `if (e.oldVersion < N)` steps. Never lower the version.
- In `onsuccess`, **immediately** set `db.onversionchange = () => { db.close(); showReloadBanner(); }`. Handle `onblocked` with a "close other tabs" message. (A missing handler hung the upgrade in testing.)
- Store **Blobs** (PNG) and plain JSON settings. Never store Mats or base64.
- **Never `await` non-IndexedDB work inside a transaction** (it throws `TransactionInactiveError`; verified). Prepare the data first.
- Resolve on `tx.oncomplete`; reject on `tx.onerror`/`tx.onabort`.
- Saving a project and its first render happens in one `readwrite` transaction over both stores. Deleting a project deletes its renders in the same transaction.
- Gallery: open a cursor on `projects.by_createdAt` with direction `'prev'` (newest first), limit 50.
- Exported API: `openDB, saveProject, addRender, listProjects, getProject, listRenders, deleteProject, getSettings, putSettings, exportAll, resetAll`.
