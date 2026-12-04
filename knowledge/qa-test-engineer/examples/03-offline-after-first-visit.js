/**
 * Example 03 (QA): acceptance item A6: after one online visit, the app reloads offline.
 * Target: knowledge/netlify-deploy-engineer/examples/02-offline (swap in the real app).
 *
 * Playwright: browserContext.setOffline(true) "emulates network being offline for the browser context"
 * (https://playwright.dev/docs/api/class-browsercontext). Service workers register per context.
 *
 * Run: node 03-offline-after-first-visit.js <base-url>
 */
const { chromium } = require('playwright');
const base = process.argv[2];
const assert = (c, m) => { if (!c) throw new Error(m); };

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    const url = `${base}/netlify-deploy-engineer/examples/02-offline/`;
    await page.goto(url);                                         // 1. first visit online
    await page.evaluate(() => navigator.serviceWorker.ready);     // 2. wait until installed + activated
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller); // 3. page is controlled

    await context.setOffline(true);                               // 4. go offline
    const failedOnline = await page.evaluate(() => fetch('/not-cached-' + Date.now()).then(() => false, () => true));
    assert(failedOnline, 'network requests should fail while offline (sanity check)');
    await page.reload();                                          // 5. reload from cache
    const text = await page.textContent('#msg');
    assert(/Hello from the cache/.test(text), `offline reload failed: "${text}"`);
    console.log('PASS 03-offline-after-first-visit');
  } catch (err) {
    console.error(`FAIL 03-offline-after-first-visit\n${err.message}`);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
