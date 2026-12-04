# 02 — WebAssembly, Memory Management and Web Workers

**Topic owner:** Wasm/Performance Engineer agent

---

## 1. What WebAssembly is, and why it makes OpenCV.js fast

From webassembly.org: *"WebAssembly (abbreviated Wasm) is a binary instruction format for a stack-based virtual machine."* Its stated properties:

| Property | What it means for this app |
|---|---|
| **Efficient and fast**: "encoded in a size- and load-time-efficient binary format" | OpenCV's C++ image loops (resize, blur, k-means) run as compiled machine code, not interpreted JS |
| **Safe**: "a memory-safe, sandboxed execution environment" | The photo never leaves the tab; OpenCV can only touch its own memory |
| **Open and debuggable** | Has a text format (WAT) for inspection |
| **Part of the open web platform** | Runs in every modern browser with no plugins |

From MDN "WebAssembly concepts":
- Wasm is a *"low-level bytecode format… that allows code to run at near-native speed"*. The browser compiles it to machine code.
- It is **designed to complement JavaScript, not replace it**. In our app, JS handles the UI, files, IndexedDB and messaging; Wasm (OpenCV) handles pixel math.
- Key objects:
  - **Module**: the compiled binary; can be shared between windows and workers.
  - **Memory**: *"a growable buffer containing the linear array of bytes"*.
  - **Table**: a growable array of function references.
  - **Instance**: a Module plus its runtime state.

### How OpenCV.js uses Wasm (pipeline from the course deck and the build docs)

```
OpenCV C/C++  --Emscripten-->  Wasm + JavaScript bindings (embind)  -->  opencv.js  -->  browser
```

- All `cv.Mat` pixel data lives **inside the Wasm linear memory** (the Emscripten heap, visible as `cv.HEAPU8`), not in normal JS objects.
- `mat.data` / `mat.data32F` are typed-array **views into that heap**. They are fast, but only valid until the next operation that grows memory, so read them right away and don't keep them.
- **"Measure the pipeline, not the slogan"** (course deck, slide 5): copying ImageData into the heap and back costs time too. Time the whole run with `performance.now()` and show it in the UI. That's an easy, visible "Wasm speed" demo for grading.

### Verified measurements (OpenCV.js 4.13.0, headless Chromium 158, Web Worker)

| Measurement | Result |
|---|---|
| Runtime ready after `importScripts` | ~200–235 ms |
| Fetch + gunzip + init (3.5 MB gz) from localhost | ~0.8 s |
| resize + 8-colour k-means + nearest upscale + Canny + findContours + adaptiveThreshold on 640×480 | ~39 ms |
| Initial Wasm heap | 128 MB |
| **Maximum heap** (allocating 64 MB Mats until failure) | **1024 MB**. The 16th 64 MB Mat failed. |

The 1 GB ceiling means: **always downscale big phone photos first** (e.g. long side ≤ 2048 px). A 12 MP photo is 48 MB as RGBA, and every intermediate Mat is another copy.

---

## 2. Why every `cv.Mat` must be deleted

- OpenCV.js docs (Using OpenCV.js): *"You have to call delete method of cv.Mat to free memory allocated in Emscripten's heap."*
- Basic Operations: *"Don't forget to delete cv.Mat, cv.MatVector and cnt (the Mat you get from MatVector) when you don't want to use them any more."*
- Why: the JS garbage collector only sees a tiny JS wrapper object. The pixel buffer is C++ memory inside the Wasm heap, and **JS GC never frees it**. Emscripten's embind docs say objects created from JS must be released manually with `.delete()`.

### Verified leak test

Allocating 40 Mats of 1000×1000×4 bytes (4 MB each):

| | Heap growth |
|---|---|
| With `.delete()` after each | **0 MB** |
| Without `.delete()` | **+128 MB** |

A few dozen un-deleted Mats per slider drag will hit the 1 GB ceiling and crash the processing.

### Required pattern

```js
const mats = [];
const track = (m) => (mats.push(m), m);
try {
  const src = track(cv.matFromImageData(imageData));
  const gray = track(new cv.Mat());
  cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
  // ... more work ...
  return result;                           // plain JS data / Blob, never a Mat
} finally {
  for (const m of mats) if (!m.isDeleted()) m.delete();   // runs even when OpenCV throws
}
```

Things that also need `.delete()`: `cv.MatVector`, **every Mat returned by `MatVector.get(i)`**, Mats from `cv.matFromArray`, the 3×3 matrix from `getPerspectiveTransform`, and `cv.CLAHE` objects. Small value types (`cv.Size`, `cv.Point`, `cv.Scalar`, `cv.TermCriteria`) are plain JS objects in OpenCV.js and need no delete.

---

## 3. Running the heavy work in a Web Worker so the page never freezes

All OpenCV work runs in **one dedicated classic Web Worker** that loads `opencv.js` once and stays alive.

### Facts from MDN "Using Web Workers"
- Create with `new Worker(url)`. Talk with `postMessage()` and `onmessage`.
- Data is **structured-cloned** (copied) by default. **Transferable objects** (`ArrayBuffer`, `ImageBitmap`, `OffscreenCanvas`…) are moved with zero copies, and *"the original is cleared and no longer usable"*.
- Workers have **no DOM**. So inside the worker you cannot use `cv.imread(imgElement)` or `cv.imshow(canvas)`: use `cv.matFromImageData` and return pixels or Blobs instead.
- `importScripts()` exists only in **classic** workers. Load `opencv.js` from a classic worker, not `{ type: 'module' }`.
- `worker.terminate()` kills the worker immediately. A runtime error fires the worker's `error` event.
- Worker scripts must be same-origin; `blob:` URLs are allowed (our gzip loader relies on this).

### Verified in Chromium 158
- `OffscreenCanvas` **is available inside the worker**, so the worker can encode the result PNG itself with `canvas.convertToBlob({ type: 'image/png' })`.
- Transferring the `ImageData` buffer works (`postMessage(msg, [imageData.data.buffer])`).

### Message protocol (recommended)

```js
// main.js
const worker = new Worker('/js/cv-worker.js');
let nextId = 1; const pending = new Map();
worker.onmessage = ({ data }) => {
  if (data.type === 'ready') return setStatus('OpenCV ready');
  if (data.type === 'fatal') return setStatus('OpenCV failed to load: ' + data.message);
  const p = pending.get(data.id); if (!p) return; pending.delete(data.id);
  data.ok ? p.resolve(data.result) : p.reject(new Error(data.error));
};
worker.onerror = (e) => setStatus('Worker crashed: ' + e.message);

function runJob(op, imageData, settings, timeoutMs = 20000) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error('Processing timed out')); restartWorker(); }, timeoutMs);
    pending.set(id, { resolve: v => (clearTimeout(timer), resolve(v)), reject: e => (clearTimeout(timer), reject(e)) });
    worker.postMessage({ id, op, settings, width: imageData.width, height: imageData.height, buf: imageData.data.buffer },
                       [imageData.data.buffer]);   // transfer, no copy
  });
}
```

```js
// cv-worker.js (classic worker)
let cvReady = loadOpenCV('/vendor/opencv-4.13.0.js.gz')         // loader from doc 01
  .then(() => postMessage({ type: 'ready' }))
  .catch(e => postMessage({ type: 'fatal', message: String(e) }));
onmessage = async ({ data }) => {
  await cvReady;
  try {
    const imageData = new ImageData(new Uint8ClampedArray(data.buf), data.width, data.height);
    const result = data.op === 'ascii' ? asciiArt(imageData, data.settings) : pixelArt(imageData, data.settings);
    postMessage({ id: data.id, ok: true, result });     // result: { pngBlob } or { text }
  } catch (err) {
    postMessage({ id: data.id, ok: false, error: cvErrorMessage(err) });  // decoder from doc 01
  }
};
```

UX rules that keep the page responsive:
- **Debounce slider input** (~150 ms), and allow only one job at a time: drop or replace queued jobs, don't stack them.
- Show "Processing…" while a job runs, and **always clear it** in both success and error paths.
- If a job exceeds the timeout, `terminate()` the worker and start a fresh one (it reloads OpenCV, ~1 s). That's the cure for a stuck worker (see doc 05).

---

## 4. Optional: a tiny custom Wasm module

`opencv.js` already *is* WebAssembly, so the requirement is met. If the grader wants Wasm visible as its own file:
- Serve it from `/wasm/*.wasm` and load it with `WebAssembly.instantiateStreaming(fetch(url), imports)`.
- MDN: *"If the response has an incorrect MIME type (instead of `application/wasm`), the promise rejects with a `TypeError`."* Set that header in `netlify.toml` (doc 04).
- A good candidate is Floyd–Steinberg dithering or the ASCII brightness-to-character mapping, benchmarked against the same loop in plain JS.

---

## Sources
- WebAssembly home: https://webassembly.org/
- MDN WebAssembly: https://developer.mozilla.org/en-US/docs/WebAssembly
- MDN WebAssembly concepts: https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts
- MDN `WebAssembly.instantiateStreaming()`: https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/instantiateStreaming_static
- MDN Using Web Workers: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers
- MDN Transferable objects: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects
- Emscripten embind memory management: https://emscripten.org/docs/porting/connecting_cpp_and_javascript/embind.html#memory-management
- Using OpenCV.js (delete note): https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html
- Basic Operations (MatVector delete note): https://docs.opencv.org/4.13.0/de/d06/tutorial_js_basic_ops.html
- Course deck: "The Browser Is the Computer — CAI 2840 Masterclass" (slides 4–7)
