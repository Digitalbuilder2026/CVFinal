# 01 — OpenCV.js: Functions and Loading

**Topic owner:** CV Engineer agent
**OpenCV version:** 4.13.0 (official prebuilt `opencv.js` from the `opencv-4.13.0-docs.zip` release asset)

---

## 1. How the requested functions map to a Pixel Art & ASCII Art Studio

The function list in the brief includes some functions usually used for document scanning (`findContours`, `approxPolyDP`, `getPerspectiveTransform`, `warpPerspective`, `adaptiveThreshold`). They are all in the default build. Here is how each fits this app.

| Function | Role in this app | Stage |
|---|---|---|
| `cv.imread` | Read the uploaded photo from an `<img>`/`<canvas>` into a `cv.Mat` (**main thread only**: needs the DOM) | Input |
| `cv.matFromImageData` | Build a `cv.Mat` from `ImageData` (**use this inside the Web Worker**) | Input |
| `cv.cvtColor` | RGBA→RGB for k-means, RGBA→GRAY for ASCII and edges | Core |
| `cv.GaussianBlur` | Smooth noise before downscaling, ASCII mapping and Canny, so the output is less speckled | Core |
| `cv.resize` (`INTER_AREA` down, `INTER_NEAREST` up) | **The pixel-art effect itself**: shrink to e.g. 64×48, then blow up with hard square pixels | Core |
| `cv.kmeans` | Reduce the image to N colours (the "retro palette": 4, 8, 16 colours) | Core |
| `cv.Canny` | Find edges to draw dark pixel outlines (pixel art), or to choose edge characters `/ \ \| -` (ASCII) | Core |
| `cv.adaptiveThreshold` | "1-bit / Game Boy style" mode and the high-contrast ASCII mode; keeps detail under uneven lighting | Style option |
| `cv.findContours` + `cv.approxPolyDP` | **Auto-crop**: find the largest 4-corner shape (a photographed drawing, poster or screen) | Optional pre-step |
| `cv.getPerspectiveTransform` + `cv.warpPerspective` | **Straighten** that 4-corner shape to a flat rectangle before pixelating | Optional pre-step |
| `cv.imshow` | Paint a `cv.Mat` onto a `<canvas>` (**main thread only**) | Output |

Other functions confirmed present in the 4.13 build's whitelist (`platforms/js/opencv_js.config.py`): `LUT` (fast posterize and gamma), `equalizeHist`, `createCLAHE` (contrast for ASCII), `medianBlur`, `bilateralFilter` (cartoon smoothing), `drawContours`, `contourArea`, `arcLength`, `boundingRect`, `dilate`, `erode`, `morphologyEx`, `copyMakeBorder`, `split`, `merge`, `pyrDown`, `Sobel`, `threshold`, `bitwise_not`.
**Not present:** `imencode` / `imdecode`. Encode PNGs with `OffscreenCanvas.convertToBlob()` or `canvas.toBlob()` instead.

### Exact signatures (from the 4.13.0 JS tutorials)

```js
cv.imread(imageSource)                 // canvas/img element or id -> Mat, RGBA order (CV_8UC4)
cv.imshow(canvasSource, mat)           // 8U shown as-is; 16U/32S divided by 256; 32F multiplied by 255
cv.matFromImageData(imgData)           // ImageData -> CV_8UC4 Mat
cv.cvtColor(src, dst, code, dstCn = 0) // e.g. cv.COLOR_RGBA2GRAY, cv.COLOR_RGBA2RGB
cv.GaussianBlur(src, dst, ksize, sigmaX, sigmaY = 0, borderType = cv.BORDER_DEFAULT)
cv.resize(src, dst, dsize, fx = 0, fy = 0, interpolation = cv.INTER_LINEAR)
cv.Canny(image, edges, threshold1, threshold2, apertureSize = 3, L2gradient = false)
cv.adaptiveThreshold(src, dst, maxValue, adaptiveMethod, thresholdType, blockSize, C)
cv.findContours(image, contours, hierarchy, mode, method, offset = new cv.Point(0, 0))
cv.approxPolyDP(curve, approxCurve, epsilon, closed)
cv.getPerspectiveTransform(src, dst)   // two 4x1 CV_32FC2 Mats -> 3x3 matrix
cv.warpPerspective(src, dst, M, dsize, flags = cv.INTER_LINEAR, borderMode = cv.BORDER_CONSTANT, borderValue = new cv.Scalar())
cv.kmeans(data, K, bestLabels, criteria, attempts, flags, centers)
```

Rules from the docs that commonly cause errors:
- `GaussianBlur` and `medianBlur` kernel sizes **must be odd and positive** (3, 5, 7…). An even size throws an assertion error (verified: `ksize.width % 2 == 1`).
- `adaptiveThreshold` needs an **8-bit single-channel** source, and `blockSize` must be odd (3, 5, 7…).
- `findContours` needs a **binary 8-bit single-channel** image. Objects should be white on black. Run `Canny` or a threshold first.
- `cv.resize` docs: "Preferable interpolation methods are **`cv.INTER_AREA` for shrinking** and `cv.INTER_CUBIC` (slow) & `cv.INTER_LINEAR` for zooming." For pixel art, enlarge with **`cv.INTER_NEAREST`** so the pixels stay hard-edged squares.
- `cv.imread` returns **RGBA** (not BGR as in desktop OpenCV). Use `COLOR_RGBA2*` codes.
- `src.type()` is the first thing to log when an operation fails; the docs say "a large number of errors in OpenCV.js code are caused by invalid data type".

---

## 2. Reference pipelines

### Pixel art (runs in the worker)

```js
// input: ImageData (transferred from the page), settings: { pixelSize, colors, outline } (contract: docs/build/contract.md)
const src = cv.matFromImageData(imageData);               // CV_8UC4
const rgb = new cv.Mat(); cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB);
const small = new cv.Mat();
const p = settings.pixelSize;                              // size of one art pixel in output pixels (2–32)
cv.resize(rgb, small, new cv.Size(Math.ceil(src.cols / p), Math.ceil(src.rows / p)), 0, 0, cv.INTER_AREA);

// k-means colour quantization: one row per pixel, 3 float columns
const samples = new cv.Mat(small.rows * small.cols, 3, cv.CV_32F);
for (let i = 0; i < small.rows * small.cols * 3; i++) samples.data32F[i] = small.data[i];
const labels = new cv.Mat(), centers = new cv.Mat();
const criteria = new cv.TermCriteria(cv.TermCriteria_EPS + cv.TermCriteria_MAX_ITER, 10, 1.0);
cv.kmeans(samples, settings.colors, labels, criteria, 3, cv.KMEANS_PP_CENTERS, centers);
for (let i = 0; i < small.rows * small.cols; i++) {
  const c = labels.data32S[i];
  for (let ch = 0; ch < 3; ch++) small.data[i * 3 + ch] = Math.round(centers.data32F[c * 3 + ch]);
}

const big = new cv.Mat();
cv.resize(small, big, new cv.Size(small.cols * p, small.rows * p), 0, 0, cv.INTER_NEAREST);
// crop big back to src.cols × src.rows, so the output is the input size (shipped: public/js/pipelines/pixel.js)
// ...copy big into an OffscreenCanvas -> convertToBlob({ type: 'image/png' }) -> post back
[src, rgb, small, samples, labels, centers, big].forEach(m => m.delete());
```

Verified in headless Chromium 158: `kmeans` with K=8 on a 64×48 image, plus resize, Canny, findContours and adaptiveThreshold on 640×480, together took **~39 ms** inside a worker.

### ASCII art (runs in the worker)

```js
const RAMP = '@%#*+=-:. ';                         // dark -> light
const gray = new cv.Mat(); cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
cv.GaussianBlur(gray, gray, new cv.Size(3, 3), 0, 0, cv.BORDER_DEFAULT);
const cols = settings.columns;                     // e.g. 100
const rows = Math.round(cols * (src.rows / src.cols) * 0.5); // characters are ~2x taller than wide
const tiny = new cv.Mat(); cv.resize(gray, tiny, new cv.Size(cols, rows), 0, 0, cv.INTER_AREA);
let text = '';
for (let y = 0; y < rows; y++) {
  for (let x = 0; x < cols; x++) text += RAMP[Math.floor(tiny.data[y * cols + x] / 256 * RAMP.length)];
  text += '\n';
}
gray.delete(); tiny.delete();
```

### Optional auto-crop / straighten (document-scanner functions)

```js
// gray -> blur -> Canny -> findContours -> biggest contour with 4 corners -> warp
const edges = new cv.Mat(); cv.Canny(blurred, edges, 50, 150);
const contours = new cv.MatVector(), hierarchy = new cv.Mat();
cv.findContours(edges, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
let best = null, bestArea = 0;
for (let i = 0; i < contours.size(); i++) {
  const c = contours.get(i);
  const approx = new cv.Mat();
  cv.approxPolyDP(c, approx, 0.02 * cv.arcLength(c, true), true);
  const area = cv.contourArea(approx);
  if (approx.rows === 4 && area > bestArea) { best?.delete(); best = approx; bestArea = area; }
  else approx.delete();
  c.delete();                                      // Mats returned by MatVector.get() must be deleted too
}
// if best: order the 4 points TL,TR,BR,BL -> cv.matFromArray(4,1,cv.CV_32FC2,[...]) for src & dst
// M = cv.getPerspectiveTransform(srcPts, dstPts); cv.warpPerspective(src, flat, M, new cv.Size(w, h));
// If no 4-corner contour is found (most selfies and landscapes), skip this step and use the whole image.
```

---

## 3. Getting opencv.js

- The official docs ("Using OpenCV.js") say to get it from the release's `opencv-{VERSION}-docs.zip` or from `https://docs.opencv.org/{VERSION}/opencv.js`.
- **Verified facts about 4.13.0 `opencv.js`:**
  - Size: **10,964,323 bytes (10.46 MiB)**; gzip -9: **3,543,358 bytes**.
  - It is a **single file**. The WebAssembly binary is embedded as base64 inside the JS (the "Build OpenCV.js" page: *"By default everything is bundled into one JavaScript file by base64 encoding the WebAssembly code"*). So **there is no separate `.wasm` file to serve**, and no `application/wasm` MIME type is needed.
  - It is a UMD bundle. It defines a global `cv` in pages and classic workers.
- **Self-host it; don't hot-link the CDN.** Pin the exact version, so the app works offline and in a service worker cache. Because the file is over Netlify's 10 MB guidance, ship it **gzipped** and unpack it in the browser. See `04-netlify-deployment.md`.

---

## 4. Knowing when OpenCV.js is ready (verified behaviour)

The 4.13 docs example uses `cv = (cv instanceof Promise) ? await cv : cv;` and a `Module.onRuntimeInitialized` callback. What we **measured in Chromium 158** with the 4.13.0 file:

| Context | `typeof cv` right after script load | `cv instanceof Promise` | `cv.Mat` right after load | Ready after |
|---|---|---|---|---|
| Page (`<script src onload>`) | `object` | `false` | `undefined` | ~200 ms |
| Classic Web Worker (`importScripts`) | `object` | `false` | `undefined` | ~235 ms |

Two traps were found while testing. Both caused **silent, permanent hangs** with no error in the console:

1. **Overwriting `cv.onRuntimeInitialized` after loading is unreliable.** OpenCV.js installs its own handler. Replacing it worked in one test and never fired in another. A `Module.onRuntimeInitialized` defined *before* loading also did not fire in our tests.
2. **`cv` is a "thenable".** It has its own `.then` method (Emscripten Module), so `return cv` from an `async` function, or `resolve(cv)`, makes JavaScript call `cv.then(...)`, and **the Promise never settles**. Always wrap it: `return { cv }`.

### The loader pattern to use (verified 3/3 runs, ~0.8 s including fetch and gunzip)

```js
// worker.js (classic worker): new Worker('worker.js')
async function loadOpenCV(url, timeoutMs = 60000) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
  let buf = new Uint8Array(await res.arrayBuffer());
  if (buf[0] === 0x1f && buf[1] === 0x8b) {          // gzip magic bytes -> decompress ourselves
    buf = new Uint8Array(await new Response(
      new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  const blobUrl = URL.createObjectURL(new Blob([buf], { type: 'text/javascript' }));
  importScripts(blobUrl);
  if (self.cv instanceof Promise) self.cv = await self.cv; // other builds may export a Promise
  const start = Date.now();
  while (!(self.cv && self.cv.Mat)) {                      // poll: works for every build style
    if (Date.now() - start > timeoutMs) throw new Error('OpenCV runtime did not initialize in time');
    await new Promise(r => setTimeout(r, 50));
  }
  URL.revokeObjectURL(blobUrl);
  return { cv: self.cv };                                 // NEVER return/resolve `cv` itself (thenable)
}
```

- The gzip check means the same code also works if a plain `opencv.js` is served.
- Always surface the timeout error in the UI ("OpenCV failed to load, reload the page") instead of spinning forever.

### Reading OpenCV.js errors (verified)

OpenCV.js throws **plain numbers** (C++ exception pointers), e.g. `7083528`, not `Error` objects. Decode them:

```js
function cvErrorMessage(err) {
  if (typeof err === 'number' && self.cv?.exceptionFromPtr) return cv.exceptionFromPtr(err).msg;
  return err?.message ?? String(err);
}
// -> "OpenCV(4.13.0) .../smooth.dispatch.cpp:294: error: (-215:Assertion failed) ksize.width > 0 && ksize.width % 2 == 1 ..."
```

---

## Sources

- OpenCV.js tutorials root: https://docs.opencv.org/4.13.0/d5/d10/tutorial_js_root.html
- Using OpenCV.js: https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html
- Build OpenCV.js (single-file / `--disable_single_file`): https://docs.opencv.org/4.13.0/d4/da1/tutorial_js_setup.html
- Getting Started with Images (imread/imshow/matFromImageData): https://docs.opencv.org/4.13.0/df/d24/tutorial_js_image_display.html
- Basic Operations (Mat, MatVector, data access, delete): https://docs.opencv.org/4.13.0/de/d06/tutorial_js_basic_ops.html
- Smoothing Images (GaussianBlur, medianBlur, bilateralFilter): https://docs.opencv.org/4.13.0/dd/d6a/tutorial_js_filtering.html
- Image Thresholding (threshold, adaptiveThreshold): https://docs.opencv.org/4.13.0/d7/dd0/tutorial_js_thresholding.html
- Canny Edge Detection: https://docs.opencv.org/4.13.0/d7/de1/tutorial_js_canny.html
- Geometric Transformations (resize, warpAffine, getPerspectiveTransform, warpPerspective): https://docs.opencv.org/4.13.0/dd/d52/tutorial_js_geometric_transformations.html
- Contours: Getting Started: https://docs.opencv.org/4.13.0/d5/daa/tutorial_js_contours_begin.html
- Contour Features (approxPolyDP, contourArea, arcLength): https://docs.opencv.org/4.13.0/dc/dcf/tutorial_js_contour_features.html
- Build whitelist (which functions exist in opencv.js): https://github.com/opencv/opencv/blob/4.13.0/platforms/js/opencv_js.config.py
- Release asset used for measurements: https://github.com/opencv/opencv/releases/download/4.13.0/opencv-4.13.0-docs.zip
