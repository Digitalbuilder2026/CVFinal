# Object stores, keys and indexes (MDN)

**Sources:**
- MDN, `IDBDatabase.createObjectStore()`: https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/createObjectStore
- MDN, `IDBObjectStore.createIndex()`: https://developer.mozilla.org/en-US/docs/Web/API/IDBObjectStore/createIndex
- MDN, `IDBIndex`: https://developer.mozilla.org/en-US/docs/Web/API/IDBIndex
- MDN, *IndexedDB key characteristics and basic terminology*: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Basic_Terminology

## Keys
- "Every object store must have a name that is unique within its database. The object store can optionally have a key generator and a key path."
- With a key path, the store uses **in-line keys**: "A key that is stored as part of the stored value. It is found using a key path." (`{ keyPath: 'id', autoIncrement: true }` would give `id` = 1, 2, 3…; our app does not use it, it sets `id = crypto.randomUUID()` itself)
- Key generator: "A mechanism for producing new keys in an ordered sequence … Generators are not shared between stores."

## createIndex(indexName, keyPath, options)
- `keyPath`: "The key path for the index to use." It can be an array for compound keys.
- `options.unique`: "If `true`, the index will not allow duplicate values for a single key. Defaults to `false`."
- `options.multiEntry`: "If `true`, the index will add an entry in the index for each array element when the `keyPath` resolves to an array."
- Only callable during `upgradeneeded` (a `versionchange` transaction).

## Using indexes (patterns in `../examples/02-…`)
- Newest first: `store.index('updatedAt').openCursor(null, 'prev')`, then `cursor.continue()` until the limit.
- All renders of a project: `store.index('projectId').getAll(projectId)`.
- Delete children: `index.openKeyCursor(IDBKeyRange.only(id))`, then `store.delete(cursor.primaryKey)`.

## Our schema
Contract v1 (docs/build/contract.md). Ids are UUID strings from `crypto.randomUUID()`, no autoIncrement.

| Store | keyPath | Indexes | Notes |
|---|---|---|---|
| projects | id | `updatedAt` | name, createdAt, updatedAt, sourceBlob, thumbBlob, width, height |
| renders | id | `projectId` | projectId, mode, settings, blob, ms, createdAt |
| settings | key | none | one record, key `'app'` |

Error names (contract v1.1): `TimeoutError` (open > 10 s), `BlockedError` (open/upgrade/delete blocked by another tab), `QuotaExceededError` (storage full); others keep the native DOMException name.
