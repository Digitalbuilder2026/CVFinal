/**
 * Example 02 (QA): acceptance items A3 + A8: data survives a reload, and the database has the
 * expected name, version and stores (the same thing you'd check in DevTools → Application → IndexedDB).
 * Target: knowledge/indexeddb-expert/examples/test-page.html (swap in the real app).
 *
 * Playwright: page.reload / page.evaluate (https://playwright.dev/docs/api/class-page);
 * a browser context keeps IndexedDB across reloads, while a NEW context starts empty
 * (https://playwright.dev/docs/api/class-browsercontext).
 * IndexedDB: indexedDB.databases() lists name + version (MDN IDBFactory).
 *
 * Run: node 02-indexeddb-persists-after-reload.js <base-url>
 */
const { chromium } = require('playwright');
const base = process.argv[2];
const assert = (c, m) => { if (!c) throw new Error(m); };

(async () => {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    const url = `${base}/indexeddb-expert/examples/test-page.html`;
    await page.goto(url);
    await page.evaluate(() => window.runAll()); // creates DB, saves 2 projects, deletes 1
    const before = await page.evaluate(() => window.countProjects());

    await page.reload();
    const after = await page.evaluate(() => window.countProjects());
    assert(before === 1 && after === 1, `expected 1 project before and after reload, got ${before} → ${after}`);

    const info = await page.evaluate(async () => {
      const dbs = await indexedDB.databases();
      const meta = dbs.find((d) => d.name === 'pixel-ascii-studio');
      const db = await new Promise((r) => { const q = indexedDB.open('pixel-ascii-studio'); q.onsuccess = () => r(q.result); });
      const stores = [...db.objectStoreNames].sort(); db.close();
      return { version: meta && meta.version, stores };
    });
    assert(info.version === 1, `version should be 1, got ${info.version}`);
    assert(info.stores.join() === 'projects,renders,settings', `stores: ${info.stores}`);

    const fresh = await (await browser.newContext()).newPage(); // new profile = no data
    await fresh.goto(url);
    const freshDbs = await fresh.evaluate(() => indexedDB.databases());
    assert(!freshDbs.some((d) => d.name === 'pixel-ascii-studio'), 'a new context must start without data');
    console.log(`PASS 02-indexeddb-persists-after-reload (${JSON.stringify(info)})`);
  } catch (err) {
    console.error(`FAIL 02-indexeddb-persists-after-reload\n${err.message}`);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
