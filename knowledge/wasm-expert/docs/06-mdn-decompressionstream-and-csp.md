# DecompressionStream and CSP for WebAssembly (MDN) + what OpenCV.js 4.13 really needs

**Sources:**
- MDN, `DecompressionStream`: https://developer.mozilla.org/en-US/docs/Web/API/DecompressionStream
- MDN, CSP `script-src` (`'wasm-unsafe-eval'`, `'unsafe-eval'`): https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src

## DecompressionStream
- "decompresses a stream of data. It implements the same shape as a TransformStream, allowing it to be used in ReadableStream.pipeThrough()." It is available in workers.
- MDN example: `const ds = new DecompressionStream("gzip"); const decompressedStream = blob.stream().pipeThrough(ds);`
- We use it to unpack `opencv-4.13.0.js.gz` (3.54 MB) in the worker, because the raw 10.96 MB file is over Netlify's 10 MB per-file guidance.

## CSP and WebAssembly
- "The `'wasm-unsafe-eval'` source expression controls WebAssembly execution. If a page has a CSP header and `'wasm-unsafe-eval'` isn't specified in the `script-src` directive, WebAssembly is blocked from loading and executing on the page."
- "The `'wasm-unsafe-eval'` source expression is more specific than `'unsafe-eval'` which permits both compilation (and instantiation) of WebAssembly and, for example, the use of the `eval` operation in JavaScript."

## Verified for OpenCV.js 4.13.0 (Chromium, `scripts/run_knowledge_examples.js csp`)
- With `script-src 'self' blob: 'wasm-unsafe-eval'`, the worker posts `fatal` and the UI shows "OpenCV: failed". The `opencv.js` embind glue builds functions with `new Function(...)` (found in the file), which is string evaluation.
- With `script-src 'self' blob: 'unsafe-eval'`, OpenCV loads and jobs run.
- **So a CSP for this app must allow `'unsafe-eval'`**, which also covers Wasm, plus `blob:` for `importScripts(blobUrl)` and `worker-src 'self' blob:`.
- Page scripts must be files, not inline `<script>`, because `script-src 'self'` blocks inline code. That's why example 03 uses `main.js`.
