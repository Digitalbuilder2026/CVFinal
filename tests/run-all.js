#!/usr/bin/env node
// One command for the whole QA suite:   node tests/run-all.js
// Starts scripts/serve.js (netlify.toml headers incl. CSP) on a free port, runs the unit suites and every
// tests/e2e/NN-*.js script (each in its own process; non-zero exit = fail), stops the server, prints a PASS/FAIL table
// and writes tests/artifacts/last-run.json. Exit code is non-zero if anything failed.
// Needs: Node 22, playwright + Chromium (NODE_PATH=/opt/node22/lib/node_modules is set here if unset).
// Env: ONLY=02,05 runs only scripts whose name starts with those numbers; SKIP_UNIT=1 skips the unit suites;
//      OPENCV_JS=/path/opencv.js for the pipelines suite (default: public/vendor gz is unzipped to the OS temp dir).
'use strict';
const { spawn, spawnSync } = require('child_process');
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http'); const zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..');
const env = { ...process.env, NODE_PATH: process.env.NODE_PATH || '/opt/node22/lib/node_modules' };

function run(label, cmd, args, extraEnv = {}) {
  const t0 = Date.now();
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { cwd: ROOT, env: { ...env, ...extraEnv } });
    let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
    const timer = setTimeout(() => { out += '\nTIMEOUT after 300 s'; p.kill('SIGKILL'); }, 300000);
    p.on('close', (code) => { clearTimeout(timer); resolve({ label, code, out, sec: (Date.now() - t0) / 1000 }); });
  });
}
const count = (out) => { const m = out.match(/(\d+)\/(\d+) checks passed/); if (m) return `${m[1]}/${m[2]}`; const ok = (out.match(/^(ok|PASS)\b/gm) || []).length, bad = (out.match(/^(FAIL)\b/gm) || []).length; return ok + bad ? `${ok}/${ok + bad}` : ''; };

(async () => {
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  const port = 20000 + Math.floor(Math.random() * 20000);
  const server = spawn('node', [path.join(ROOT, 'scripts/serve.js')], { env: { ...env, PORT: String(port) }, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) { if (await new Promise((r) => http.get(base + '/', (x) => { x.resume(); r(true); }).on('error', () => r(false)))) break; await new Promise((r) => setTimeout(r, 100)); }
  let tmpJs = null; const results = [];
  try {
    fs.rmSync(path.join(__dirname, 'artifacts/results'), { recursive: true, force: true });
    if (!process.env.SKIP_UNIT) {
      let opencv = process.env.OPENCV_JS;
      if (!opencv) { tmpJs = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'qa-opencv-')), 'opencv.js'); fs.writeFileSync(tmpJs, zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'public/vendor/opencv-4.13.0.js.gz')))); opencv = tmpJs; }
      results.push(await run('unit: db (IndexedDB module)', 'node', ['tests/unit/db/run.js']));
      results.push(await run('unit: worker + client', 'node', ['tests/unit/worker/run.js']));
      results.push(await run('unit: pipelines (pixel/ascii, heap)', 'node', ['tests/unit/pipelines.node.js'], { OPENCV_JS: opencv }));
      const sz = spawnSync('bash', ['knowledge/netlify-deploy-engineer/examples/03-check-asset-sizes.sh', 'public'], { cwd: ROOT, encoding: 'utf8' });
      results.push({ label: 'static: asset sizes < 10 MB', code: sz.status, out: sz.stdout + sz.stderr, sec: 0 });
    }
    const scripts = fs.readdirSync(path.join(__dirname, 'e2e')).filter((f) => /^\d\d-.*\.js$/.test(f)).sort();
    for (const f of scripts) {
      if (only && !only.some((o) => f.startsWith(o))) continue;
      results.push(await run(`e2e: ${f.replace(/\.js$/, '')}`, 'node', [path.join('tests/e2e', f)], { BASE_URL: base, QA_RESULTS_DIR: path.join(__dirname, 'artifacts/results') }));
    }
  } finally { server.kill(); if (tmpJs) fs.rmSync(path.dirname(tmpJs), { recursive: true, force: true }); }

  const w = Math.max(...results.map((r) => r.label.length));
  console.log('\n' + '='.repeat(w + 30));
  for (const r of results) console.log(`${r.code === 0 ? 'PASS' : 'FAIL'}  ${r.label.padEnd(w)}  ${count(r.out).padEnd(8)} ${r.sec.toFixed(1)} s`);
  console.log('='.repeat(w + 30));
  const failed = results.filter((r) => r.code !== 0);
  for (const r of failed) { console.log(`\n--- ${r.label} (exit ${r.code}) failing lines ---`); console.log(r.out.split('\n').filter((l) => /^(FAIL|PAGEERROR|TIMEOUT)|FAIL|Error/.test(l)).slice(0, 25).join('\n')); }
  fs.mkdirSync(path.join(__dirname, 'artifacts'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'artifacts/last-run.json'), JSON.stringify(results.map(({ label, code, sec, out }) => ({ label, pass: code === 0, checks: count(out), sec: +sec.toFixed(1) })), null, 1));
  console.log(`\n${failed.length ? 'FAIL' : 'PASS'}: ${results.length - failed.length}/${results.length} suites passed`);
  process.exit(failed.length ? 1 : 0);
})();
