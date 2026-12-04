// Worker + client tests in headless Chromium (Rook). Run:
//   NODE_PATH=/opt/node22/lib/node_modules node tests/unit/worker/run.js
// Optional: OPENCV_GZ=/path/to/opencv-4.13.0.js.gz (default: public/vendor/).
const { chromium } = require('playwright');
const { start } = require('./server');
let failures = 0;
const check = (cond, label, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} ${label}${extra ? ' :: ' + extra : ''}`); if (!cond) failures++; };
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

async function openPage(browser, server, query = '') {
  const page = await browser.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (/Refused to|Content Security Policy/i.test(m.text())) problems.push('csp: ' + m.text()); });
  page.on('worker', (w) => w.on('console', (m) => { if (/Refused to|Content Security Policy/i.test(m.text())) problems.push('csp(worker): ' + m.text()); }));
  await page.goto(`http://127.0.0.1:${server.address().port}/__test/index.html${query}`);
  await page.waitForFunction(() => window.tReady === true, null, { timeout: 10000 });
  return { page, problems };
}

(async () => {
  const browser = await chromium.launch();
  const stub = await start({ stub: true });
  const real = await start({ stub: false });
  const broken = await start({ stub: true, opencvGz: '/nonexistent/opencv.js.gz' });
  const stalled = await start({ stub: true, stall: true });
  try {
    // ---------- stub pipelines ----------
    {
      const { page, problems } = await openPage(browser, stub, '?jobTimeout=3000');
      const r = await page.evaluate(async () => {
        const out = {};
        const t0 = performance.now();
        out.ready = await t.client.ready; out.readyWall = performance.now() - t0;
        // 1. pixel round trip, caller's buffer stays usable
        const img = t.makeImage(640, 480);
        const px = await t.client.run('pixel', img, { pixelSize: 8 });
        out.px = { kind: px.kind, isBlob: px.pngBlob instanceof Blob, type: px.pngBlob.type, size: px.pngBlob.size,
          w: px.width, h: px.height, palette: px.palette, ms: px.ms, totalMs: px.totalMs, callerLen: img.data.length };
        // 2. ascii
        const as = await t.client.run('ascii', img, { columns: 40 });
        out.as = { kind: as.kind, cols: as.columns, rows: as.rows, lines: as.text.split('\n').length - 1, ms: as.ms };
        // 3. errors are JobError and the worker survives
        out.fail = await t.settle(t.client.run('pixel', img, { fail: true }));
        out.cvFail = await t.settle(t.client.run('pixel', img, { cvFail: true }));
        out.tooBig = await t.settle(t.client.run('pixel', t.makeImage(3000, 10), {}));
        out.unknown = await t.settle(t.client.run('bogus', img, {}));
        out.afterErr = (await t.settle(t.client.run('pixel', img, {}))).ok;
        // 4. supersede: A active, B queued then replaced by C
        const A = t.settle(t.client.run('pixel', img, {}));
        const B = t.settle(t.client.run('pixel', img, {}));
        const C = t.settle(t.client.run('ascii', img, { columns: 50 }));
        out.sup = { A: await A, B: await B, C: await C };
        // 5. heap stable over 50 jobs (pixel + ascii alternating)
        const tiny = t.makeImage(1, 1);
        out.heap0 = (await t.client.run('__stats', tiny)).heapBytes;
        for (let i = 0; i < 50; i++) await t.client.run(i % 2 ? 'ascii' : 'pixel', img, { columns: 80 });
        out.heap50 = (await t.client.run('__stats', tiny)).heapBytes;
        // 6. forced hang -> TimeoutError -> restart; a job queued behind it runs on the new worker
        t.statusLog.length = 0;
        const hang = t.settle(t.client.run('pixel', img, { hang: true }));
        await new Promise((r) => setTimeout(r, 100));
        const next = t.settle(t.client.run('pixel', img, {}));
        const h0 = performance.now();
        out.hang = await hang; out.hangMs = performance.now() - h0 + 100;
        out.next = await next; out.nextOk = out.next.ok && out.next.v.kind === 'png';
        out.statesAfterHang = [...t.statusLog];
        out.afterRestart = (await t.settle(t.client.run('ascii', img, { columns: 40 }))).ok;
        // 6b. manual restart() (Retry button): a fresh worker loads and jobs run again
        t.client.restart();
        out.manualRestart = { ready: await t.settle(t.client.ready), job: (await t.settle(t.client.run('pixel', img, {}))).ok };
        // 7. leak detector sanity: skipping delete() must grow the heap
        const big = t.makeImage(2048, 2048);
        const hb = (await t.client.run('__stats', tiny)).heapBytes;
        for (let i = 0; i < 12; i++) await t.client.run('pixel', big, { leak: true });
        out.leakGrowth = (await t.client.run('__stats', tiny)).heapBytes - hb;
        return out;
      });
      console.log(`ready: worker-reported ${r.ready.ms} ms, page wall ${Math.round(r.readyWall)} ms`);
      check(typeof r.ready.ms === 'number', 'ready fires with ms');
      check(r.px.kind === 'png' && r.px.isBlob && r.px.type === 'image/png' && r.px.w === 640 && r.px.h === 480 && r.px.palette.length === 2,
        'pixel round trip returns PNG Blob + size + palette', JSON.stringify(r.px));
      check(r.px.callerLen === 640 * 480 * 4, "caller's ImageData still usable (copy was transferred)");
      check(r.as.kind === 'text' && r.as.cols === 40 && r.as.rows === 15 && r.as.lines === 15, 'ascii round trip', JSON.stringify(r.as));
      check(!r.fail.ok && r.fail.name === 'JobError' && /on purpose/.test(r.fail.message), 'JS throw -> JobError', r.fail.message);
      check(!r.cvFail.ok && r.cvFail.name === 'JobError' && /^OpenCV error: /.test(r.cvFail.message) && !/^\d+$/.test(r.cvFail.message),
        'numeric OpenCV throw decoded', r.cvFail.message.slice(0, 120));
      check(!r.tooBig.ok && r.tooBig.name === 'JobError', '>2048 px input rejected', r.tooBig.message);
      check(!r.unknown.ok && r.unknown.name === 'JobError', 'unknown op rejected', r.unknown.message);
      check(r.afterErr, 'worker alive after errors');
      check(r.sup.A.ok && !r.sup.B.ok && r.sup.B.name === 'AbortError' && r.sup.C.ok && r.sup.C.v.kind === 'text', 'supersede: queued job aborted, latest wins',
        `A=${r.sup.A.ok} B=${r.sup.B.name} C=${r.sup.C.ok}`);
      check(r.heap0 === r.heap50, 'heap stable over 50 stub jobs', `${r.heap0} -> ${r.heap50} bytes`);
      check(!r.hang.ok && r.hang.name === 'TimeoutError', 'forced hang -> TimeoutError', `${r.hang.message} after ${Math.round(r.hangMs)} ms`);
      check(r.nextOk, 'job queued behind the hang succeeds on the restarted worker');
      check(JSON.stringify(r.statesAfterHang) === JSON.stringify(['busy', 'restarting', 'ready', 'busy', 'ready']), 'status sequence', r.statesAfterHang.join(' > '));
      check(r.afterRestart, 'next job after restart succeeds');
      check(r.manualRestart.ready.ok && r.manualRestart.job, 'manual restart() reloads OpenCV and jobs run', `ready ${r.manualRestart.ready.v && r.manualRestart.ready.v.ms} ms`);
      check(r.leakGrowth > 0, 'leak detector sees un-deleted Mats', `+${r.leakGrowth} bytes after 12 leaky 2048x2048 jobs`);
      check(problems.length === 0, 'no page errors / CSP violations', problems.join(' | '));
      await page.close();
    }
    // ---------- load failures ----------
    {
      const { page, problems } = await openPage(browser, broken);
      const r = await page.evaluate(async () => ({
        ready: await t.settle(t.client.ready),
        job: await t.settle(t.client.run('pixel', t.makeImage(4, 4), {})),
        states: [...t.statusLog],
      }));
      check(!r.ready.ok && r.ready.name === 'LoadError' && /HTTP 404/.test(r.ready.message), 'missing OpenCV -> LoadError', r.ready.message);
      check(!r.job.ok && r.job.name === 'LoadError', 'run() after fatal -> LoadError');
      check(r.states.join(',') === 'loading,error', 'status loading > error', r.states.join(','));
      await page.close();
      const p2 = await openPage(browser, stub, '?loadTimeout=50');
      const r2 = await p2.page.evaluate(async () => {
        const pending = t.settle(t.client.run('pixel', t.makeImage(4, 4), {}));
        return { ready: await t.settle(t.client.ready), job: await pending };
      });
      check(!r2.ready.ok && r2.ready.name === 'LoadError' && /did not load within/.test(r2.ready.message), 'load timeout -> LoadError', r2.ready.message);
      check(!r2.job.ok && r2.job.name === 'LoadError', 'job waiting for a load that timed out -> LoadError');
      await p2.page.close();
      // stalled body: the worker's own deadline (1.5 s here) must post `fatal` before the client's 10 s timeout
      const p3 = await openPage(browser, stalled, '?loadTimeout=10000&workerQuery=' + encodeURIComponent('loadTimeoutMs=1500'));
      const r4 = await p3.page.evaluate(async () => { const t0 = performance.now(); const r = await t.settle(t.client.ready); r.wall = performance.now() - t0; return r; });
      check(!r4.ok && r4.name === 'LoadError' && /Timed out downloading or unpacking/.test(r4.message) && r4.wall < 5000,
        'stalled OpenCV body -> worker posts fatal itself', `${r4.message} after ${Math.round(r4.wall)} ms`);
      await p3.page.close();
      check(problems.length === 0, 'no page errors in load-failure runs', problems.join(' | '));
    }
    // ---------- real pipelines (Iris) ----------
    {
      const { page, problems } = await openPage(browser, real);
      const r = await page.evaluate(async () => {
        const out = { ready: await t.client.ready };
        const img = t.makeImage(640, 480);
        const tiny = t.makeImage(1, 1);
        const px = await t.client.run('pixel', img, { pixelSize: 8, colors: 16, outline: true });
        out.px = { kind: px.kind, type: px.pngBlob.type, w: px.width, h: px.height, palette: px.palette.length };
        const as = await t.client.run('ascii', img, { columns: 100 });
        out.as = { kind: as.kind, cols: as.columns, rows: as.rows };
        out.heap0 = (await t.client.run('__stats', tiny)).heapBytes;
        out.pxMs = []; out.pxTotal = []; out.asMs = []; out.asTotal = [];
        for (let i = 0; i < 50; i++) {
          const res = await t.client.run(i % 2 ? 'ascii' : 'pixel', img, { pixelSize: 2 + (i % 31), colors: 2 + (i % 31), outline: i % 4 === 0, columns: 40 + i * 3, invert: i % 3 === 0 });
          (i % 2 ? out.asMs : out.pxMs).push(res.ms); (i % 2 ? out.asTotal : out.pxTotal).push(res.totalMs);
        }
        out.heap50 = (await t.client.run('__stats', tiny)).heapBytes;
        return out;
      });
      console.log(`real: ready ${r.ready.ms} ms`);
      check(r.px.kind === 'png' && r.px.type === 'image/png' && r.px.w === 640 && r.px.h === 480 && r.px.palette > 0, 'real pixel job', JSON.stringify(r.px));
      check(r.as.kind === 'text' && r.as.cols === 100 && r.as.rows === 38, 'real ascii job', JSON.stringify(r.as));
      check(r.heap0 === r.heap50, 'heap stable over 50 real jobs', `${r.heap0} -> ${r.heap50} bytes`);
      console.log(`timings 640x480 (median of 25): pixel OpenCV ${median(r.pxMs).toFixed(1)} ms / total ${median(r.pxTotal).toFixed(1)} ms; ascii OpenCV ${median(r.asMs).toFixed(1)} ms / total ${median(r.asTotal).toFixed(1)} ms`);
      check(problems.length === 0, 'no page errors / CSP violations (real)', problems.join(' | '));
      await page.close();
    }
  } finally {
    await browser.close(); stub.close(); real.close(); broken.close(); stalled.close(); stalled.closeAllConnections();
  }
  console.log(failures ? `${failures} FAILED` : 'ALL PASS');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
