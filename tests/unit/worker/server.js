// Tiny static server for the worker tests. Serves public/ as the site root, the test page under /__test/,
// and sends the production CSP header so CSP-incompatible code fails here too.
// STUB=1 serves tests/unit/worker/stubs/* in place of /js/pipelines/*. OPENCV_GZ overrides the vendor file.
const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = path.resolve(__dirname, '../../../public');
const TEST = __dirname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.gz': 'application/gzip', '.css': 'text/css' };
const CSP = "default-src 'self'; img-src 'self' blob: data:; worker-src 'self' blob:; script-src 'self' blob: 'unsafe-eval'; style-src 'self' 'unsafe-inline'";
function start({ stub = false, port = 0, opencvGz = process.env.OPENCV_GZ, stall = false } = {}) {
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (stall && p === '/vendor/opencv-4.13.0.js.gz') { // headers + a few bytes, then the body never finishes
      res.writeHead(200, { 'Content-Type': 'application/gzip', 'Content-Length': '3543358' });
      res.write(Buffer.from([0x1f, 0x8b, 8, 0])); return;
    }
    let file;
    if (p.startsWith('/__test/')) file = path.join(TEST, p.slice(8));
    else if (stub && p.startsWith('/js/pipelines/')) file = path.join(TEST, 'stubs', p.slice(14));
    else if (p === '/vendor/opencv-4.13.0.js.gz' && opencvGz) file = opencvGz;
    else file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) && !file.startsWith(TEST) && file !== opencvGz) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, body) => {
      if (err) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Content-Security-Policy': CSP, 'Cache-Control': 'no-store' });
      res.end(body);
    });
  });
  return new Promise((r) => server.listen(port, '127.0.0.1', () => r(server)));
}
module.exports = { start };
// stall=true: the OpenCV body never completes (proves the worker's own load timeout posts `fatal`).
