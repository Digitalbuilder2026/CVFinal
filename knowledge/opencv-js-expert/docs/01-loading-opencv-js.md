# Loading OpenCV.js and knowing when it's ready

**Sources:**
- OpenCV, *Using OpenCV.js*: https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html
- OpenCV, *Build OpenCV.js* (single file vs `--disable_single_file`): https://docs.opencv.org/4.13.0/d4/da1/tutorial_js_setup.html
- Emscripten `Module.onRuntimeInitialized` (linked from the tutorial): https://emscripten.org/docs/api_reference/module.html#Module.onRuntimeInitialized

## What the official tutorial says
- "You can get a copy of `opencv.js` from `opencv-{VERSION_NUMBER}-docs.zip` in each release, or simply download the prebuilt script from the online documentations at `https://docs.opencv.org/{VERSION_NUMBER}/opencv.js`."
- Synchronous: `<script src="opencv.js" type="text/javascript"></script>`
- Asynchronous: `<script async src="opencv.js" onload="onOpenCvReady();" type="text/javascript"></script>`
- "Once `opencv.js` is ready, you can access OpenCV objects and functions through `cv` object. **The promise-typed `cv` object should be unwrap with `await` operator.**"
  ```js
  cv = (cv instanceof Promise) ? await cv : cv;
  ```
- The full example also sets an Emscripten hook:
  ```js
  var Module = { onRuntimeInitialized() { document.getElementById('status').innerHTML = 'OpenCV.js is ready.'; } };
  ```
- "It is a better practice to use a local web server to host the index.html."

## What we verified for 4.13.0 (docs/README.md "Facts verified hands-on")
- Right after the script runs, `cv` is a **plain object, not a Promise**, so the `instanceof Promise` branch is skipped. `cv.Mat` appears about 200–235 ms later.
- **`cv` has its own `.then`** (it is a "thenable"). `return cv` from an async function, or `resolve(cv)`, **never settles**. Always return a wrapper: `return { cv }`.
- Replacing `onRuntimeInitialized` after load was unreliable in testing. **Poll for `cv.Mat` with a timeout** instead.
- The 4.13.0 build is a single 10.96 MB file with the Wasm base64-embedded (no separate `.wasm`). It ships as `opencv-4.13.0.js.gz` (3.54 MB) and the worker gunzips it. See `knowledge/wasm-expert/examples/03-opencv-worker/cv-worker.js`.

## Ready-made loaders in this knowledge base
- Browser worker: `knowledge/wasm-expert/examples/03-opencv-worker/cv-worker.js` (`loadOpenCV`)
- Node, for self-tests: `../examples/_node-helpers.js` (`loadCv` returns `{ cv }`)
