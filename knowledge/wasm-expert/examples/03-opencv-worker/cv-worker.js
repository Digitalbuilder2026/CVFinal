/* Example 03: a classic Web Worker that loads gzipped OpenCV.js and runs jobs.
 *
 * Official references:
 *  - Using Web Workers (importScripts, onerror, terminate):
 *    https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers
 *  - DecompressionStream: https://developer.mozilla.org/en-US/docs/Web/API/DecompressionStream
 *  - Transferable objects: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects
 *  - Using OpenCV.js (delete Mats; await promise-typed cv): https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html
 *
 * Protocol (same shape as the app contract):
 *   page → worker  { id, op, settings, width, height, buf }   (buf is transferred)
 *   worker → page  { type:'ready' } | { type:'fatal', message } | { id, ok, result | error }
 */
const OPENCV_URL = new URL(self.location.href).searchParams.get('opencv') || '/vendor/opencv-4.13.0.js.gz';

async function loadOpenCV(url, timeoutMs = 60000) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
  let buf = new Uint8Array(await res.arrayBuffer());
  if (buf[0] === 0x1f && buf[1] === 0x8b) { // gzip magic bytes
    const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    buf = new Uint8Array(await new Response(stream).arrayBuffer());
  }
  const blobUrl = URL.createObjectURL(new Blob([buf], { type: 'text/javascript' }));
  try {
    importScripts(blobUrl); // synchronous: "does not return until all the scripts have been loaded and executed"
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
  if (self.cv instanceof Promise) self.cv = await self.cv;
  const start = Date.now();
  while (!(self.cv && self.cv.Mat)) { // readiness = cv.Mat exists
    if (Date.now() - start > timeoutMs) throw new Error('OpenCV runtime did not initialize in time');
    await new Promise((r) => setTimeout(r, 50));
  }
  return { cv: self.cv }; // never return/resolve cv itself: it is a thenable
}

function cvErrorMessage(err) { // OpenCV.js throws plain numbers (pointers to C++ exceptions)
  if (typeof err === 'number' && self.cv && self.cv.exceptionFromPtr) return self.cv.exceptionFromPtr(err).msg;
  return (err && err.message) || String(err);
}

const ops = {
  // mean brightness of the image: a stand-in for a real pipeline
  grayMean(cv, { width, height, buf }) {
    const t0 = performance.now();
    const src = cv.matFromImageData({ data: new Uint8ClampedArray(buf), width, height });
    const gray = new cv.Mat();
    try {
      cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
      const mean = cv.mean(gray)[0];
      return { mean, ms: performance.now() - t0, heapBytes: cv.HEAPU8.length };
    } finally { src.delete(); gray.delete(); }
  },
  // deliberately pass a wrong-type Mat to show numeric error decoding
  badInput(cv) {
    const m = new cv.Mat(4, 4, cv.CV_8UC1);
    const out = new cv.Mat();
    try { cv.cvtColor(m, out, cv.COLOR_RGBA2GRAY); return {}; } finally { m.delete(); out.delete(); }
  },
  hang() { for (;;) {} }, // to demonstrate the page-side timeout + restart
};

let cvReady = null;
self.onmessage = async (e) => {
  const { id, op } = e.data;
  try {
    const { cv } = await cvReady;
    if (!ops[op]) throw new Error(`Unknown op ${op}`);
    self.postMessage({ id, ok: true, result: ops[op](cv, e.data) });
  } catch (err) {
    self.postMessage({ id, ok: false, error: cvErrorMessage(err) });
  }
};

cvReady = loadOpenCV(OPENCV_URL);
cvReady.then(() => self.postMessage({ type: 'ready' }),
             (err) => self.postMessage({ type: 'fatal', message: String(err.message || err) }));
