# WebAssembly key concepts (MDN)

**Source:** MDN, *WebAssembly concepts*: https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts

The four concepts "are reflected 1:1 in the WebAssembly JavaScript API":
- **Module**: "a WebAssembly binary that has been compiled by the browser into executable machine code. A Module is stateless and thus, like a Blob, can be explicitly shared between windows and workers (via `postMessage()`)."
- **Memory**: "A growable buffer that contains the linear array of bytes read and written by WebAssembly's low-level memory access instructions."
- **Table**: "A growable array of references (e.g., to functions) that could not otherwise be stored as raw bytes in Memory."
- **Instance**: "A Module paired with all the state it uses at runtime including Memories, Tables, and imported values."

Also from the page:
- "Given a WebAssembly instance, JavaScript code can synchronously call its exports, which are exposed as normal JavaScript functions."
- "JavaScript developers could even think of WebAssembly as just a JavaScript feature for efficiently generating high-performance functions."

## Mapping to OpenCV.js
| Concept | In OpenCV.js |
|---|---|
| Module | the compiled OpenCV binary inside `opencv.js` |
| Instance | the `cv` runtime once `cv.Mat` exists |
| Memory | the Emscripten heap (`cv.HEAPU8`, 128 MB initial, max 1024 MB, measured). Every `cv.Mat` lives here. |
| Exports | `cv.Canny`, `cv.resize`, … (embind wrappers around exported functions) |
