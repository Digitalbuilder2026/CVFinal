# Transactions: modes, auto-commit and the "no await inside" rule (MDN)

**Sources:**
- MDN, `IDBTransaction`: https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction
- MDN, *Using IndexedDB* (Adding, retrieving and removing data): https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB

## Facts
- "All reading and writing of data is done within transactions."
- Modes: "`readonly`, `readwrite`, and `versionchange`." "By default, where no mode is specified, transactions open in `readonly` mode."
- "Only specify a `readwrite` transaction mode when necessary. You can concurrently run multiple `readonly` transactions with overlapping scopes, but you can have only one `readwrite` transaction for an object store."
- **Lifetime:** "A transaction alternates between *active* and *inactive* states between event loop tasks. It's active in the task when it was created, and in each task of the requests' success or error event handlers. It's inactive in all other tasks, in which case placing requests will fail. If no new requests are placed when the transaction is active, and there are no other outstanding requests, the transaction will automatically commit."
- `commit()` "doesn't normally *have* to be called."
- Durability note: in Firefox 40+, `complete` can fire "after the OS has been told to write the data but potentially before that data has actually been flushed to disk."

## Consequences (verified on the test page)
- Awaiting a timer between two requests in one transaction threw **`TransactionInactiveError`** in Chromium (`../examples/test-page.html`). If the transaction had already committed, the error is `InvalidStateError`. Either way the write is lost.
- So **prepare everything first** (Blobs, timestamps, settings), then make all requests synchronously or from request `onsuccess` handlers.
- Resolve your Promise on `tx.oncomplete`, not on the request's success. Reject on `onerror` and `onabort`.
- Multi-store atomic writes: `db.transaction(['projects', 'renders'], 'readwrite')` (see `../examples/02-save-blob-in-one-transaction.js`).
