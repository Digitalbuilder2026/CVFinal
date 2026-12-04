/**
 * Example 03: why every connection needs `onversionchange → close()`.
 *
 * MDN: `blocked` fires "when an open connection to a database is blocking a versionchange transaction on
 * the same database"; `versionchange` fires on the OLD connection when "a database structure change ...
 * was requested elsewhere (most probably in another window/tab)".
 * This demo opens two connections in one page to simulate two tabs.
 *  - Old connection WITH the handler → it closes itself → the upgrade proceeds.
 *  - Old connection WITHOUT the handler → `blocked` fires and the upgrade waits forever (until it closes).
 * References:
 *  - https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/blocked_event
 *  - https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/versionchange_event
 */
const open = (name, version) => new Promise((resolve, reject) => {
  const req = indexedDB.open(name, version);
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

const deleteDb = (name) => new Promise((r) => { const q = indexedDB.deleteDatabase(name); q.onsuccess = q.onerror = q.onblocked = () => r(); });

/** @returns {Promise<'upgraded'|'blocked'>} */
export async function tryUpgrade({ oldTabClosesItself }) {
  const name = `blocked-demo-${oldTabClosesItself}`;
  await deleteDb(name);
  const oldTab = await open(name, 1);
  if (oldTabClosesItself) oldTab.onversionchange = () => oldTab.close();
  const outcome = await new Promise((resolve) => {
    const req = indexedDB.open(name, 2); // the "new tab" after a redeploy
    req.onblocked = () => resolve('blocked'); // show "Close other tabs of this app" here
    req.onsuccess = () => { req.result.close(); resolve('upgraded'); };
  });
  oldTab.close(); // clean up (this also lets a blocked open finish)
  return outcome;
}
