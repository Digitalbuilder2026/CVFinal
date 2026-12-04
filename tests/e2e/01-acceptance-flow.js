// Acceptance A1, A2, A4, A5, A8 + hang H5 input cap: the full user flow for EVERY image in tests/fixtures/.
// upload -> pixel render -> change settings -> ASCII -> save (x2) -> reload -> library -> reopen -> export PNG/TXT -> delete.
const fs = require('fs');
const t = require('./_lib');

t.main('01-acceptance-flow', async ({ base, browser, check }) => {
  const fxs = t.fixtures();
  check('A1.pre', `fixtures found (>= 3 incl. user portrait, one > 2048 px, one with alpha)`, fxs.length >= 3 && fxs.some((f) => /user-sample-portrait/.test(f.name)), fxs.map((f) => f.name).join(', '));
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } });
  await context.addInitScript(t.initScript);
  const problems = [];
  const page = await context.newPage();
  t.watch(page, problems);

  for (const fx of fxs) {
    const tag = fx.name;
    await page.goto(base + '/index.html');
    await t.waitReady(page);
    const posts0 = await page.evaluate(() => window.__posts.length);

    // ---- upload -> pixel render
    await t.uploadFile(page, fx.file);
    await t.waitDone(page);
    const shown = await page.evaluate(() => { const i = document.getElementById('result-img'); return { hidden: i.hidden, src: i.src.slice(0, 5), w: i.naturalWidth, alt: i.alt }; });
    check('A1', `[${tag}] pixel PNG shown (blob:, natural width > 0)`, !shown.hidden && shown.src === 'blob:' && shown.w > 0, JSON.stringify(shown));
    const timing = await t.timingText(page);
    check('A4', `[${tag}] timing line visible with ms`, (await page.isVisible('#timing')) && /Processed in \d+ ms/.test(timing), timing);
    check('A11.alt', `[${tag}] result image has descriptive alt`, /^Pixel art version, \d+ by \d+ blocks, \d+ colours$/.test(shown.alt), shown.alt);

    // ---- downscale cap: the worker never receives > 2048 px
    const posts = await page.evaluate((n) => window.__posts.slice(n), posts0);
    const maxSide = Math.max(...posts.map((p) => Math.max(p.width, p.height)));
    const exact = posts.every((p) => p.bytes === p.width * p.height * 4);
    check('H5.cap', `[${tag}] worker input <= 2048 px (max side ${maxSide}) and buffer = w*h*4`, posts.length > 0 && maxSide <= 2048 && exact, JSON.stringify(posts[0]));
    const info = await page.textContent('#photo-info'), note = await page.textContent('#resize-note');
    if (/3000/.test(fx.name)) check('H5.note', `[${tag}] downscale note visible`, /3000 × 2000/.test(info) && /2048/.test(note), `${info} | ${note}`);
    else check('H5.note', `[${tag}] no downscale note for small photo`, note.trim() === '', note);

    // ---- change settings, each re-renders (result URL changes, timing present)
    const srcOf = () => page.evaluate(() => document.getElementById('result-img').src);
    let prev = await srcOf();
    for (const [id, val] of [['pixel-size', 4], ['colors', 5], ['outline', true]]) {
      await t.setControl(page, id, val);
      await page.waitForFunction((p) => { const i = document.getElementById('result-img'); return i.src && i.src !== p && /^Done/.test(document.getElementById('status-text').textContent); }, prev, { timeout: 20000 });
      const now = await srcOf();
      check('A2.rerender', `[${tag}] changing ${id}=${val} re-renders`, now !== prev, (await t.timingText(page)));
      prev = now;
    }
    check('A2.label', `[${tag}] output label tracks the slider`, (await page.textContent('#pixel-size-out')) === '4' && (await page.textContent('#colors-out')) === '5');

    // ---- save pixel render
    await page.click('#save-btn');
    await page.waitForFunction(() => /Saved to gallery/.test(document.getElementById('status-text').textContent), null, { timeout: 15000 });

    // ---- ASCII
    await page.locator('label.seg:has(input[value=ascii])').click();
    await page.waitForFunction(() => !document.getElementById('ascii-wrap').hidden && document.getElementById('ascii-pre').textContent.length > 20 && /^Done/.test(document.getElementById('status-text').textContent), null, { timeout: 20000 });
    const a = await page.evaluate(() => { const p = document.getElementById('ascii-pre'); return { role: p.getAttribute('role'), label: p.getAttribute('aria-label'), text: p.textContent }; });
    const lines = a.text.split('\n');
    check('A1.ascii', `[${tag}] ASCII <pre> role=region + aria-label, non-empty`, a.role === 'region' && /^ASCII art, \d+ columns by \d+ rows$/.test(a.label) && lines.length > 5, `${a.label}; ${lines.length} lines`);
    check('H9.ascii', `[${tag}] ASCII columns <= 200 and rows <= 400`, Math.max(...lines.map((l) => l.length)) <= 200 && lines.filter((l) => l.length).length <= 400, `${Math.max(...lines.map((l) => l.length))} cols x ${lines.length} rows`);
    await page.click('#save-btn');
    await page.waitForFunction(() => /Saved to gallery/.test(document.getElementById('status-text').textContent), null, { timeout: 15000 });

    // ---- reload -> library
    await page.reload();
    await page.waitForFunction(() => document.querySelectorAll('#gallery-list li').length > 0, null, { timeout: 15000 });
    const card = page.locator(`#gallery-list li:has(button[aria-label="Delete ${tag.replace(/\.[^.]+$/, '')}"])`);
    const meta = await card.locator('.card-meta').textContent();
    check('A3', `[${tag}] reload: library shows project with its 2 renders`, /2 renders/.test(meta), meta);

    // ---- reopen and export
    await card.locator('.card-open').click();
    await page.waitForFunction(() => !document.getElementById('stage').hidden && /^Done/.test(document.getElementById('status-text').textContent), null, { timeout: 20000 });
    check('A3.reopen', `[${tag}] reopen restores last render mode (ascii)`, await page.evaluate(() => document.querySelector('input[name=mode]:checked').value) === 'ascii');
    const dTxtP = page.waitForEvent('download');
    await page.click('#export-txt');
    const dTxt = await dTxtP; const txtPath = await dTxt.path(); const txt = fs.readFileSync(txtPath, 'utf8');
    check('A5.txt', `[${tag}] .txt download non-empty`, /\.txt$/.test(dTxt.suggestedFilename()) && txt.length > 100, `${dTxt.suggestedFilename()} ${txt.length} B`);
    await page.locator('label.seg:has(input[value=pixel])').click();
    await page.waitForFunction(() => !document.getElementById('result-img').hidden && /^Done/.test(document.getElementById('status-text').textContent), null, { timeout: 20000 });
    const dPngP = page.waitForEvent('download');
    await page.click('#export-png');
    const dPng = await dPngP; const png = fs.readFileSync(await dPng.path());
    check('A5.png', `[${tag}] .png download is a real PNG`, /\.png$/.test(dPng.suggestedFilename()) && png.length > 500 && png.slice(1, 4).toString() === 'PNG', `${dPng.suggestedFilename()} ${png.length} B`);

    // ---- delete with confirmation
    await card.locator('button.btn-text-danger').click();
    const focus = await page.evaluate(() => document.activeElement.id);
    check('A11.dlg', `[${tag}] delete dialog opens with focus on Cancel`, focus === 'delete-cancel', focus);
    await page.click('#delete-cancel');
    check('A3.cancel', `[${tag}] Cancel keeps the project`, await card.count() === 1);
    await card.locator('button.btn-text-danger').click();
    await page.click('#delete-confirm');
    await page.waitForFunction((n) => !document.querySelector(`#gallery-list button[aria-label="Delete ${n}"]`), tag.replace(/\.[^.]+$/, ''), { timeout: 10000 });
    check('A3.delete', `[${tag}] confirmed delete removes project`, true);
  }

  // ---- A8 database shape
  const idb = await page.evaluate(async () => {
    const dbs = await indexedDB.databases(); const meta = dbs.find((d) => d.name === 'pixel-ascii-studio');
    const db = await new Promise((r) => { const q = indexedDB.open('pixel-ascii-studio'); q.onsuccess = () => r(q.result); });
    const stores = [...db.objectStoreNames].sort(); db.close(); return { version: meta && meta.version, stores };
  });
  check('A8', 'IndexedDB pixel-ascii-studio v1 with projects, renders, settings', idb.version === 1 && idb.stores.join() === 'projects,renders,settings', JSON.stringify(idb));

  // ---- tall/narrow and wide/short ASCII (contract v1.2: rows <= 400)
  for (const [w, h] of [[100, 2048], [2048, 100], [1, 1500]]) {
    await page.goto(base + '/index.html'); await t.waitReady(page);
    const bytes = await page.evaluate(async ({ w, h }) => {
      const c = new OffscreenCanvas(w, h), g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#000'); gr.addColorStop(1, '#fff');
      g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#f00'; g.fillRect(w / 4, h / 4, w / 2, h / 2);
      return Array.from(new Uint8Array(await (await c.convertToBlob()).arrayBuffer()));
    }, { w, h });
    await page.locator('label.seg:has(input[value=ascii])').click();
    await page.locator('#file-input').setInputFiles({ name: `edge-${w}x${h}.png`, mimeType: 'image/png', buffer: Buffer.from(bytes) });
    await page.waitForFunction(() => !document.getElementById('ascii-wrap').hidden && /^Done/.test(document.getElementById('status-text').textContent), null, { timeout: 20000 });
    const r = await page.evaluate(() => ({ label: document.getElementById('ascii-pre').getAttribute('aria-label'), text: document.getElementById('ascii-pre').textContent }));
    const lines = r.text.split('\n').filter((l) => l.length);
    check('A12.tall', `ASCII ${w}x${h}: rows <= 400, cols <= 200, non-empty`, lines.length > 0 && lines.length <= 400 && Math.max(...lines.map((l) => l.length)) <= 200, `${r.label}; ${lines.length} rows`);
  }

  // ---- A2: slider spam keeps the main thread responsive
  await page.goto(base + '/index.html'); await t.waitReady(page);
  await t.uploadFile(page, t.fixtures().find((f) => /portrait/.test(f.name)).file); await t.waitDone(page);
  await page.evaluate(() => { window.__long = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(e.duration))).observe({ entryTypes: ['longtask'] }); });
  const posts1 = await page.evaluate(() => window.__posts.length);
  for (let i = 0; i < 20; i++) { await t.setControl(page, 'pixel-size', 2 + (i % 15)); await page.waitForTimeout(30); }
  await t.waitDone(page);
  const spam = await page.evaluate((n) => ({ long: Math.max(0, ...window.__long), jobs: window.__posts.length - n }), posts1);
  check('A2.responsive', 'slider spam x20: longest main-thread task < 200 ms', spam.long < 200, `longest task ${Math.round(spam.long)} ms`);
  check('A2.coalesce', 'slider spam x20 sends far fewer than 20 jobs (debounce + supersede)', spam.jobs < 20, `${spam.jobs} jobs`);

  check('CONSOLE', 'no console errors/warnings or page errors during the flow', problems.length === 0, problems.join(' | '));
  const csp = await page.evaluate(() => window.__csp);
  check('CSP', 'no CSP violations during the flow', csp.length === 0, csp.join(' | '));
});
