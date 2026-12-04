# Storage quotas, eviction, estimate() and persist() (MDN)

**Sources:**
- MDN, *Storage quotas and eviction criteria*: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- MDN, `StorageManager.estimate()`: https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/estimate
- MDN, `StorageManager.persist()`: https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist

## Best-effort vs persistent
- "Best-effort: this is the way that data is stored by default. Best-effort data persists as long as the origin is below its quota, the device has enough storage space, and the user doesn't choose to delete the data."
- "when the browser needs to evict best-effort data, it does so without interrupting the user."
- `persist()` "requests permission to use persistent storage, and returns a Promise that resolves to `true` if permission is granted … and `false` otherwise." It is "not available in Web Workers," so call it from the page.

## Quotas
- Chromium (Chrome, Edge): "an origin can store up to 60% of the total disk size in both persistent and best-effort modes."
- Firefox, best-effort: the smaller of "10% of the total disk size" or "10 GiB, which is the group limit."
- Safari / WebKit browser apps: "each origin can store up to around 60% of total disk."
- "Once this limit is reached, browsers throw a `QuotaExceededError` exception which should be handled by using a try...catch block."

## Eviction
- "Browsers use a Least Recently Used (LRU) policy … The data from the least recently used origin is deleted."
- Safari "proactively evicts data when cross-site tracking prevention is turned on. If an origin has no user interaction, such as click or tap, in the last seven days of browser use, its data created from script will be deleted."

## estimate()
- "asks the Storage Manager for how much storage the current origin takes up (`usage`), and how much space is available (`quota`)." It returns a Promise of `{ usage, quota }`.

## Applied
- Call `navigator.storage.persist()` after the first Save, and show the result.
- The Storage panel shows `usage / quota` from `estimate()`.
- Every write goes through `safeWrite()` (`../examples/02-…`), which turns `QuotaExceededError` into "Storage full (X of Y MB). Delete or export old projects."
- Because eviction is real, **Export** (PNG/TXT/JSON) is a must-have feature, not a nice-to-have.
