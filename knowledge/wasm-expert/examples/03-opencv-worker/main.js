// Page script for example 03. Kept in a file (not inline) so it runs under the site's CSP
// (script-src 'self' blocks inline <script>).
import { CvWorkerClient } from './worker-client.js';
const params = new URLSearchParams(location.search);
const workerUrl = 'cv-worker.js' + (params.get('opencv') ? '?opencv=' + encodeURIComponent(params.get('opencv')) : '');
const status = document.getElementById('status');
const client = new CvWorkerClient(workerUrl, {
  jobTimeoutMs: Number(params.get('timeout') || 20000),
  onStatus: (s) => { status.textContent = `OpenCV: ${s}`; },
});
function makeImage(w, h, v) { const d = new Uint8ClampedArray(w * h * 4).fill(v); return new ImageData(d, w, h); }
window.demo = { client, makeImage };
