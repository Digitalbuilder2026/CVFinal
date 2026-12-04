// Test page for public/js/worker-client.js + public/js/cv-worker.js. Kept in a file: CSP blocks inline scripts.
import { CvWorkerClient } from '/js/worker-client.js';
const params = new URLSearchParams(location.search);
const statusLog = [];
const client = new CvWorkerClient({
  url: '/js/cv-worker.js' + (params.get('workerQuery') ? '?' + params.get('workerQuery') : ''),
  jobTimeoutMs: Number(params.get('jobTimeout') || 20000),
  loadTimeoutMs: Number(params.get('loadTimeout') || 60000),
});
client.onStatus((s) => { statusLog.push(s.state); document.getElementById('status').textContent = `${s.state}: ${s.message}`; });

/** A gradient test image (ImageData-like) of w x h. */
function makeImage(w, h) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    data[i] = (x * 255) / w; data[i + 1] = (y * 255) / h; data[i + 2] = ((x + y) * 128) / (w + h); data[i + 3] = 255;
  }
  return new ImageData(data, w, h);
}
const settle = (p) => p.then((v) => ({ ok: true, v }), (e) => ({ ok: false, name: e.name, message: e.message }));
window.t = { client, makeImage, settle, statusLog, CvWorkerClient };
window.tReady = true;
