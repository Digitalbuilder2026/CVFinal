// A9 / H5: Wasm heap stays flat over many jobs with varied settings, driven through the real UI, on a small and on a > 2048 px photo.
const t = require('./_lib');
t.main('04-memory', async ({ base, browser, check }) => {
  const context = await browser.newContext();
  await context.addInitScript(t.initScript);
  const page = await context.newPage();
  const problems = []; t.watch(page, problems);
  const fx = t.fixtures();
  for (const [label, file, n] of [['portrait', fx.find((f) => /portrait/.test(f.name)).file, 60], ['3000x2000 photo (capped to 2048)', fx.find((f) => /3000/.test(f.name)).file, 40]]) {
    await page.goto(base + '/index.html'); await t.waitReady(page);
    await t.uploadFile(page, file); await t.waitDone(page);
    let s = await t.stats(page); const first = s;
    const heaps = [s.heapBytes];
    const pix = [[2, 2, false], [32, 32, true], [7, 9, false], [16, 5, true], [3, 24, false], [11, 13, true]];
    for (let i = 0; i < n; i++) {
      const before = (await t.stats(page)).jobs;
      if (i % 2 === 0) { // pixel
        if (i === 0 || await page.evaluate(() => document.querySelector('input[name=mode]:checked').value) !== 'pixel') await page.locator('label.seg:has(input[value=pixel])').click();
        const [ps, c, o] = pix[(i / 2 | 0) % pix.length];
        await t.setControl(page, 'pixel-size', ps + ((i / 2 | 0) % 3)); await t.setControl(page, 'colors', c); await t.setControl(page, 'outline', o);
      } else {
        if (await page.evaluate(() => document.querySelector('input[name=mode]:checked').value) !== 'ascii') await page.locator('label.seg:has(input[value=ascii])').click();
        await t.setControl(page, 'columns', 40 + ((i * 37) % 161)); await t.setControl(page, 'invert', i % 4 === 1);
      }
      // wait until the worker finished at least one more job
      let cur;
      for (let k = 0; k < 400; k++) { cur = await t.stats(page); if (cur.jobs > before) break; await page.waitForTimeout(50); }
      if (!(cur.jobs > before)) throw new Error(`no job completed after change ${i}`);
      heaps.push(cur.heapBytes); s = cur;
    }
    const steady = heaps.slice(3);
    check('A9', `[${label}] heap flat after ${s.jobs - first.jobs} further jobs (varied settings, both modes)`, new Set(steady).size === 1 && s.jobs - first.jobs >= 30, `heap ${first.heapBytes} -> ${s.heapBytes}; distinct values after warmup: ${[...new Set(steady)].join(',')}; jobs total ${s.jobs}`);
    check('A9.ceiling', `[${label}] heap far below the 1024 MB ceiling`, s.heapBytes <= 512 * 1048576, `${(s.heapBytes / 1048576) | 0} MB`);
    const wk = await page.evaluate(() => window.__workers.length);
    check('A9.noRestart', `[${label}] worker never restarted during the run`, wk === 1, `workers created: ${wk}`);
  }
  check('CONSOLE', 'no console errors/warnings', problems.length === 0, problems.join(' | '));
});
