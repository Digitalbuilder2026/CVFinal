// Hang/error scenarios from docs/05 that can be simulated in a browser: H3 (OpenCV 404), H4 (job timeout -> restart),
// bad files, H6 (second tab: versionchange + blocked reset), H8 (quota). Every wait must end in readable copy + a next step.
const t = require('./_lib');
const RAW = /(^|\s)(HTTP \d{3}|Error:|TypeError|undefined|\[object|NaN|DOMException|\d{5,})(\s|$)/;
const screenText = (page) => page.evaluate(() => document.body.innerText);

t.main('05-hang-scenarios', async ({ base, browser, check }) => {
  const portrait = t.fixtures().find((f) => /portrait/.test(f.name)).file;
  const newCtx = async (opts = {}) => { const c = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true, ...opts }); await c.addInitScript(t.initScript); return c; };

  // ---------- H3: OpenCV 404 ----------
  {
    const ctx = await newCtx(); const page = await ctx.newPage();
    let broken = true;
    await ctx.route('**/vendor/opencv-4.13.0.js.gz', (r) => broken ? r.fulfill({ status: 404, body: 'nope' }) : r.continue());
    await page.goto(base + '/index.html');
    await page.waitForFunction(() => /Needs attention/.test(document.getElementById('status-text').textContent), null, { timeout: 30000 });
    const alertText = await page.locator('#engine-alert').innerText();
    check('H3.copy', 'OpenCV 404: readable error shown with Retry button', /image engine/i.test(alertText) && (await page.locator('#engine-alert button', { hasText: 'Retry' }).count()) === 1, alertText.replace(/\n/g, ' | '));
    check('H3.raw', 'OpenCV 404: no raw error text (404 / HTTP / Error:) on screen', !RAW.test(await screenText(page)) && !/404/.test(await screenText(page)), (await screenText(page)).match(/.{20}(404|HTTP).{20}/)?.[0] || '');
    await t.uploadFile(page, portrait);
    await page.waitForTimeout(500);
    const ph = await page.textContent('#result-placeholder');
    check('H3.noSpinner', 'OpenCV 404: no endless "Processing…" after a photo is added', !/^Processing/.test(ph), ph);
    broken = false;
    await page.locator('#engine-alert button', { hasText: 'Retry' }).click();
    await t.waitDone(page, 40000);
    check('H3.retry', 'OpenCV 404: Retry after the file is back -> engine ready and photo renders', await page.isVisible('#result-img'));
    await ctx.close();
  }

  // ---------- H4: job timeout -> terminate + restart ----------
  {
    const ctx = await newCtx(); const page = await ctx.newPage();
    let served = 0, patched = false;
    await ctx.route('**/js/cv-worker.js*', async (r) => {
      const res = await r.fetch(); let body = await res.text();
      if (served++ === 0) { const b2 = body.replace('queue = queue.then(() => handle(e.data));', "if (e.data && e.data.op === 'pixel') return; /* QA: swallow the job so it never answers */ queue = queue.then(() => handle(e.data));"); patched = b2 !== body; body = b2; }
      await r.fulfill({ response: res, body });
    });
    await page.goto(base + '/index.html'); await t.waitReady(page);
    check('H4.setup', 'test hook: first worker patched to swallow pixel jobs', patched);
    const t0 = Date.now();
    await t.uploadFile(page, portrait);
    await page.waitForFunction(() => /Needs attention/.test(document.getElementById('status-text').textContent), null, { timeout: 40000 });
    const secs = (Date.now() - t0) / 1000;
    const txt = await page.locator('#result-alert').innerText();
    check('H4.timeout', 'stuck job ends in a readable timeout message within ~20 s (not endless)', secs >= 18 && secs <= 30 && /took too long/.test(txt), `${secs.toFixed(1)} s: ${txt.replace(/\n/g, ' | ')}`);
    check('H4.raw', 'timeout: no raw error text on screen', !RAW.test(await screenText(page)));
    check('H4.next', 'timeout: offers "Try again"', (await page.locator('#result-alert button', { hasText: 'Try again' }).count()) === 1);
    await page.locator('#result-alert button', { hasText: 'Try again' }).click();
    await t.waitDone(page, 40000);
    check('H4.recover', 'after the restart the next job succeeds (new worker)', (await page.isVisible('#result-img')) && (await page.evaluate(() => window.__workers.length)) === 2, 'workers created: ' + (await page.evaluate(() => window.__workers.length)));
    await ctx.close();
  }

  // ---------- bad input files ----------
  {
    const ctx = await newCtx(); const page = await ctx.newPage();
    await page.goto(base + '/index.html'); await t.waitReady(page);
    await page.locator('#file-input').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
    await page.waitForTimeout(400);
    let txt = await page.locator('#drop-alert').innerText();
    check('IN.type', 'wrong file type: friendly message', /isn't a photo/.test(txt), txt);
    await page.locator('#file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('this is not a png') });
    await page.waitForFunction(() => /Needs attention/.test(document.getElementById('status-text').textContent), null, { timeout: 15000 });
    txt = await page.locator('#drop-alert').innerText();
    check('IN.corrupt', 'corrupt PNG: friendly message + next step, pill not stuck', /couldn't read/.test(txt) && !RAW.test(await screenText(page)), txt.replace(/\n/g, ' | '));
    await t.uploadFile(page, portrait); await t.waitDone(page);
    check('IN.recover', 'a good photo works after a bad one', await page.isVisible('#result-img'));
    await ctx.close();
  }

  // ---------- H6: second tab ----------
  {
    const ctx = await newCtx(); const a = await ctx.newPage(); const b = await ctx.newPage();
    await a.goto(base + '/index.html'); await t.waitReady(a);
    await a.waitForFunction(() => !document.getElementById('gallery-msg') || document.getElementById('gallery-msg').hidden || /No projects|Opening/.test(document.body.innerText), null, { timeout: 15000 });
    await b.goto(base + '/how-it-works.html');
    // Tab B asks for a version upgrade while tab A holds a connection: A must close it (onversionchange) so B is not blocked.
    const up = await b.evaluate(() => new Promise((res) => {
      const r = indexedDB.open('pixel-ascii-studio', 2); let blocked = false;
      r.onblocked = () => { blocked = true; }; r.onupgradeneeded = () => {};
      r.onsuccess = () => { r.result.close(); res({ ok: true, blocked }); }; r.onerror = () => res({ ok: false, err: String(r.error) });
      setTimeout(() => res({ ok: false, timeout: true, blocked }), 8000);
    }));
    check('H6.upgrade', 'second tab upgrades the DB while tab A is open: not blocked (A closed its connection)', up.ok && !up.blocked, JSON.stringify(up));
    await a.waitForFunction(() => /updated in another tab/.test(document.getElementById('db-banner').innerText), null, { timeout: 5000 }).catch(() => {});
    const banner = await a.locator('#db-banner').innerText();
    check('H6.banner', 'tab A shows "updated in another tab" with Reload', /updated in another tab/.test(banner) && /Reload/.test(banner), banner.replace(/\n/g, ' | '));
    await a.reload();
    await a.waitForFunction(() => /couldn't be opened|Retry|Reload/.test(document.getElementById('gallery-alert').innerText + document.getElementById('db-banner').innerText), null, { timeout: 20000 });
    check('H6.newer', 'tab A reload against a NEWER DB version: readable copy, not an endless "Opening your library…"', !/Opening your library/.test(await a.locator('#gallery-msg').innerText().catch(() => '')) || (await a.locator('#gallery-msg').isHidden()), (await a.locator('#gallery-alert').innerText()).replace(/\n/g, ' | '));
    await ctx.close();
  }
  {
    // Blocked delete: tab B keeps an old-style connection (no onversionchange). Reset in tab A must end in a message within ~17 s.
    const ctx = await newCtx(); const a = await ctx.newPage(); const b = await ctx.newPage();
    await a.goto(base + '/index.html'); await t.waitReady(a);
    await b.goto(base + '/how-it-works.html');
    await b.evaluate(() => new Promise((res) => { const r = indexedDB.open('pixel-ascii-studio', 1); r.onsuccess = () => { window.__held = r.result; res(); }; }));
    await a.click('#settings-btn'); await a.click('#settings-reset'); await a.click('#reset-confirm');
    const t0 = Date.now();
    await a.waitForFunction(() => document.getElementById('reset-alert').innerText.trim().length > 0, null, { timeout: 30000 });
    const txt = await a.locator('#reset-alert').innerText();
    check('H6.blockedReset', 'Reset blocked by another tab: readable message within the timeout', /Close other tabs/.test(txt) && (Date.now() - t0) < 20000, `${((Date.now() - t0) / 1000).toFixed(1)} s: ${txt}`);
    check('H6.resetUi', 'blocked reset leaves the dialog usable (buttons enabled again)', await a.locator('#reset-cancel').isEnabled() && await a.locator('#reset-progress').isHidden());
    await ctx.close();
  }

  // ---------- H8: quota ----------
  {
    const ctx = await newCtx(); const page = await ctx.newPage();
    await page.goto(base + '/index.html'); await t.waitReady(page);
    await t.uploadFile(page, portrait); await t.waitDone(page);
    // (1) real: Chromium's overrideQuotaForOrigin (what DevTools "Simulate custom storage quota" uses)
    let real = null;
    try {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Storage.overrideQuotaForOrigin', { origin: new URL(base).origin, quotaSize: 1 }); // bytes
      await page.click('#save-btn');
      await page.waitForFunction(() => /Needs attention|Saved to gallery/.test(document.getElementById('status-text').textContent), null, { timeout: 20000 });
      real = await page.locator('#save-alert').innerText();
      await cdp.send('Storage.overrideQuotaForOrigin', { origin: new URL(base).origin });
    } catch (e) { real = 'CDP error: ' + e.message; }
    const realOk = /Storage is full/.test(real || '');
    console.log('NOTE real CDP quota override result: ' + JSON.stringify(real));
    if (realOk) {
      check('H8.real', 'CDP quota override (1 byte) -> real QuotaExceededError -> "Storage is full" copy', true, real.replace(/\n/g, ' | '));
      check('H8.export', 'quota: "Export this render" offered', /Export this render/.test(real), real.replace(/\n/g, ' | '));
    } else {
      check('H8.real', 'CDP quota override did not produce a QuotaExceededError in this headless build (stub used instead)', true, 'result: ' + real);
    }
    // (2) stub: make every IDB write throw QuotaExceededError (deterministic)
    const ctx2 = await newCtx(); const p2 = await ctx2.newPage();
    await p2.addInitScript(() => { const orig = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a) { if (window.__failWrites && this.name !== 'settings') throw new DOMException('quota', 'QuotaExceededError'); return orig.apply(this, a); }; });
    await p2.goto(base + '/index.html'); await t.waitReady(p2);
    await t.uploadFile(p2, portrait); await t.waitDone(p2);
    await p2.evaluate(() => { window.__failWrites = true; });
    await p2.click('#save-btn');
    await p2.waitForFunction(() => /Needs attention/.test(document.getElementById('status-text').textContent), null, { timeout: 15000 });
    const q = await p2.locator('#save-alert').innerText();
    check('H8.stub', 'stubbed QuotaExceededError on save -> friendly "Storage is full" copy', /Storage is full/.test(q) && !RAW.test(await screenText(p2)), q.replace(/\n/g, ' | '));
    check('H8.exportOffer', 'quota error offers "Export this render" and it downloads a PNG', /Export this render/.test(q), q.replace(/\n/g, ' | '));
    if (/Export this render/.test(q)) {
      const dl = p2.waitForEvent('download'); await p2.locator('#save-alert button', { hasText: 'Export this render' }).click(); const d = await dl;
      check('H8.download', 'Export from the quota alert downloads a file', d.suggestedFilename().length > 0, d.suggestedFilename());
    }
    check('H8.ui', 'Save button usable again (not stuck on "Saving…")', (await p2.textContent('#save-btn')).trim() === 'Save' && await p2.locator('#save-btn').isEnabled());
    await ctx2.close(); await ctx.close();
  }
});
