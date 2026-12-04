// All 3 pages: no console errors/warnings, no CSP violations, header navigation both ways,
// and every Resources href traced to a repo file (verbatim) or to an existing repo file on GitHub.
const fs = require('fs');
const path = require('path');
const t = require('./_lib');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (/\.(md|toml|txt|js|html|sh|json|py)$/.test(e.name)) out.push(p);
  }
  return out;
}

t.main('02-pages-nav-links', async ({ base, browser, check }) => {
  const context = await browser.newContext();
  await context.addInitScript(t.initScript);
  const page = await context.newPage();
  const problems = [];
  t.watch(page, problems);

  for (const p of ['index.html', 'how-it-works.html', 'resources.html']) {
    await page.goto(`${base}/${p}`);
    if (p === 'index.html') await t.waitReady(page);
    await page.waitForTimeout(500);
    const title = await page.title();
    const h1 = await page.locator('h1').first().textContent();
    check('PAGES', `${p} loads with title and h1`, !!title && !!h1, `${title} / ${h1}`);
    check('CSP', `${p}: no CSP violation`, (await page.evaluate(() => window.__csp)).length === 0, (await page.evaluate(() => window.__csp)).join('|'));
  }
  // nothing but own origin
  const external = [];
  page.on('request', (r) => { if (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url())) external.push(r.url()); });
  await page.goto(`${base}/index.html`); await t.waitReady(page);
  check('STATIC', 'no third-party requests at runtime (index)', external.length === 0, external.join(','));
  check('CONSOLE', 'no console errors/warnings/page errors on any page', problems.length === 0, problems.join(' | '));

  // navigation round trip via header nav
  await page.goto(`${base}/index.html`);
  await page.locator('nav[aria-label="Main"] a', { hasText: 'How it works' }).click();
  await page.waitForURL(/how-it-works\.html/);
  check('NAV', 'Studio -> How it works via header', /how-it-works/.test(page.url()));
  check('NAV.current', 'How it works marks aria-current=page', (await page.locator('nav a[aria-current="page"]').first().textContent()).trim() === 'How it works');
  await page.locator('nav[aria-label="Main"] a', { hasText: 'Resources' }).first().click();
  await page.waitForURL(/resources\.html/);
  check('NAV', 'How it works -> Resources via header', /resources/.test(page.url()));
  await page.locator('nav[aria-label="Main"] a', { hasText: 'Studio' }).first().click();
  await page.waitForURL(/index\.html|\/$/);
  check('NAV', 'Resources -> Studio (back) via header', true, page.url());
  await t.waitReady(page);
  await page.goBack(); await page.waitForURL(/resources\.html/);
  check('NAV.back', 'browser Back works', /resources/.test(page.url()));
  // A10: edges section
  await page.goto(`${base}/how-it-works.html`);
  const hiw = (await page.locator('main').textContent()).toLowerCase();
  check('A10', 'How it works states where results get noisy / edges fail', /noisy|busy|low light|edges/.test(hiw) && /question|fail|noise|noisy/.test(hiw), hiw.match(/.{60}(noisy|low light).{60}/)?.[0] || '');

  // Resources links
  await page.goto(`${base}/resources.html`);
  const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href')));
  const abs = [...new Set(hrefs.filter((h) => /^https?:/.test(h)))];
  const files = [ ...walk(path.join(t.ROOT, 'docs')), ...walk(path.join(t.ROOT, 'knowledge')), path.join(t.ROOT, 'README.md'), path.join(t.ROOT, 'CLAUDE.md'), path.join(t.ROOT, 'netlify.toml') ].filter(fs.existsSync);
  const corpus = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const GH = 'https://github.com/Digitalbuilder2026/CVFinal/';
  const rows = [];
  for (const h of abs) {
    let how;
    if (corpus.includes(h)) how = 'verbatim in repo';
    else if (h.startsWith(GH)) {
      const m = h.slice(GH.length).match(/^(?:blob|tree)\/[^/]+\/(.+)$/);
      how = m && fs.existsSync(path.join(t.ROOT, m[1])) ? `GitHub link to repo file ${m[1]} (exists)` : null;
    }
    rows.push({ h, how });
  }
  const bad = rows.filter((r) => !r.how);
  console.log('Resources external links:'); rows.forEach((r) => console.log(`   ${r.how ? 'ok  ' : 'MISS'} ${r.h}  [${r.how || 'not found'}]`));
  check('RES.links', `all ${abs.length} external Resources hrefs are traceable to the repo`, bad.length === 0, bad.map((b) => b.h).join(' | ') || `${rows.filter((r) => /GitHub link/.test(r.how)).length} via GitHub-file exception`);
  // internal links resolve; external links are safe
  const internal = [...new Set(hrefs.filter((h) => !/^(https?:|#)/.test(h)))];
  for (const h of internal) { const r = await page.request.get(new URL(h, page.url()).href); check('RES.internal', `internal link ${h} -> 200`, r.status() === 200, r.status()); }
  const unsafe = await page.$$eval('a[href^="http"]', (as) => as.filter((a) => a.target === '_blank' && !/noopener/.test(a.rel)).map((a) => a.href));
  check('RES.rel', 'external links with target=_blank carry rel=noopener', unsafe.length === 0, unsafe.join(','));
});
