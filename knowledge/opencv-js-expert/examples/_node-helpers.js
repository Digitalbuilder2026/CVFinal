/**
 * Test helpers for running the OpenCV.js examples in Node.
 * The app doesn't use them; it loads OpenCV in a Web Worker (see the wasm-expert examples).
 *
 * OPENCV_JS must point to opencv.js 4.13.0 (from opencv-4.13.0-docs.zip, js/bin/opencv.js).
 *
 * IMPORTANT: loadCv() resolves to `{ cv }`, never to `cv` itself. OpenCV's Module object has its own
 * `.then()`, so `return cv` from an async function (or from a .then callback) makes the Promise hang forever.
 */
async function loadCv(timeoutMs = 60000) {
  const path = process.env.OPENCV_JS;
  if (!path) throw new Error('Set OPENCV_JS=/path/to/opencv.js');
  let cv = require(path);
  // Official guidance: "The promise-typed `cv` object should be unwrap with `await` operator."
  if (cv instanceof Promise) cv = await cv;
  const start = Date.now();
  while (!(cv && cv.Mat)) {
    if (Date.now() - start > timeoutMs) throw new Error('OpenCV did not initialize in time');
    await new Promise((r) => setTimeout(r, 20));
  }
  return { cv }; // wrapper object: safe to resolve
}

/** Build an RGBA ImageData-like object from a grayscale function f(x, y) -> 0..255. */
function syntheticImage(w, h, f) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = f(x, y), i = (y * w + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255;
  }
  return { data, width: w, height: h };
}

function assert(cond, msg) { if (!cond) { console.error('FAIL: ' + msg); process.exit(1); } }

module.exports = { loadCv, syntheticImage, assert };
