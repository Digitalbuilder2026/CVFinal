/* cv-worker.js: the one long-lived classic Web Worker that owns OpenCV.js.
 *
 * Classic (not module) because it needs importScripts() for the blob URL of the gunzipped opencv.js.
 * Shared contract v1 (changes only through the orchestrator):
 *   page -> worker : { id, op: 'pixel'|'ascii', settings, width, height, buf }   (buf transferred)
 *   worker -> page : { type: 'ready', ms } | { type: 'fatal', message }
 *                    { id, ok: true, result } | { id, ok: false, error: string }
 *   pixel result   : { kind: 'png', pngBlob, width, height, ms, palette }
 *   ascii result   : { kind: 'text', text, columns, rows, ms }
 * Debug-only op (not used by the UI): { id, op: '__stats' } -> { heapBytes, jobs } for leak checks.
 *
 * References:
 *  - docs/02-webassembly-memory-and-web-workers.md §3, docs/01 §4 (loader + readiness)
 *  - MDN Using Web Workers: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers
 *  - MDN DecompressionStream: https://developer.mozilla.org/en-US/docs/Web/API/DecompressionStream
 */
'use strict';

const T0 = performance.now(); // worker start, for the `ready` timing
const OPENCV_URL = new URL('../vendor/opencv-4.13.0.js.gz', self.location).href;
// 60 s (README: every wait has a timeout). `?loadTimeoutMs=` on the worker URL exists only for tests.
const LOAD_TIMEOUT_MS = Number(new URL(self.location.href).searchParams.get('loadTimeoutMs')) || 60000;
const MAX_SIDE = 2048; // README decision 4: inputs are downscaled on the page to a <= 2048 px long side
const PIPELINE_FILES = { pixel: 'pipelines/pixel.js', ascii: 'pipelines/ascii.js' };

/** Rejects after `ms` so no await can stall forever. */
function withTimeout(promise, ms, message) {
  let timer;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Fetch, gunzip and run opencv.js, then wait until the runtime has `cv.Mat`.
 * Returns `{ cv }`: never return or resolve `cv` itself, it is a thenable and the Promise would hang (H1).
 */
async function loadOpenCV(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  // Download, body read and gunzip all share one deadline, so a stalled body or stream still ends in `fatal`.
  const controller = new AbortController();
  const download = (async () => {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`); // H3
    let raw = new Uint8Array(await res.arrayBuffer());
    if (raw[0] === 0x1f && raw[1] === 0x8b) { // gzip magic: unpack in the browser (Netlify cannot set Content-Encoding)
      const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
      raw = new Uint8Array(await new Response(stream).arrayBuffer());
    }
    return raw;
  })();
  let bytes;
  try {
    bytes = await withTimeout(download, timeoutMs, `Timed out downloading or unpacking ${url}`);
  } catch (err) {
    controller.abort(); // stop a stalled download in the background
    throw err;
  }
  const blobUrl = URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }));
  bytes = null; // let the 11 MB source be collected
  try {
    importScripts(blobUrl); // synchronous: returns after the script has executed
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
  if (self.cv instanceof Promise) self.cv = await self.cv; // some builds export a real Promise
  while (!(self.cv && self.cv.Mat)) { // H2: readiness = cv.Mat exists (never cv.onRuntimeInitialized)
    if (Date.now() > deadline) throw new Error('OpenCV runtime did not initialize in time');
    await new Promise((r) => setTimeout(r, 50));
  }
  return { cv: self.cv };
}

/** Load each pipeline separately so one broken file does not take the other mode down. */
function loadPipelines() {
  const errors = {};
  for (const [op, file] of Object.entries(PIPELINE_FILES)) {
    try {
      importScripts(file); // resolved relative to this worker script
      if (typeof (self.Pipelines && self.Pipelines[op]) !== 'function') {
        throw new Error(`${file} did not define self.Pipelines.${op}`);
      }
    } catch (err) {
      errors[op] = `The ${op} pipeline failed to load: ${errorMessage(err)}`;
      console.error('[cv-worker]', errors[op], err);
    }
  }
  return errors;
}

/** OpenCV throws plain numbers (pointers to C++ exceptions); turn them into text (H5). */
function errorMessage(err) {
  if (typeof err === 'number') {
    try {
      if (self.cv && typeof self.cv.exceptionFromPtr === 'function') {
        return 'OpenCV error: ' + self.cv.exceptionFromPtr(err).msg;
      }
    } catch (_) { /* fall through */ }
    return `OpenCV error (code ${err})`;
  }
  return (err && err.message) || String(err);
}

/** Validate the transferred buffer and wrap it as ImageData-like input for cv.matFromImageData. */
function toImageData(msg) {
  const { width, height, buf } = msg;
  if (!(buf instanceof ArrayBuffer)) throw new Error('No image data was sent');
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error(`Invalid image size ${width}x${height}`);
  }
  if (Math.max(width, height) > MAX_SIDE) {
    throw new Error(`Image is ${width}x${height}; downscale it to a long side of at most ${MAX_SIDE} px first`);
  }
  if (buf.byteLength !== width * height * 4) {
    throw new Error(`Image buffer is ${buf.byteLength} bytes, expected ${width * height * 4} for ${width}x${height} RGBA`);
  }
  return { data: new Uint8ClampedArray(buf), width, height };
}

/** Encode RGBA pixels as a PNG Blob (imencode is not in the OpenCV.js build). */
async function encodePng(rgba, width, height) {
  const pixels = rgba instanceof Uint8ClampedArray ? rgba : new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.byteLength);
  if (pixels.length !== width * height * 4) {
    throw new Error(`Pipeline returned ${pixels.length} bytes for a ${width}x${height} image`);
  }
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext('2d').putImageData(new ImageData(pixels, width, height), 0, 0);
  return canvas.convertToBlob({ type: 'image/png' });
}

let jobs = 0;

const ops = {
  async pixel(cv, msg) {
    const t0 = performance.now();
    const out = self.Pipelines.pixel(cv, toImageData(msg), msg.settings || {});
    const pngBlob = await encodePng(out.rgba, out.width, out.height);
    return {
      kind: 'png', pngBlob, width: out.width, height: out.height,
      ms: performance.now() - t0, palette: Array.isArray(out.palette) ? out.palette : [],
    };
  },
  async ascii(cv, msg) {
    const t0 = performance.now();
    const out = self.Pipelines.ascii(cv, toImageData(msg), msg.settings || {});
    return { kind: 'text', text: String(out.text), columns: out.columns, rows: out.rows, ms: performance.now() - t0 };
  },
  // Debug only: lets tests prove the Wasm heap stays flat over many jobs.
  async __stats(cv) {
    return { heapBytes: cv.HEAPU8.length, jobs };
  },
};

let pipelineErrors = {};
const cvReady = loadOpenCV(OPENCV_URL, LOAD_TIMEOUT_MS).then((r) => {
  pipelineErrors = loadPipelines();
  return r;
});
cvReady.then(
  () => self.postMessage({ type: 'ready', ms: Math.round(performance.now() - T0) }),
  (err) => {
    console.error('[cv-worker] OpenCV failed to load', err);
    self.postMessage({ type: 'fatal', message: `OpenCV failed to load: ${errorMessage(err)}` });
  },
);

async function handle(msg) {
  const { id, op } = msg || {};
  try {
    let cv;
    try {
      ({ cv } = await cvReady);
    } catch (err) {
      throw new Error(`OpenCV is not available: ${errorMessage(err)}`);
    }
    if (!Object.prototype.hasOwnProperty.call(ops, op)) throw new Error(`Unknown operation "${op}"`);
    if (pipelineErrors[op]) throw new Error(pipelineErrors[op]);
    const result = await ops[op](cv, msg);
    if (op !== '__stats') jobs++;
    self.postMessage({ id, ok: true, result });
  } catch (err) {
    console.error(`[cv-worker] job ${id} (${op}) failed`, err);
    self.postMessage({ id, ok: false, error: errorMessage(err) });
  }
}

// One job at a time even if the page sends several: chain them so async steps (PNG encode) never interleave.
let queue = Promise.resolve();
self.onmessage = (e) => {
  queue = queue.then(() => handle(e.data));
};
