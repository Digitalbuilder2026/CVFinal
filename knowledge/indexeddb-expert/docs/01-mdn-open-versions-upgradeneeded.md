# Opening a database, versions and upgradeneeded (MDN)

**Sources:**
- MDN, `IDBFactory.open()`: https://developer.mozilla.org/en-US/docs/Web/API/IDBFactory/open
- MDN, `upgradeneeded` event: https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/upgradeneeded_event
- MDN, *Using IndexedDB*: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB

## open()
- "returns an IDBOpenDBRequest object immediately, and performs the open operation asynchronously." On success, `result` is the `IDBDatabase`.
- "May trigger `upgradeneeded`, `blocked` or `versionchange` events."
- `open(name)` / `open(name, version)`. "If the version is not provided and the database exists, then a connection to the database will be opened without changing its version. If the version is not provided and the database does not exist, then it will be created with version `1`."

## upgradeneeded
- "fired when an attempt was made to open a database with a version number higher than its current version."
- *Using IndexedDB*: "When you create a new database or increase the version number of an existing database …, the `onupgradeneeded` event will be triggered … In the handler for the `upgradeneeded` event, you should create the object stores needed for this version of the database."
- Schema changes are only allowed there: "To change the 'schema' or structure of the database, which involves creating or deleting object stores or indexes, the transaction must be in `versionchange` mode. This transaction is opened by calling the IDBFactory.open method with a version specified."
- "You should also listen for `VersionError` errors to handle the situation where already opened apps may initiate code leading to a new attempt to open the database, but using an outdated version."

## Our pattern (`../examples/01-open-and-upgrade.js`)
- `DB_VERSION = 1`. Upgrades loop `for (v = oldVersion + 1; v <= newVersion; v++) MIGRATIONS[v](db, tx)`. Never edit an old step; add a new version.
- Opening has a 10 s timeout that ends in a readable message. A blocked upgrade otherwise waits forever.
- Verified: database `pixel-ascii-studio`, version 1, stores `projects, renders, settings`, index `updatedAt` on projects and `projectId` on renders (UUID string ids).
