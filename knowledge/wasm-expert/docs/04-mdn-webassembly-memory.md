# WebAssembly.Memory (MDN)

**Source:** MDN, `WebAssembly.Memory`: https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/Memory

- "a resizable ArrayBuffer or SharedArrayBuffer that holds raw bytes of memory accessed by a WebAssembly.Instance."
- "Both WebAssembly and JavaScript can create Memory objects." Memory can be exported from a module or imported into it.
- `Memory.prototype.buffer` "Returns the buffer contained in the memory."
- `Memory.prototype.grow()` "Increases the size of the memory instance by a specified number of WebAssembly pages (each one is 64KiB in size). **Detaches the previous buffer.**"
- "WebAssembly memory is always in little-endian format, regardless of the platform it's run on. Therefore, for portability, you should read and write multi-byte values in JavaScript using DataView."
- Example from MDN: `new WebAssembly.Memory({ initial: 10, maximum: 100 })` is "an initial size of 10 pages (640KiB), and a maximum size of 100 pages (6.4MiB)."

## Consequences for OpenCV.js (verified in `../examples/02-memory-grow.js`)
- After `grow()`, the old `ArrayBuffer` has length 0, and typed arrays built on it are empty. **Re-create views after any call that might allocate.** In OpenCV terms, read `mat.data` right away and copy it out; don't cache `cv.HEAPU8` views.
- Growing past `maximum` throws `RangeError`. OpenCV.js 4.13's heap maximum is 1024 MB (measured), so downscale inputs to ≤ 2048 px and delete every Mat.
- Leak check: `cv.HEAPU8.length` must be the same before and after 50 jobs (`../examples/03-opencv-worker` checks this).
