# blocked and versionchange: the "two tabs" problem (MDN)

**Sources:**
- MDN, `blocked` event: https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/blocked_event
- MDN, `versionchange` event: https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/versionchange_event
- MDN, *Using IndexedDB* (version changes while a web app is open in another tab): https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB

## Facts
- `blocked` "is executed when an open connection to a database is blocking a `versionchange` transaction on the same database."
- `versionchange` "is fired when a database structure change (`upgradeneeded` event send on an IDBOpenDBRequest or IDBFactory.deleteDatabase) was requested elsewhere (most probably in another window/tab on the same computer)."
- MDN's recommended code, with the comments verbatim:
  ```js
  // Make sure to add a handler to be notified if another page requests a version
  // change. We must close the database. This allows the other page to upgrade the database.
  // If you don't do this then the upgrade won't happen until the user closes the tab.
  db.onversionchange = (event) => {
    db.close();
    console.log("A new version of this page is ready. Please reload or close this tab!");
  };
  ```
  and on the opening side: `openReq.onblocked = () => console.log("Please close all other tabs with this site open!");`

## Verified (`../examples/03-blocked-upgrade-and-versionchange.js`)
| Old connection | open(name, 2) result |
|---|---|
| has `onversionchange → close()` | `upgraded` |
| no handler | `blocked`, and the open waits until the old connection closes |

Rule: attach `onversionchange` **immediately in `onsuccess`**, on every connection. Show "Pixel Art & ASCII Art Studio is open in another tab. Close it to continue." on `blocked`.
