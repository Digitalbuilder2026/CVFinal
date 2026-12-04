// Evidence screenshots at deviceScaleFactor 2 into tests/artifacts/ (each < 1 MB).
const fs = require('fs'); const path = require('path');
const t = require('./_lib');
t.main('09-screenshots', async ({ base, browser, check }) => {
  fs.mkdirSync(t.ART_DIR, { recursive: true });
  const portrait = t.fixtures().find((f) => /portrait/.test(f.name)).file;
  const shot = async (page, name, opts = {}) => {
    let file = path.join(t.ART_DIR, name + '.png');
    await page.screenshot({ path: file, ...opts });
    if (fs.statSync(file).size > 900000) { fs.unlinkSync(file); file = path.join(t.ART_DIR, name + '.jpg'); await page.screenshot({ path: file, type: 'jpeg', quality: 80, ...opts }); }
    const size = fs.statSync(file).size; check('ART', `${path.basename(file)} saved (${Math.round(size / 1024)} KB, < 1 MB)`, size < 1000000 && size > 5000, size);
  };
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 2, colorScheme: scheme });
    const page = await ctx.newPage(); await page.goto(base + '/index.html'); await t.waitReady(page);
    if (scheme === 'light') {
      await t.uploadFile(page, portrait); await t.waitDone(page); await page.waitForTimeout(300);
      await shot(page, 'pixel-result');
      await page.click('#save-btn'); await page.waitForFunction(() => /Saved/.test(document.getElementById('status-text').textContent));
      await page.locator('label.seg:has(input[value=ascii])').click();
      await page.waitForFunction(() => !document.getElementById('ascii-wrap').hidden && /^Done/.test(document.getElementById('status-text').textContent)); await page.waitForTimeout(300);
      await shot(page, 'ascii-result');
      await page.locator('#gallery').scrollIntoViewIfNeeded(); await page.evaluate(() => document.getElementById('gallery').scrollIntoView()); await page.waitForTimeout(300);
      await shot(page, 'library');
      for (const [p, n] of [['how-it-works.html', 'how-it-works'], ['resources.html', 'resources']]) { await page.goto(`${base}/${p}`); await page.waitForTimeout(300); await shot(page, n); }
    } else {
      await t.uploadFile(page, portrait); await t.waitDone(page); await page.waitForTimeout(300);
      await shot(page, 'dark-mode');
    }
    await ctx.close();
  }
});
