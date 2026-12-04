// A6 + H10: after one online visit with the service worker active, reload offline and convert the user's portrait.
const t = require('./_lib');
t.main('03-offline', async ({ base, browser, check }) => {
  const context = await browser.newContext();
  await context.addInitScript(t.initScript);
  const page = await context.newPage();
  const problems = []; t.watch(page, problems); const failed = []; page.on('requestfailed', (r) => failed.push(r.url() + ' ' + r.failure().errorText));
  await page.goto(base + '/index.html'); await t.waitReady(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });
  const caches = await page.evaluate(async () => { const ks = await caches.keys(); const c = await caches.open(ks[0]); return { keys: ks, n: (await c.keys()).length, engine: !!(await c.match('vendor/opencv-4.13.0.js.gz')) }; });
  check('H10.cache', 'exactly one versioned cache, precache includes the engine', caches.keys.length === 1 && /^pixel-studio-v\d+$/.test(caches.keys[0]) && caches.engine, JSON.stringify(caches));
  const swHdr = await (await page.request.get(base + '/sw.js')).headers();
  check('H10.sw', 'sw.js served with Cache-Control: no-cache', /no-cache/.test(swHdr['cache-control']), swHdr['cache-control']);

  await context.setOffline(true);
  const netDead = await page.evaluate(() => fetch('/__not-cached-' + Date.now()).then(() => false, () => true));
  check('A6.sanity', 'network really is off (uncached fetch fails)', netDead);
  await page.waitForTimeout(300); problems.length = 0; // the probe's own console error is expected
  await page.reload();
  await t.waitReady(page, 30000);
  const pill = await page.textContent('#status-text');
  check('A6.ready', 'offline reload: app reaches ready, engine loads from cache', /Ready|Offline/.test(pill), pill);
  await t.uploadFile(page, t.fixtures().find((f) => /portrait/.test(f.name)).file);
  await t.waitDone(page);
  check('A6.render', 'offline: portrait renders to pixel art with timing', (await page.isVisible('#result-img')) && /Processed in \d+ ms/.test(await t.timingText(page)), await t.timingText(page));
  await page.locator('label.seg:has(input[value=ascii])').click();
  await page.waitForFunction(() => !document.getElementById('ascii-wrap').hidden && /^Done/.test(document.getElementById('status-text').textContent), null, { timeout: 20000 });
  check('A6.ascii', 'offline: ASCII renders too', true);
  await page.click('#save-btn');
  await page.waitForFunction(() => /Saved to gallery/.test(document.getElementById('status-text').textContent), null, { timeout: 15000 });
  check('A6.save', 'offline: save to IndexedDB works', true);
  // other pages offline
  for (const p of ['how-it-works.html', 'resources.html']) { const r = await page.goto(base + '/' + p); check('A6.pages', `offline: ${p} served from cache`, r.ok() && (await page.locator('h1').count()) === 1, r.status()); }
  check('A6.console', 'no console errors/warnings offline', problems.length === 0, problems.join(' | ') + ' failedRequests=' + failed.join(','));
  await context.setOffline(false);
});
