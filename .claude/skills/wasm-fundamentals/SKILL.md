---
name: wasm-fundamentals
description: "WebAssembly fundamentals as they apply to OpenCV.js (linear memory, Module/Instance, Emscripten single-file build, instantiateStreaming and application/wasm). Use when reasoning about Wasm loading or performance."
metadata:
  roster-id: "S13"
  owner: "wasm-expert"
  used-by: "opencv-js-expert, wasm-expert"
---
# WebAssembly fundamentals

Reference: `docs/02-webassembly-memory-and-web-workers.md`.

- Wasm is *"a binary instruction format for a stack-based virtual machine"*: fast, compact, sandboxed, and designed to work alongside JavaScript.
- Concepts:
  - **Module**: compiled code.
  - **Instance**: a module plus its state.
  - **Memory**: a growable linear byte array.
  - **Table**: function references.
- OpenCV.js 4.13 is Emscripten output. The `.wasm` is **base64-embedded in `opencv.js`** (single file), so no separate `.wasm` file is served and no `application/wasm` header is needed for it.
- `cv.Mat` pixels live in the Wasm heap (`cv.HEAPU8`). `mat.data*` are views into it; read them immediately, because they can be invalidated when memory grows.
- The heap starts at 128 MB and is capped at **1024 MB** (verified).
- Any *custom* `.wasm` must be served with `Content-Type: application/wasm`; otherwise `WebAssembly.instantiateStreaming` rejects with a `TypeError`.
- Measure the whole pipeline, including copies in and out (course deck: "Measure the pipeline, not the slogan").
