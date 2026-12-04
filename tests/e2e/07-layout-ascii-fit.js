// Layout: ASCII <pre> fit (Theo saw 385 vs 382 px) at 1280 / 768 / 375 px, and no page-level horizontal overflow on any page.
const t = require('./_lib');
t.main('07-layout-ascii-fit', async ({ base, browser, check }) => {
  const portrait = t.fixtures().find((f) => /portrait/.test(f.name)).file;
  /** Is the last character of the first line inside the visible frame? (catches clipping by an ancestor that scrollWidth cannot see) */
  const clip = (page) => page.evaluate(() => { const pre = document.getElementById('ascii-pre'); const fr = document.getElementById('result-frame').getBoundingClientRect(); const pr = pre.getBoundingClientRect();
    const tn = pre.firstChild; const nl = tn.textContent.indexOf('\n'); const r = document.createRange(); r.setStart(tn, nl - 1); r.setEnd(tn, nl); const last = r.getBoundingClientRect();
    return { frameRight: Math.round(fr.right), preRight: Math.round(pr.right), lastCharRight: Math.round(last.right), scrollLeft: pre.scrollLeft, scrollable: pre.scrollWidth > pre.clientWidth + 1, frameLeft: Math.round(fr.left), preLeft: Math.round(pr.left) }; });
  const measure = (page) => page.evaluate(() => { const p = document.getElementById('ascii-pre'); const cs = getComputedStyle(p); const de = document.documentElement;
    return { sw: p.scrollWidth, cw: p.clientWidth, font: cs.fontSize, overflowX: cs.overflowX, docSw: de.scrollWidth, vw: innerWidth, hdrSw: document.body.scrollWidth, cols: p.style.getPropertyValue('--ascii-cols'), lines: p.textContent.split('\n').length, h: Math.round(p.getBoundingClientRect().height), ch: p.clientHeight, sh: p.scrollHeight }; });
  for (const scheme of ['light', 'dark']) for (const [w, h] of [[1280, 900], [1100, 760], [768, 1000], [375, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(base + '/index.html'); await t.waitReady(page);
    await t.uploadFile(page, portrait); await t.waitDone(page);
    await page.locator('label.seg:has(input[value=ascii])').click();
    await page.waitForFunction(() => !document.getElementById('ascii-wrap').hidden && document.getElementById('ascii-pre').textContent.length > 20 && /^Done/.test(document.getElementById('status-text').textContent));
    await page.waitForTimeout(200);
    const m = await measure(page);
    const info = `${scheme} ${w}px: pre scrollWidth ${m.sw} vs clientWidth ${m.cw}, font ${m.font}, ${m.lines} lines, pre h ${m.h} (client ${m.ch}/scroll ${m.sh}), page scrollWidth ${m.docSw} vs viewport ${m.vw}`;
    if (w === 1100) console.log('FINDING ' + info + '  -> at 1100 px the result frame is only ' + m.cw + ' px wide, so the 100-column ASCII sits at the 5 px minimum font and scrolls inside the <pre> (not a failure of the "scroll by design" rule; see report)');
    else if (w >= 768) check('LAYOUT.ascii.fit', `ASCII fit (100 cols), ${w}px ${scheme}: scrollWidth <= clientWidth`, m.sw <= m.cw + 1, info + ' (1 px sub-pixel rounding tolerated)');
    else console.log('INFO  ' + info + ' (scrolling inside the pre is by design at 375 px)');
    const c = await clip(page);
    check('LAYOUT.ascii.clip', `ASCII ${w}px ${scheme}: last column of row 1 is inside the result frame (or the <pre> scrolls)`, c.lastCharRight <= c.frameRight + 1 || c.scrollable, JSON.stringify(c));
    check('LAYOUT.ascii.box', `ASCII ${w}px ${scheme}: <pre> box does not extend beyond the result frame`, c.preRight <= c.frameRight + 1 && c.preLeft >= c.frameLeft - 1, JSON.stringify(c));
    check('LAYOUT.ascii.noPageOverflow', `ASCII ${w}px ${scheme}: page does not scroll horizontally`, m.docSw <= m.vw, info);
    check('LAYOUT.ascii.vclip', `ASCII ${w}px ${scheme}: all rows visible or scrollable (not clipped without a scrollbar)`, m.sh <= m.ch + 1 || /auto|scroll/.test(await page.evaluate(() => getComputedStyle(document.getElementById('ascii-pre')).overflowY)), info);
    if (w === 1280 && scheme === 'light') for (const cols of [40, 200]) {
      await t.setControl(page, 'columns', cols); await page.waitForFunction((c) => document.getElementById('ascii-pre').style.getPropertyValue('--ascii-cols') === String(c), cols); await page.waitForTimeout(300);
      const mm = await measure(page); console.log(`INFO  1280px ${cols} cols: pre scrollWidth ${mm.sw} vs clientWidth ${mm.cw}, font ${mm.font}`);
      if (cols === 40) check('LAYOUT.ascii.fit40', 'ASCII 40 cols at 1280px fits (1 px rounding tolerated)', mm.sw <= mm.cw + 1, `scrollWidth ${mm.sw} vs ${mm.cw}, font ${mm.font}`);
      else check('LAYOUT.ascii.fit200', 'ASCII 200 cols at 1280px: scrolls inside the <pre> at the 5 px minimum font (design), page itself does not overflow', mm.docSw <= mm.vw && /auto|scroll/.test(mm.overflowX), `scrollWidth ${mm.sw} vs ${mm.cw}, font ${mm.font}, overflow-x ${mm.overflowX}`);
    const small = parseFloat(m.font) < 8; if (small) console.log(`NOTE  legibility: ASCII font is ${m.font} at ${w}px (${scheme}); below ~8 px is hard to read without zoom`);
    }
    await ctx.close();
  }
  // every page, every width: no horizontal page overflow
  for (const w of [320, 375, 768, 1280]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 } }); const page = await ctx.newPage();
    for (const p of ['index.html', 'how-it-works.html', 'resources.html']) {
      await page.goto(`${base}/${p}`); await page.waitForTimeout(300);
      const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: innerWidth }));
      check('LAYOUT.overflow', `${p} at ${w}px: no horizontal page overflow`, o.sw <= o.vw, `${o.sw} vs ${o.vw}`);
    }
    await ctx.close();
  }
});
