# Web Workers, importScripts and transferable objects (MDN)

**Sources:**
- MDN, *Using Web Workers*: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers
- MDN, `Worker.postMessage()`: https://developer.mozilla.org/en-US/docs/Web/API/Worker/postMessage
- MDN, *Transferable objects*: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects
- MDN, `WorkerGlobalScope.importScripts()`: https://developer.mozilla.org/en-US/docs/Web/API/WorkerGlobalScope/importScripts

## Workers
- A dedicated worker "is only accessible from the script that first spawned it."
- "you can't directly manipulate the DOM from inside a worker." Data storage like IndexedDB is available. So `cv.imread`/`cv.imshow` are out; `matFromImageData` and `OffscreenCanvas` are in.
- Messages: `worker.postMessage(msg)` ↔ `onmessage`. Data is copied with structured clone unless transferred.
- Errors: "When a runtime error occurs in the worker, its `onerror` event handler is called."
- `myWorker.terminate()` stops the worker immediately. We use it to recover from a hung job; it also frees the worker's Wasm heap.

## importScripts (classic workers only)
- "Worker threads have access to a global function, `importScripts()`, which lets them import scripts."
- "If the script can't be loaded, `NETWORK_ERROR` is thrown, and subsequent code will not be executed."
- "This is done synchronously; `importScripts()` does not return until all the scripts have been loaded and executed."
- Our loader passes it a **blob URL** of the gunzipped `opencv.js`. That's why the worker is classic (`new Worker(url)` without `type: 'module'`).

## Transferables
- "Following a transfer, the original object is no longer usable."
- "when an ArrayBuffer is transferred between threads, the memory resource that it points to is *literally* moved between contexts in a fast and efficient zero-copy operation."
- "transferred resources have to be attached to the data object." The transfer list only says how to send them:
  `worker.postMessage({ buf }, [buf])`.
- Verified in `../examples/03-opencv-worker`: after sending, `imageData.data.length === 0` on the page.
