---
name: chrome-devtools-application
description: "Using the Chrome DevTools Application panel to inspect and fix this app (IndexedDB viewer, Storage > Clear site data, Service workers, Cache storage, worker console). Use when debugging or writing user help."
metadata:
  roster-id: "S20"
  owner: "qa-test-engineer"
  used-by: "indexeddb-expert, qa-test-engineer, netlify-deploy-engineer"
---
# Chrome DevTools: Application panel

Reference: `docs/05-troubleshooting-hangs-and-devtools.md` §2.

**IndexedDB** (Application → IndexedDB → `pixel-ascii-studio`):
- The database view shows the version. Click a store to see entries; click a **Value** cell to expand it.
- Use **Refresh** / **Refresh database**: the view isn't live.
- **Delete Selected**, **Clear object store** and **Delete database** remove data.

**Storage** (Application → Storage):
- Usage pie chart and **Simulate custom storage quota** (for testing `QuotaExceededError`).
- **Clear site data**, with IndexedDB, Cache storage and Unregister service workers checked.
- Also available from the Command Menu (Ctrl/Cmd+Shift+P) → "Clear site data".

**Service workers:** Offline, Update on reload, Bypass for network, Unregister.

**Cache storage:** inspect or delete cached files.

**Worker logs:** pick `cv-worker.js` in the Console's context dropdown. Use Sources → Threads to pause a stuck worker.

**Network:** `opencv-4.13.0.js.gz` should be 200, about 3.5 MB.
