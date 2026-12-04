// Accessibility basics (axe-core is NOT installed and cannot be installed here, so these are hand-written checks):
// keyboard order + visible focus, dialog default focus, live regions, names/labels/alt/duplicate ids/headings/lang,
// touch targets, reduced motion, and rendered-pixel WCAG contrast in light AND dark for every text element.
const t = require('./_lib');

/** In-page contrast measurer. Text is hidden, the page is screenshotted (by Node) and pixels behind each text box are sampled. */
const COLLECT = () => {
  const out = []; const modal = document.querySelector('dialog[open]'); const w = document.createTreeWalker(modal || document.body, NodeFilter.SHOW_TEXT); // behind a modal only the dialog is readable
  const seen = new Set();
  while (w.nextNode()) {
    const n = w.currentNode; if (!n.textContent.trim()) continue;
    const el = n.parentElement; if (seen.has(el) || ['SCRIPT', 'STYLE', 'OPTION'].includes(el.tagName)) continue;
    const cs = getComputedStyle(el); let op = 1, hide = false;
    for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e); op *= parseFloat(c.opacity); if (c.display === 'none' || c.visibility === 'hidden') hide = true; if (e.hidden) hide = true; if (e.tagName === 'DIALOG' && !e.open) hide = true; }
    const range = document.createRange(); range.selectNodeContents(n); const r = range.getBoundingClientRect();
    if (hide || r.width < 2 || r.height < 2 || op === 0 || r.bottom <= 0 || r.right <= 0) continue; // off-screen skip link is checked separately
    if (cs.clip !== 'auto' && /rect\(0/.test(cs.clip)) continue;
    seen.add(el);
    const disabled = !!el.closest('[disabled]') || !!el.closest('button:disabled');
    const m = cs.color.match(/[\d.]+/g).map(Number);
    out.push({ txt: n.textContent.trim().slice(0, 30), tag: el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.className ? '.' + String(el.className).split(' ')[0] : ''),
      rgb: m.slice(0, 3), a: (m[3] === undefined ? 1 : m[3]) * op, size: parseFloat(cs.fontSize), bold: parseInt(cs.fontWeight) >= 700, disabled,
      x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height });
  }
  return out;
};
const HIDE = () => { window.__restore = []; for (const e of document.querySelectorAll('body *')) { window.__restore.push([e, e.style.getPropertyValue('color'), e.style.getPropertyPriority('color')]); e.style.setProperty('color', 'transparent', 'important'); e.style.setProperty('text-shadow', 'none', 'important'); } };
const RESTORE = () => { for (const [e, v, pr] of window.__restore) { if (v) e.style.setProperty('color', v, pr); else e.style.removeProperty('color'); e.style.removeProperty('text-shadow'); } };
const MEASURE = async ({ b64, items }) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = (r, gg, b) => 0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(b);
  return items.map((it) => {
    const x = Math.max(0, Math.floor(it.x) + 1), y = Math.max(0, Math.floor(it.y) + 1), w = Math.max(1, Math.min(img.width - x, Math.floor(it.w) - 2)), h = Math.max(1, Math.min(img.height - y, Math.floor(it.h) - 2));
    const d = g.getImageData(x, y, w, h).data; let worst = 99, wp = null;
    const step = Math.max(1, Math.floor(d.length / 4 / 4000));
    for (let i = 0; i < d.length; i += 4 * step) {
      const a = it.a; const r = it.rgb[0] * a + d[i] * (1 - a), gg = it.rgb[1] * a + d[i + 1] * (1 - a), b = it.rgb[2] * a + d[i + 2] * (1 - a);
      const l1 = L(r, gg, b), l2 = L(d[i], d[i + 1], d[i + 2]); const cr = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      if (cr < worst) { worst = cr; wp = [d[i], d[i + 1], d[i + 2]]; }
    }
    return { ...it, ratio: worst, bg: wp };
  });
};

/** Wait until images are decoded, fonts are ready and the layout of every text box is identical in 3 consecutive frames. */
async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].filter((i) => i.src && !i.hidden).map((i) => i.decode().catch(() => {})));
    const sig = () => [...document.querySelectorAll('body *')].map((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)}`; }).join('|');
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    let prev = sig(), same = 0;
    for (let i = 0; i < 60 && same < 3; i++) { await frame(); await new Promise((r) => setTimeout(r, 50)); const now = sig(); same = now === prev ? same + 1 : 0; prev = now; }
    if (same < 3) throw new Error('layout never settled');
  });
}

/**
 * Measure contrast on rendered pixels. Layout must not move between collecting the text boxes and the screenshot
 * (a full-page capture under load can race with image decode), so every measurement is checked: boxes are collected
 * again after the screenshot and the whole measurement is repeated if any box moved. A persistent overlap still fails.
 */
async function contrast(page, label, rows, check) {
  let items, res, retries = 0;
  for (; retries < 4; retries++) {
    await settle(page);
    items = await page.evaluate(COLLECT);
    await page.evaluate(HIDE);
    const shot = await page.screenshot({ fullPage: true });
    await page.evaluate(RESTORE);
    const after = await page.evaluate(COLLECT);
    const moved = items.length !== after.length || items.some((it, i) => Math.abs(it.x - after[i].x) > 1 || Math.abs(it.y - after[i].y) > 1 || Math.abs(it.w - after[i].w) > 1 || Math.abs(it.h - after[i].h) > 1);
    if (moved) continue;
    res = await page.evaluate(MEASURE, { b64: shot.toString('base64'), items });
    break;
  }
  if (!res) { check('A11.contrast', `[${label}] layout kept moving during measurement (4 attempts)`, false, 'unstable layout'); return; }
  if (retries) console.log(`NOTE  [${label}] layout moved during ${retries} measurement attempt(s); re-measured after it settled`);
  const bad = res.filter((r) => { const large = r.size >= 24 || (r.size >= 18.66 && r.bold); return r.ratio < (large ? 3 : 4.5); });
  const real = bad.filter((r) => !r.disabled), dis = bad.filter((r) => r.disabled);
  const min = res.reduce((m, r) => (r.disabled ? m : Math.min(m, r.ratio)), 99);
  rows.push({ label, n: res.length, min: min.toFixed(2) });
  check('A11.contrast', `[${label}] ${res.length} text boxes: all >= 4.5:1 (3:1 large), lowest ${min.toFixed(2)}${dis.length ? `, ${dis.length} disabled exempt` : ''}`, real.length === 0,
    real.map((r) => `${r.tag} "${r.txt}" ${r.ratio.toFixed(2)} fg=${r.rgb} bg=${r.bg} ${r.size}px`).join(' ; '));
}

t.main('06-accessibility', async ({ base, browser, check }) => {
  const portrait = t.fixtures().find((f) => /portrait/.test(f.name)).file;
  // ---------------- keyboard, focus, structure (light, desktop) ----------------
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  await ctx.addInitScript(t.initScript);
  const page = await ctx.newPage(); const problems = []; t.watch(page, problems);
  await page.goto(base + '/index.html'); await t.waitReady(page);
  await t.uploadFile(page, portrait); await t.waitDone(page);
  await page.click('#save-btn'); await page.waitForFunction(() => /Saved/.test(document.getElementById('status-text').textContent), null, { timeout: 15000 });

  const focusables = await page.evaluate(() => [...document.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')].filter((e) => e.tabIndex >= 0 && e.offsetParent !== null && !e.disabled && !e.closest('[hidden]') && !e.closest('dialog:not([open])'))
  .map((e) => e.id || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 20) || (e.type === 'radio' ? 'mode-' + e.value : e.tagName)));
  await page.evaluate(() => { window.scrollTo(0, 0); document.querySelector('.skip-link').focus(); });
  const seq = ['Skip to main content'], ring = [{ id: 'Skip to main content', outline: false, shadow: false, skip: true }];
  const skipVisible = await page.evaluate(() => getComputedStyle(document.querySelector('.skip-link')).transform === 'none' && document.querySelector('.skip-link').getBoundingClientRect().top >= 0);
  const sk = await page.evaluate(() => { const c = getComputedStyle(document.querySelector('.skip-link')); return [c.color, c.backgroundColor]; });
  check('A11.skip', 'skip link becomes visible on focus (on-screen, accent background)', skipVisible, sk.join(' on '));
  for (let i = 0; i < focusables.length + 3; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); const hdr = document.querySelector('.site-header').getBoundingClientRect();
      return { id: e.id || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 20) || (e.type === 'radio' ? 'mode-' + e.value : e.tagName), outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, shadow: cs.boxShadow !== 'none', radioFocus: e.type === 'radio' ? getComputedStyle(e.closest('label')).boxShadow !== 'none' || !!e.closest('.seg-track') : false, obscured: r.top < hdr.bottom - 1 && r.bottom > 0 && e.id !== '' && r.top < hdr.top && false, topBelowHeader: r.bottom > hdr.bottom - 1 }; });
    if (seq[0] === f.id && seq.length > 3) break; seq.push(f.id); ring.push(f);
  }
  console.log('Tab order: ' + seq.join(' > '));
  const missing = focusables.filter((f) => !seq.includes(f) && f !== 'mode-ascii'); // unchecked radios are reached with arrow keys
  await page.focus('input[name=mode][value=pixel]'); await page.keyboard.press('ArrowRight');
  check('A11.kbd.radio', 'segmented control: ArrowRight moves Pixel -> ASCII', await page.evaluate(() => document.querySelector('input[name=mode]:checked').value) === 'ascii');
  await page.keyboard.press('ArrowLeft'); await t.waitDone(page).catch(() => {});
  check('A11.kbd.reach', `keyboard Tab reaches all ${focusables.length} visible interactive controls`, missing.length === 0, 'missing: ' + missing.join(', '));
  const order = ['Skip to main content', 'Studio', 'How it works', 'Resources', 'settings-btn'];
  const idx = order.map((o) => seq.findIndex((s) => s === o || s.startsWith(o)));
  check('A11.kbd.order', 'Tab order: skip link, nav, settings first; then stage/controls before gallery', idx.every((v, i) => v >= 0 && (i === 0 || v > idx[i - 1])) && seq.indexOf('pixel-size') < seq.indexOf('save-btn') && seq.indexOf('save-btn') < seq.findIndex((s) => /^Open /.test(s)), seq.join(' > '));
  const noRing = ring.filter((f) => !f.skip && !f.outline && !f.shadow && !f.radioFocus).map((f) => f.id);
  check('A11.focus.visible', 'every focused control shows a focus indicator (outline or box-shadow)', noRing.length === 0, 'no indicator: ' + noRing.join(', '));
  // focus not obscured by the sticky header
  const obs = await page.evaluate(async () => { const bad = []; const hdr = document.querySelector('.site-header'); for (const id of ['save-btn', 'export-png', 'pixel-size', 'colors']) { const e = document.getElementById(id); e.focus(); await new Promise((r) => setTimeout(r, 50)); if (e.getBoundingClientRect().top < hdr.getBoundingClientRect().bottom) bad.push(id); } return bad; });
  check('A11.focus.notObscured', 'focused controls are not hidden under the sticky header', obs.length === 0, obs.join(','));

  // dialogs
  await page.click('#settings-btn');
  check('A11.settings.focus', 'Settings opens with focus on Close', await page.evaluate(() => document.activeElement.id) === 'settings-close', await page.evaluate(() => document.activeElement.id));
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  check('A11.dialog.trap', 'focus stays inside the open dialog after 3 Tabs', await page.evaluate(() => !!document.activeElement.closest('dialog')));
  await page.keyboard.press('Escape');
  check('A11.settings.esc', 'Escape closes Settings and returns focus to the gear', await page.evaluate(() => !document.getElementById('settings-dialog').open && document.activeElement.id === 'settings-btn'), await page.evaluate(() => document.activeElement.id));
  await page.click('#settings-btn'); await page.click('#settings-reset');
  check('A11.reset.focus', 'Reset dialog opens with focus on Cancel', await page.evaluate(() => document.activeElement.id) === 'reset-cancel', await page.evaluate(() => document.activeElement.id));
  await page.keyboard.press('Escape');
  await page.evaluate(() => { if (document.getElementById('settings-dialog').open) document.getElementById('settings-dialog').close(); });
  await page.keyboard.press('Escape').catch(() => {});

  // structure
  const st = await page.evaluate(() => {
    const names = (e) => (e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || (e.labels && e.labels.length) || (e.textContent || '').trim() || e.title || '');
    const unnamed = [...document.querySelectorAll('button,input:not([type=hidden]),a[href],select,textarea,[role=switch],[role=region]')].filter((e) => !names(e) && !e.closest('[hidden]')).map((e) => e.outerHTML.slice(0, 70));
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id); const dup = ids.filter((v, i) => ids.indexOf(v) !== i);
    const live = [...document.querySelectorAll('[aria-live],[role=status],[role=alert]')].map((e) => `${e.id || e.className}:${e.getAttribute('role') || ''}/${e.getAttribute('aria-live') || ''}`);
    const heads = [...document.querySelectorAll('h1,h2,h3')].map((h) => +h.tagName[1]);
    const jumps = heads.filter((h, i) => i && h - heads[i - 1] > 1);
    return { unnamed, dup, live, h1: heads.filter((h) => h === 1).length, jumps, lang: document.documentElement.lang, orig: document.getElementById('original-img').alt, res: document.getElementById('result-img').alt, landmarks: ['header', 'main', 'footer', 'nav'].map((s) => document.querySelectorAll(s).length).join('/'), outlines: [...document.querySelectorAll('.slider-row input')].every((i) => i.labels.length === 1) };
  });
  check('A11.names', 'every control has an accessible name', st.unnamed.length === 0, st.unnamed.join(' ; '));
  check('A11.ids', 'no duplicate ids', st.dup.length === 0, st.dup.join(','));
  check('A11.lang', 'html lang set; exactly one h1; heading levels do not skip; landmarks header/main/footer/nav present', st.lang === 'en' && st.h1 === 1 && st.jumps.length === 0, JSON.stringify({ lang: st.lang, h1: st.h1, jumps: st.jumps, landmarks: st.landmarks }));
  check('A11.alt', 'original image alt "Original photo"; result image alt describes the art', st.orig === 'Original photo' && /^Pixel art version/.test(st.res), `${st.orig} / ${st.res}`);
  const polite = await page.evaluate(() => [...document.querySelectorAll('[aria-live="polite"],[role=status]')].map((e) => ({ id: e.id, text: e.innerText.trim().length })));
  check('A11.live', 'exactly one polite status region carries messages (#status); banner slots are empty by default', polite.filter((p) => p.text > 0).length === 1 && polite.find((p) => p.text > 0).id === 'status', JSON.stringify(polite) + ' | all live: ' + st.live.join(', '));

  // touch targets (coarse pointer sizing is a design target: report violations at 375 px)
  const m = await browser.newContext({ viewport: { width: 375, height: 800 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const mp = await m.newPage(); await mp.goto(base + '/index.html'); await t.waitReady(mp);
  await t.uploadFile(mp, portrait); await t.waitDone(mp);
  const small = await mp.evaluate(() => [...document.querySelectorAll('button,a[href],input[type=checkbox],input[type=radio],input[type=range],label.seg')].filter((e) => e.offsetParent !== null && !e.closest('nav[aria-label=Footer]') && !e.closest('[hidden]')).map((e) => { const lab = e.closest('label') || (e.labels && e.labels[0]); const a = e.getBoundingClientRect(); const b = lab ? lab.getBoundingClientRect() : a; const r = { width: Math.max(a.right, b.right) - Math.min(a.left, b.left), height: Math.max(a.bottom, b.bottom) - Math.min(a.top, b.top) }; return { id: e.id || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((r) => r.w < 44 || r.h < 44));
  check('A11.touch', 'touch targets >= 44x44 at 375 px (inline text links in running text excluded)', small.length === 0, small.map((s) => `${s.id} ${s.w}x${s.h}`).join(', '));
  await m.close();

  // reduced motion
  const rm = await browser.newContext({ reducedMotion: 'reduce', serviceWorkers: 'block' });
  const rp = await rm.newPage(); await rp.goto(base + '/index.html'); await t.waitReady(rp);
  await t.uploadFile(rp, portrait); await t.waitDone(rp);
  const motion = await rp.evaluate(() => [...document.querySelectorAll('*')].map((e) => { const c = getComputedStyle(e); return { t: e.tagName + '.' + e.className, a: parseFloat(c.animationDuration) * (c.animationDuration.endsWith('ms') ? 0.001 : 1), tr: Math.max(...c.transitionDuration.split(',').map((s) => parseFloat(s) * (s.trim().endsWith('ms') ? 0.001 : 1))) }; }).filter((x) => x.a > 0.05 || x.tr > 0.05));
  check('A11.motion', 'prefers-reduced-motion: no animation/transition longer than 50 ms', motion.length === 0, motion.slice(0, 5).map((x) => `${x.t} anim=${x.a} tr=${x.tr}`).join(' ; '));
  await rm.close();
  check('A11.console', 'no console errors/warnings during the keyboard/dialog run', problems.length === 0, problems.join(' | '));
  await ctx.close();

  // ---------------- contrast, light + dark, rendered pixels ----------------
  const rows = [];
  for (const scheme of ['light', 'dark']) {
    const c = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: scheme });
    const p = await c.newPage();
    await p.goto(base + '/index.html'); await t.waitReady(p);
    await contrast(p, `${scheme}: empty studio`, rows, check);
    await p.reload(); await t.waitReady(p);
    await t.uploadFile(p, portrait); await t.waitDone(p);
    await p.click('#save-btn'); await p.waitForFunction(() => /Saved/.test(document.getElementById('status-text').textContent), null, { timeout: 15000 });
    await p.reload(); await p.waitForFunction(() => document.querySelectorAll('#gallery-list li').length > 0);
    await t.uploadFile(p, portrait); await t.waitDone(p);
    await contrast(p, `${scheme}: pixel result + gallery`, rows, check);
    await p.locator('label.seg:has(input[value=ascii])').click();
    await p.waitForFunction(() => !document.getElementById('ascii-wrap').hidden && /^Done/.test(document.getElementById('status-text').textContent));
    await contrast(p, `${scheme}: ASCII result`, rows, check);
    await p.reload(); await p.waitForFunction(() => document.querySelectorAll('#gallery-list li').length > 0);
    await p.locator('#file-input').setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
    await p.waitForSelector('#drop-alert button');
    await contrast(p, `${scheme}: error alert (unsupported file)`, rows, check);
    await p.click('#settings-btn'); await p.waitForTimeout(300);
    await contrast(p, `${scheme}: Settings dialog`, rows, check);
    await p.keyboard.press('Escape');
    await p.locator('#gallery-list .btn-text-danger').first().click(); await p.waitForTimeout(300);
    await contrast(p, `${scheme}: Delete dialog`, rows, check);
    await p.keyboard.press('Escape');
    for (const pg of ['how-it-works.html', 'resources.html']) { await p.goto(`${base}/${pg}`); await contrast(p, `${scheme}: ${pg}`, rows, check); }
    await c.close();
  }
  console.log('CONTRAST_TABLE ' + JSON.stringify(rows));
  check('A11.axe', 'axe-core not available offline: replaced by the hand-written checks above (names, ids, headings, alt, contrast)', true, 'node_modules has no axe-core; npm install is not possible in this sandbox');
});
