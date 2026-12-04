// Run: NODE_PATH=/opt/node22/lib/node_modules:<scratch>/tools/node_modules node tests/unit/db/run.js
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../..');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((q, s) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});
let fails = 0;
const ok = (name, cond, extra) => { if (!cond) fails++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + JSON.stringify(extra)}`); };
(async () => {
  await new Promise((r) => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/tests/unit/db/index.html`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext(); // one profile = shared IndexedDB across pages and reload
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { fails++; console.log('PAGEERROR', e.message); });
  const go = async (p) => { await p.goto(url); await p.waitForFunction(() => window.tests); };
  const t = (p, n) => p.evaluate((n) => window.tests[n](), n);
  await go(page); await t(page, 'reset');

  let r = await t(page, 'createListGet');
  ok('create/list/get: newest first by updatedAt', JSON.stringify(r.order) === '["A2","B"]', r.order);
  ok('list omits sourceBlob, keeps thumbBlob', r.noSource && r.hasThumb, r);
  ok('update keeps createdAt, bumps updatedAt; UUID ids', r.createdKept && r.uuid, r);
  ok('getProject full record / missing -> null', r.got.name === 'A2' && r.got.w === 10 && r.got.src && r.missing === null, r);
  ok('saveProject with first render in one tx', r.firstRender === 1, r);

  r = await t(page, 'blobRoundTrip');
  ok('PNG blob round-trip (type, bytes)', r.pngIsBlob && r.pngType === 'image/png' && r.same, r);
  ok('text blob round-trip', r.textType === 'text/plain' && r.text === '@@##\n..', r);
  ok('renders newest first + settings JSON', r.modes.join() === 'ascii,pixel' && r.settings.colors === 16, r);
  ok('addRender rejects missing project / non-Blob', /no longer exists/.test(r.missing) && /Blob/.test(r.base64), r);

  const before = await t(page, 'count');
  await page.reload(); await page.waitForFunction(() => window.tests);
  ok('persists across reload', (await t(page, 'count')) === before && before === 3, before);
  r = await t(page, 'blobRoundTrip'); // reuse: reading old renders after reload
  ok('blobs readable after reload', r.same, r);

  r = await t(page, 'cascade');
  ok('deleteProject cascades in one tx, keeps others', r.before === 2 && r.after === 0 && r.gone && r.keeperRenders === 1, r);

  r = await t(page, 'settings');
  ok('settings round-trip (replace)', JSON.stringify(r.empty) === '{}' && JSON.stringify(r.after) === '{"mode":"pixel","pixelSize":12}', r);

  r = await t(page, 'exportAll');
  ok('exportAll manifest + blob count', r.json && r.blobCount === r.files && r.allBlobs && r.projects > 0 && r.renders > 0 && r.blobCount > 0, r);

  r = await t(page, 'estimate'); ok('storageEstimate shape', r.usage === 'number' && r.quota === 'number', r);

  r = await t(page, 'openTimeout');
  ok('openDB timeout path (blocked, readable message, ~timeout)', /Close other tabs/.test(r.msg) && r.blocked && r.ename === 'BlockedError' && r.ms >= 350 && r.ms < 3000, r);

  ok('openDB timeout without blocker is TimeoutError', r.plain === 'TimeoutError', r);

  r = await t(page, 'versionChange');
  ok('second-tab upgrade does not hang; old connection closed', r.upgradedQuickly && r.closedErr === 'InvalidStateError', r);

  r = await t(page, 'cachedReopenAfterClose');
  ok('cached connection closed by versionchange, then reopened after reset', r.msg !== null && JSON.stringify(r.again) === '{}', r);

  r = await t(page, 'reset2');
  ok('resetAll wipes data and DB can be reopened', r.projects === 0 && JSON.stringify(r.settings) === '{}', r);

  r = await t(page, 'quotaMessage');
  ok('write errors surface as readable Errors', r.name && r.hasMsg, r);

  await browser.close(); server.close();
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails ? 1 : 0);
})();
