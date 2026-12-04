// A7 + H10 + headers: serve.js headers match netlify.toml (parsed independently with python3 tomllib), CSP, nosniff,
// vendor immutable, sw.js no-cache, .gz 200 and < 10 MB, every file < 10 MB, gz is a real gzip of OpenCV 4.13.0.
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const t = require('./_lib');
t.main('08-headers-and-assets', async ({ base, browser, check }) => {
  const toml = JSON.parse(execFileSync('python3', ['-c', 'import tomllib,json,sys;print(json.dumps(tomllib.load(open(sys.argv[1],"rb"))))', path.join(t.ROOT, 'netlify.toml')]).toString());
  check('A7.toml', 'netlify.toml parses (python3 tomllib); publish="public", empty build command', toml.build.publish === 'public' && toml.build.command === '', JSON.stringify(toml.build));
  const rule = (f) => (toml.headers.find((h) => h.for === f) || { values: {} }).values;
  const ctx = await browser.newContext({ serviceWorkers: 'block' }); const req = ctx.request;
  const get = async (p) => { const r = await req.get(base + p); return { status: r.status(), h: r.headers(), body: await r.body() }; };

  const gz = await get('/vendor/opencv-4.13.0.js.gz');
  check('A7.gz', 'opencv-4.13.0.js.gz: HTTP 200, < 10 MB, gzip magic, no Content-Encoding', gz.status === 200 && gz.body.length < 10 * 1048576 && gz.body[0] === 0x1f && gz.body[1] === 0x8b && !gz.h['content-encoding'], `${gz.status} ${gz.body.length} B, content-type ${gz.h['content-type']}`);
  check('A7.size', 'gz size equals the documented 3,543,358 B', gz.body.length === 3543358, gz.body.length);
  check('A7.immutable', 'vendor file: Cache-Control matches netlify.toml and is immutable', gz.h['cache-control'] === rule('/vendor/*')['Cache-Control'] && /immutable/.test(gz.h['cache-control']), gz.h['cache-control']);
  const sw = await get('/sw.js');
  check('H10.sw', 'sw.js: Cache-Control no-cache (as in netlify.toml)', sw.h['cache-control'] === rule('/sw.js')['Cache-Control'] && /no-cache/.test(sw.h['cache-control']), sw.h['cache-control']);
  let notImmutable = [];
  for (const p of ['/', '/index.html', '/how-it-works.html', '/resources.html', '/css/app.css', '/css/tokens.css', '/js/main.js', '/js/cv-worker.js', '/js/db.js', '/js/ui.js', '/js/worker-client.js', '/js/pipelines/pixel.js', '/js/pipelines/ascii.js', '/sw.js', '/favicon.svg']) {
    const r = await get(p); if (r.status !== 200) notImmutable.push(`${p} status ${r.status}`);
    if (/immutable/.test(r.h['cache-control'] || '')) notImmutable.push(`${p} immutable`);
    if (r.h['x-content-type-options'] !== 'nosniff') notImmutable.push(`${p} no nosniff`);
    if (r.h['content-security-policy'] !== rule('/*')['Content-Security-Policy']) notImmutable.push(`${p} CSP differs`);
    if (r.h['referrer-policy'] !== rule('/*')['Referrer-Policy']) notImmutable.push(`${p} referrer`);
  }
  check('A7.headers', 'every page/asset: 200, nosniff, Referrer-Policy and CSP identical to netlify.toml; only /vendor/* is immutable', notImmutable.length === 0, notImmutable.join('; '));
  const csp = rule('/*')['Content-Security-Policy'];
  check('DEC8.csp', "CSP has script-src 'self' blob: 'unsafe-eval', no 'unsafe-inline', no remote origins", /script-src 'self' blob: 'unsafe-eval'/.test(csp) && !/unsafe-inline/.test(csp) && !/https?:\/\//.test(csp), csp);
  const mime = {};
  for (const [p, want] of [['/js/main.js', /javascript/], ['/css/app.css', /text\/css/], ['/index.html', /text\/html/]]) mime[p] = (await get(p)).h['content-type'];
  check('A7.mime', 'content types: js, css, html', /javascript/.test(mime['/js/main.js']) && /css/.test(mime['/css/app.css']) && /html/.test(mime['/index.html']), JSON.stringify(mime));
  // inline script / style / handler audit
  const bad = [];
  for (const f of ['index.html', 'how-it-works.html', 'resources.html']) { const h = fs.readFileSync(path.join(t.ROOT, 'public', f), 'utf8');
    if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(h)) bad.push(f + ' inline <script>'); if (/<style/i.test(h)) bad.push(f + ' <style>'); if (/\son[a-z]+=/i.test(h)) bad.push(f + ' on* handler'); if (/\sstyle=/i.test(h)) bad.push(f + ' style=""'); }
  check('DEC8.inline', 'no inline script, <style>, style="" or on* handlers in the 3 pages', bad.length === 0, bad.join('; '));
  // file sizes
  const big = []; const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (fs.statSync(p).size >= 10 * 1000 * 1000) big.push(p); }); walk(path.join(t.ROOT, 'public'));
  check('A7.10MB', 'no file in public/ is >= 10 MB; no raw opencv.js', big.length === 0 && !fs.existsSync(path.join(t.ROOT, 'public/vendor/opencv.js')), big.join(','));
  // 404 for traversal
  const trav = await req.get(base + '/..%2f..%2fetc/passwd'); check('SEC.traversal', 'path traversal returns 404', trav.status() === 404, trav.status());
  await ctx.close();
});
