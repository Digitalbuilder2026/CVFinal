#!/usr/bin/env node
/**
 * Runs every runnable example in knowledge/<agent>/examples and prints PASS/FAIL.
 *
 * Needs:
 *   - Node 18+ and Playwright with Chromium (`npm i -D playwright && npx playwright install chromium`)
 *   - OPENCV_JS=/path/to/opencv.js (4.13.0) for the OpenCV.js examples
 *   - OPENCV_GZ=/path/to/opencv-4.13.0.js.gz (or public/vendor/opencv-4.13.0.js.gz once it exists)
 *   - python3 (TOML check) and the wabt npm package (optional; rebuilds sum.wasm from sum.wat)
 *
 * Usage:  node scripts/run_knowledge_examples.js [filter]
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFileSync, execFile } = require('child_process');
const execAsync = (cmd, args, opts = {}) => new Promise((resolve, reject) => execFile(cmd, args, { encoding: 'utf8', timeout: 120000, ...opts }, (err, stdout, stderr) => (err ? reject(new Error(stdout + stderr + err.message)) : resolve(stdout))));

const ROOT = path.resolve(__dirname, '..');
const K = path.join(ROOT, 'knowledge');
const filter = process.argv[2] || '';
const OPENCV_GZ = process.env.OPENCV_GZ || path.join(ROOT, 'public/vendor/opencv-4.13.0.js.gz');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png',
  '.gz': 'application/gzip', '.txt': 'text/plain', '.svg': 'image/svg+xml',
};

// Tiny static server for knowledge/. Extras:
//   /vendor/opencv-4.13.0.js.gz → OPENCV_GZ
//   /wrong-mime/<path>          → serves <path> as application/octet-stream (to show the Wasm MIME error)
//   /no-store/<path>            → serves <path> with Cache-Control: no-store
function startServer() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let type = null;
    const headers = {};
    if (p.startsWith('/wrong-mime/')) { p = p.slice('/wrong-mime'.length); type = 'application/octet-stream'; }
    let file = p === '/vendor/opencv-4.13.0.js.gz' ? OPENCV_GZ : path.join(K, p);
    if (!file.startsWith(K) && file !== OPENCV_GZ) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) { res.writeHead(404); return res.end('not found'); }
    headers['Content-Type'] = type || MIME[path.extname(file)] || 'application/octet-stream';
    if (file.endsWith('sw.js')) headers['Cache-Control'] = 'no-cache';
    res.writeHead(200, headers);
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server)));
}

const results = [];
async function test(name, fn) {
  if (filter && !name.includes(filter)) return;
  const t0 = Date.now();
  try { await fn(); results.push([name, 'PASS', Date.now() - t0]); console.log(`PASS ${name}`); }
  catch (e) { results.push([name, 'FAIL', Date.now() - t0, e.message]); console.log(`FAIL ${name}: ${e.message}`); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };
const node = (file, env = {}) => execFileSync('node', [file], { cwd: path.dirname(file), env: { ...process.env, ...env }, encoding: 'utf8', timeout: 120000 });

(async () => {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}`;
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const newPage = async () => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push(e.message));
    return { ctx, page };
  };

  // ---------- opencv-js-expert (Node) ----------
  for (const f of ['01-canny-contours.js', '02-perspective-warp.js', '03-adaptive-threshold-and-ascii.js']) {
    await test(`opencv-js-expert/${f}`, async () => {
      assert(process.env.OPENCV_JS, 'set OPENCV_JS');
      assert(node(path.join(K, 'opencv-js-expert/examples', f)).includes('PASS'), 'self-test failed');
    });
  }

  // ---------- wasm-expert ----------
  await test('wasm-expert/01-instantiate-streaming', async () => {
    const wat = path.join(K, 'wasm-expert/examples/01-instantiate-streaming/sum.wat');
    try { // rebuild sum.wasm from source if wabt is available
      const wabt = await require('wabt')();
      const bin = wabt.parseWat('sum.wat', fs.readFileSync(wat, 'utf8')).toBinary({}).buffer;
      assert(Buffer.compare(Buffer.from(bin), fs.readFileSync(wat.replace('.wat', '.wasm'))) === 0, 'sum.wasm is out of date with sum.wat');
    } catch (e) { if (!/Cannot find module/.test(e.message)) throw e; }
    const { ctx, page } = await newPage();
    await page.goto(`${base}/wasm-expert/examples/01-instantiate-streaming/`);
    await page.waitForFunction(() => window.__result);
    const ok = await page.evaluate(() => window.__result);
    assert(ok.result === 100 && ok.via === 'streaming', `served as application/wasm: ${JSON.stringify(ok)}`);
    const warnings = [];
    page.on('console', (m) => m.type() === 'warning' && warnings.push(m.text()));
    await page.goto(`${base}/wasm-expert/examples/01-instantiate-streaming/?wasm=/wrong-mime/wasm-expert/examples/01-instantiate-streaming/sum.wasm`);
    await page.waitForFunction(() => window.__result);
    const fb = await page.evaluate(() => window.__result);
    assert(fb.result === 100 && fb.via === 'arrayBuffer', `wrong MIME should fall back: ${JSON.stringify(fb)}`);
    assert(warnings.some((w) => /application\/wasm/.test(w)), 'should warn about the MIME type');
    assert(page.errors.length === 0, page.errors.join('; '));
    await ctx.close();
  });
  await test('wasm-expert/02-memory-grow.js', async () => {
    assert(node(path.join(K, 'wasm-expert/examples/02-memory-grow.js')).includes('PASS'), 'self-test failed');
  });
  await test('wasm-expert/03-opencv-worker', async () => {
    assert(fs.existsSync(OPENCV_GZ), `missing ${OPENCV_GZ}; set OPENCV_GZ`);
    const { ctx, page } = await newPage();
    await page.goto(`${base}/wasm-expert/examples/03-opencv-worker/?timeout=3000`);
    await page.waitForFunction(() => window.demo);
    await page.evaluate(() => window.demo.client.ready);
    assert((await page.textContent('#status')).includes('ready'), 'status should say ready');
    const r = await page.evaluate(async () => {
      const { client, makeImage } = window.demo;
      const first = await client.run('grayMean', makeImage(640, 480, 200));
      let last;
      for (let i = 0; i < 50; i++) last = await client.run('grayMean', makeImage(640, 480, 100));
      const img = makeImage(8, 8, 50);
      await client.run('grayMean', img);
      let bad; try { await client.run('badInput'); } catch (e) { bad = e.message; }
      let hang; try { await client.run('hang'); } catch (e) { hang = e.message; }
      await client.ready; // restarted worker
      const after = await client.run('grayMean', makeImage(4, 4, 255));
      return { first, last, transferredLength: img.data.length, bad, hang, after };
    });
    console.log('   ', JSON.stringify({ firstMs: r.first.ms.toFixed(1), heap: [r.first.heapBytes, r.last.heapBytes], bad: r.bad, hang: r.hang }));
    assert(Math.round(r.first.mean) === 200 && Math.round(r.last.mean) === 100, 'means');
    assert(r.first.heapBytes === r.last.heapBytes, 'heap must stay stable over 50 jobs');
    assert(r.transferredLength === 0, 'transferred buffer must be detached on the page');
    assert(typeof r.bad === 'string' && !/^\d+$/.test(r.bad), `numeric OpenCV error must be decoded, got ${r.bad}`);
    assert(/timed out/.test(r.hang), 'hung job must time out');
    assert(Math.round(r.after.mean) === 255, 'worker must work again after restart');
    await ctx.close();
  });

  // ---------- indexeddb-expert ----------
  await test('indexeddb-expert/examples', async () => {
    const { ctx, page } = await newPage();
    await page.goto(`${base}/indexeddb-expert/examples/test-page.html`);
    const r = await page.evaluate(() => window.runAll());
    console.log('   ', JSON.stringify(r));
    assert(r.schema.stores.join() === 'projects,renders,settings', 'stores');
    assert(r.schema.version === 1, 'version');
    assert(r.blob.isBlob && r.blob.size === 3 && r.blob.type === 'image/png', 'blob round trip');
    assert(r.blob.newestFirst.join() === 'Second,First', 'index newest first');
    assert(r.blob.afterDelete === 0, 'cascade delete');
    assert(r.txn.inactiveError === 'TransactionInactiveError', 'await inside tx');
    assert(r.blocked.withHandler === 'upgraded' && r.blocked.withoutHandler === 'blocked', 'blocked handling');
    assert(page.errors.length === 0, page.errors.join('; '));
    await page.reload(); // persistence across reload
    const count = await page.evaluate(() => window.countProjects());
    assert(count === 1, `data should survive reload (got ${count})`);
    await ctx.close();
  });

  // ---------- frontend-engineer ----------
  await test('frontend-engineer/01-upload-downscale-transfer', async () => {
    const { ctx, page } = await newPage();
    await page.goto(`${base}/frontend-engineer/examples/01-upload-downscale-transfer/`);
    const png = await page.evaluate(async () => { // make a 3000x1500 PNG to upload
      const c = new OffscreenCanvas(3000, 1500); const g = c.getContext('2d');
      g.fillStyle = '#204080'; g.fillRect(0, 0, 3000, 1500);
      const b = await c.convertToBlob({ type: 'image/png' });
      return Array.from(new Uint8Array(await b.arrayBuffer()));
    });
    await page.locator('#file').setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: Buffer.from(png) });
    await page.waitForFunction(() => window.__last);
    const r = await page.evaluate(() => window.__last);
    console.log('   ', JSON.stringify(r));
    assert(r.width === 2048 && r.height === 1024, 'long side capped at 2048');
    assert(r.detachedAfterSend === true, 'buffer transferred');
    assert(r.blobType === 'image/png' && r.blobSize > 0, 'PNG blob back from worker');
    assert(await page.$eval('#result', (img) => getComputedStyle(img).imageRendering) === 'pixelated', 'pixelated');
    assert((await page.textContent('#status')).includes('Done'), 'status updated');
    assert(page.errors.length === 0, page.errors.join('; '));
    await ctx.close();
  });
  await test('frontend-engineer/02-slider-debounce', async () => {
    const { ctx, page } = await newPage();
    await page.goto(`${base}/frontend-engineer/examples/02-slider-debounce/`);
    const slider = page.locator('#blocks');
    await slider.focus();
    for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowRight'); // fast changes
    await page.waitForFunction(() => window.__jobs.length >= 1 && !window.__busy);
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => ({ jobs: window.__jobs, out: document.querySelector('output').value }));
    console.log('   ', JSON.stringify(r));
    assert(r.jobs.length <= 2, `debounce should collapse 15 changes into ≤2 jobs, got ${r.jobs.length}`);
    assert(r.jobs.at(-1) === 23, 'the last job uses the final value');
    assert(r.out === '23', '<output> shows the value');
    assert(await page.getAttribute('#status', 'role') === 'status', 'live region');
    await ctx.close();
  });

  // ---------- netlify-deploy-engineer ----------
  await test('netlify-deploy-engineer/01-netlify.toml', async () => {
    const out = execFileSync('python3', ['-c', `
import tomllib,sys,json
c=tomllib.load(open(sys.argv[1],'rb'))
assert c['build']['publish']=='public' and c['build']['command']==''
h={x['for']:x['values'] for x in c['headers']}
assert 'immutable' in h['/vendor/*']['Cache-Control']
assert h['/sw.js']['Cache-Control']=='no-cache'
csp=h['/*']['Content-Security-Policy']
assert "'unsafe-eval'" in csp and 'blob:' in csp  # OpenCV.js 4.13 embind needs unsafe-eval (wasm-unsafe-eval alone fails)
print('ok', json.dumps(sorted(h)))`, path.join(K, 'netlify-deploy-engineer/examples/01-netlify.toml')], { encoding: 'utf8' });
    assert(out.startsWith('ok'), out);
  });
  await test('netlify-deploy-engineer/01-csp-allows-worker-and-wasm', async () => {
    // Serve example 03 of wasm-expert under the CSP from 01-netlify.toml and check OpenCV still loads.
    const toml = fs.readFileSync(path.join(K, 'netlify-deploy-engineer/examples/01-netlify.toml'), 'utf8');
    const csp = /Content-Security-Policy = "([^"]+)"/.exec(toml)[1];
    const { ctx, page } = await newPage();
    await page.route('**/*', async (route) => {
      const resp = await route.fetch();
      await route.fulfill({ response: resp, headers: { ...resp.headers(), 'content-security-policy': csp } });
    });
    const violations = [];
    page.on('console', (m) => /Content Security Policy|CSP/i.test(m.text()) && violations.push(m.text()));
    await page.goto(`${base}/wasm-expert/examples/03-opencv-worker/`);
    await page.waitForFunction(() => window.demo);
    await page.evaluate(() => window.demo.client.ready);
    const r = await page.evaluate(() => window.demo.client.run('grayMean', window.demo.makeImage(4, 4, 9)));
    assert(Math.round(r.mean) === 9, 'job ran under CSP');
    assert(violations.length === 0, violations.join('; '));
    await ctx.close();
  });
  await test('netlify-deploy-engineer/02-offline-service-worker', async () => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`${base}/netlify-deploy-engineer/examples/02-offline/`);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); // page now controlled by the service worker
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await ctx.setOffline(true);
    await page.reload();
    const text = await page.textContent('#msg');
    const cached = await page.evaluate(() => caches.keys());
    assert(text.includes('Hello from the cache'), `offline reload should work, got "${text}"`);
    assert(cached.length === 1 && cached[0] === 'example-v1', `one versioned cache: ${cached}`);
    await ctx.close();
  });
  await test('netlify-deploy-engineer/03-check-asset-sizes.sh', async () => {
    const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sizes-'));
    fs.writeFileSync(path.join(tmp, 'small.js'), 'x');
    const script = path.join(K, 'netlify-deploy-engineer/examples/03-check-asset-sizes.sh');
    execFileSync('bash', [script, tmp]); // passes
    fs.writeFileSync(path.join(tmp, 'big.js'), Buffer.alloc(10 * 1024 * 1024));
    let failed = false; try { execFileSync('bash', [script, tmp], { stdio: 'pipe' }); } catch { failed = true; }
    assert(failed, 'must fail on a 10 MB file');
    fs.rmSync(tmp, { recursive: true });
  });

  // ---------- ui-designer-apple-liquid-glass ----------
  await test('ui-designer/02-glass-panel contrast (light + dark)', async () => {
    for (const scheme of ['light', 'dark']) {
      const ctx = await browser.newContext({ colorScheme: scheme });
      const page = await ctx.newPage();
      await page.goto(`${base}/ui-designer-apple-liquid-glass/examples/02-glass-panel.html`);
      const r = await page.evaluate(() => window.checkContrast());
      console.log(`    ${scheme}:`, JSON.stringify(r));
      for (const c of r) assert(c.ratio >= c.min, `${scheme} ${c.name} contrast ${c.ratio} < ${c.min}`);
      await ctx.close();
    }
  });

  // ---------- qa-test-engineer ----------
  for (const f of ['01-smoke-no-console-errors.js', '02-indexeddb-persists-after-reload.js', '03-offline-after-first-visit.js']) {
    await test(`qa-test-engineer/${f}`, async () => {
      // async: the child talks to this process's HTTP server, so we must not block the event loop
      const out = await execAsync('node', [path.join(K, 'qa-test-engineer/examples', f), base], { cwd: require('os').tmpdir() });
      assert(out.includes('PASS'), out);
    });
  }

  // ---------- meta-agent ----------
  await test('meta-agent/examples validate', async () => {
    const out = execFileSync('python3', [path.join(K, 'meta-agent/examples/validate_examples.py')], { encoding: 'utf8' });
    assert(out.includes('PASS'), out);
  });

  await browser.close();
  server.close();
  const failed = results.filter((r) => r[1] === 'FAIL');
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  process.exit(failed.length ? 1 : 0);
})();
