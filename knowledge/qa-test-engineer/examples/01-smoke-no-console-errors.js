/**
 * Example 01 (QA): smoke test: upload a photo, wait for a result, and fail on ANY console error,
 * uncaught page error or endless "Processing…".
 * Target: knowledge/frontend-engineer/examples/01-upload-downscale-transfer (swap in the real app URL).
 *
 * Playwright APIs used (library mode, no test runner needed):
 *  - chromium.launch / browser.newContext / context.newPage  https://playwright.dev/docs/library
 *  - page.on('console') / page.on('pageerror')               https://playwright.dev/docs/api/class-page
 *  - locator.setInputFiles with an in-memory buffer          https://playwright.dev/docs/api/class-locator
 *  - page.waitForFunction                                    https://playwright.dev/docs/evaluating
 *
 * Run: node 01-smoke-no-console-errors.js http://127.0.0.1:PORT   (a server rooted at knowledge/)
 */
const { chromium } = require('playwright');
const base = process.argv[2];
if (!base) { console.error('usage: node 01-smoke-no-console-errors.js <base-url>'); process.exit(2); }

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  const problems = [];
  page.on('console', (msg) => { if (msg.type() === 'error') problems.push(`console.error: ${msg.text()}`); });
  page.on('pageerror', (err) => problems.push(`uncaught: ${err.message}`));
  try {
    await page.goto(`${base}/frontend-engineer/examples/01-upload-downscale-transfer/`);
    // Fixture made in the browser so the test needs no binary files: 800x600 gradient PNG.
    const png = await page.evaluate(async () => {
      const c = new OffscreenCanvas(800, 600), g = c.getContext('2d');
      const grad = g.createLinearGradient(0, 0, 800, 0); grad.addColorStop(0, '#000'); grad.addColorStop(1, '#fff');
      g.fillStyle = grad; g.fillRect(0, 0, 800, 600);
      return Array.from(new Uint8Array(await (await c.convertToBlob()).arrayBuffer()));
    });
    const t0 = Date.now();
    await page.locator('#file').setInputFiles({ name: 'fixture.png', mimeType: 'image/png', buffer: Buffer.from(png) });
    // No-hang rule: the status must leave "Processing…" within the job timeout (20 s).
    await page.waitForFunction(() => !/Processing/.test(document.getElementById('status').textContent), null, { timeout: 20000 });
    const status = await page.textContent('#status');
    const elapsed = Date.now() - t0;
    if (!/^Done/.test(status)) problems.push(`unexpected status: "${status}"`);
    if (!(await page.isVisible('#result'))) problems.push('result image not visible');
    if (problems.length) throw new Error(problems.join('\n'));
    console.log(`PASS 01-smoke-no-console-errors (status "${status}", ${elapsed} ms)`);
  } catch (err) {
    await page.screenshot({ path: 'smoke-failure.png' }).catch(() => {}); // evidence for the bug report
    console.error(`FAIL 01-smoke-no-console-errors\n${err.message}`);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
