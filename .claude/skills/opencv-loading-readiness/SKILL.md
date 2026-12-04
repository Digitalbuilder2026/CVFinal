---
name: opencv-loading-readiness
description: "The verified way to load opencv-4.13.0.js.gz in a classic worker (DecompressionStream, blob URL, importScripts), detect readiness by polling cv.Mat with a timeout, and decode numeric OpenCV errors. Use when touching OpenCV loading or error handling."
metadata:
  roster-id: "S15"
  owner: "wasm-expert"
  used-by: "opencv-js-expert, wasm-expert"
---
# OpenCV.js loading & readiness (verified 3/3 runs, ~0.8 s)

```js
async function loadOpenCV(url, timeoutMs = 60000) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
  let buf = new Uint8Array(await res.arrayBuffer());
  if (buf[0] === 0x1f && buf[1] === 0x8b) {
    buf = new Uint8Array(await new Response(
      new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  const blobUrl = URL.createObjectURL(new Blob([buf], { type: 'text/javascript' }));
  importScripts(blobUrl);
  if (self.cv instanceof Promise) self.cv = await self.cv;
  const start = Date.now();
  while (!(self.cv && self.cv.Mat)) {
    if (Date.now() - start > timeoutMs) throw new Error('OpenCV runtime did not initialize in time');
    await new Promise(r => setTimeout(r, 50));
  }
  URL.revokeObjectURL(blobUrl);
  return { cv: self.cv };          // NEVER return/resolve `cv` itself: it is a thenable and hangs
}

function cvErrorMessage(err) {    // OpenCV throws plain numbers
  if (typeof err === 'number' && self.cv?.exceptionFromPtr) return cv.exceptionFromPtr(err).msg;
  return err?.message ?? String(err);
}
```

Don't:
- replace `cv.onRuntimeInitialized` (unreliable; hung in testing);
- rely on `Module.onRuntimeInitialized`;
- load OpenCV on the main thread.

On failure, post `{ type: 'fatal', message }` so the UI shows an error instead of spinning.
