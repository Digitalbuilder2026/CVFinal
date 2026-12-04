// Shared helpers for the e2e scripts (plain Node + Playwright library, no test runner).
// Each script: `const t = require('./_lib'); await t.main('name', async (ctx) => {...})`.
// BASE_URL env points at a running server (tests/run-all.js sets it); without it the script starts scripts/serve.js itself.
'use strict';
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '../..');
const FIX_DIR = path.join(ROOT, 'tests/fixtures');
const ART_DIR = path.join(ROOT, 'tests/artifacts');
const IMG_RE = /\.(jpe?g|png|webp)$/i;
const fixtures = () => fs.readdirSync(FIX_DIR).filter((f) => IMG_RE.test(f)).sort().map((f) => ({ name: f, file: path.join(FIX_DIR, f) }));
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const mimeOf = (f) => MIME[path.extname(f).toLowerCase()];

/** Init script run before every page script: records CSP violations and wraps Worker to expose instances and posted jobs. */
function initScript() {
  window.__csp = []; window.__posts = []; window.__workers = [];
  document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  const W = window.Worker;
  const origPost = W.prototype.postMessage;
  W.prototype.postMessage = function (m, t) {
    if (m && m.op && m.op !== '__stats') window.__posts.push({ op: m.op, width: m.width, height: m.height, bytes: m.buf && m.buf.byteLength });
    return origPost.call(this, m, t);
  };
  window.Worker = class extends W { constructor(...a) { super(...a); window.__workers.push(this); } };
}

async function startServer() {
  if (process.env.BASE_URL) return { base: process.env.BASE_URL, stop: async () => {} };
  const port = 20000 + Math.floor(Math.random() * 20000);
  const child = spawn('node', [path.join(ROOT, 'scripts/serve.js')], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 50; i++) {
    const ok = await new Promise((r) => http.get(base + '/', (res) => { res.resume(); r(true); }).on('error', () => r(false)));
    if (ok) break; await new Promise((r) => setTimeout(r, 100));
  }
  return { base, stop: async () => child.kill() };
}

/** Attach problem collectors (console error/warning, pageerror, failed requests, worker console). */
function watch(page, problems, opts = {}) {
  const ignore = opts.ignore || (() => false);
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !ignore(m.text())) problems.push(`console.${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('worker', (w) => w.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !ignore(m.text())) problems.push(`worker console.${m.type()}: ${m.text()}`); }));
}

/** Wait for the status pill to say Ready (engine loaded). */
const waitReady = (page, timeout = 30000) => page.waitForFunction(() => /^(Ready|Offline)/.test(document.getElementById('status-text').textContent), null, { timeout });
/** Wait until a result exists in the stage and the pill says Done. */
const waitDone = (page, timeout = 20000) => page.waitForFunction(() => /^Done in \d+ ms/.test(document.getElementById('status-text').textContent), null, { timeout });
const timingText = (page) => page.textContent('#timing');

/** Heap and job count from the worker's debug op. */
const stats = (page) => page.evaluate(() => new Promise((res, rej) => {
  const w = window.__workers[window.__workers.length - 1]; const id = 'qa-' + Math.random();
  const h = (e) => { if (e.data && e.data.id === id) { w.removeEventListener('message', h); e.data.ok ? res(e.data.result) : rej(new Error(e.data.error)); } };
  w.addEventListener('message', h); w.postMessage({ id, op: '__stats' });
  setTimeout(() => rej(new Error('__stats timed out')), 20000);
}));

/** Set a range/checkbox control and fire the events the app listens for. */
const setControl = (page, id, value) => page.evaluate(({ id, value }) => {
  const el = document.getElementById(id);
  if (el.type === 'checkbox') el.checked = !!value; else el.value = String(value);
  el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
}, { id, value });

async function uploadFile(page, file) {
  const fs_ = require('fs');
  await page.locator('#file-input').setInputFiles({ name: path.basename(file), mimeType: mimeOf(file), buffer: fs_.readFileSync(file) });
}

/** Runner: collects checks, prints PASS/FAIL lines, writes JSON results, exits non-zero on failure. */
async function main(name, fn) {
  const results = [];
  const check = (id, desc, cond, evidence = '') => {
    results.push({ id, desc, pass: !!cond, evidence: String(evidence).slice(0, 600) });
    console.log(`${cond ? 'PASS' : 'FAIL'}  [${id}] ${desc}${evidence !== '' ? '  :: ' + String(evidence).slice(0, 300) : ''}`);
  };
  const srv = await startServer();
  const browser = await chromium.launch();
  const ctx = { base: srv.base, browser, check, results, name };
  let crashed = false;
  try { await fn(ctx); } catch (e) { crashed = true; check('CRASH', `${name} threw`, false, e.stack || e.message); }
  await browser.close(); await srv.stop();
  const outDir = process.env.QA_RESULTS_DIR;
  if (outDir) { fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(path.join(outDir, name + '.json'), JSON.stringify(results, null, 1)); }
  const failed = results.filter((r) => !r.pass).length;
  console.log(`${failed || crashed ? 'FAIL' : 'PASS'} ${name}: ${results.length - failed}/${results.length} checks passed`);
  process.exit(failed || crashed ? 1 : 0);
}

module.exports = { ROOT, FIX_DIR, ART_DIR, fixtures, mimeOf, initScript, watch, waitReady, waitDone, timingText, stats, setControl, uploadFile, main };
