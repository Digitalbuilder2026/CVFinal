---
name: browser-storage-limits
description: "Browser storage quotas and eviction for IndexedDB data (estimate/persist, QuotaExceededError, LRU eviction, Safari 7-day rule) plus export/backup. Use when saving data or building the storage panel."
metadata:
  roster-id: "S19"
  owner: "indexeddb-expert"
  used-by: "indexeddb-expert, qa-test-engineer, netlify-deploy-engineer"
---
# Browser storage limits

| Browser | Quota |
|---|---|
| Chromium | up to 60% of disk per origin |
| Firefox | best-effort min(10% of disk, 10 GiB) |
| Safari | about 60% of disk for browser apps |

- Data is **best-effort** by default. Under storage pressure, the least-recently-used origin's data is wiped completely.
- Safari deletes script-written data after 7 days of browser use with no interaction on the site.
- Call `navigator.storage.persist()` after the user's first save. Show the result.
- Show usage with `navigator.storage.estimate()` → `{ usage, quota }` in a Storage panel.
- Wrap every write in `try/catch` and handle **`QuotaExceededError`** with "Storage full: delete or export old projects".
- Always offer **Export**: PNG/TXT per render, plus a JSON+files bundle for everything. Course deck: "Refresh survives ≠ permanent backup".
- **Reset app data** in Settings: close the DB, `indexedDB.deleteDatabase('pixel-ascii-studio')`, clear the caches, unregister the service worker.
