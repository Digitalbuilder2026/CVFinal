# Loading Wasm: instantiateStreaming and the application/wasm MIME type (MDN)

**Sources:**
- MDN, `WebAssembly.instantiateStreaming()`: https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/instantiateStreaming_static
- MDN, *Loading and running WebAssembly code*: https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Loading_and_running
- MDN, *Common media types* (`.wasm` → `application/wasm`): https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/MIME_types/Common_types

## instantiateStreaming
- "compiles and instantiates a WebAssembly module directly from a streamed underlying source. This is the most efficient, optimized way to load Wasm code."
- Syntax: `WebAssembly.instantiateStreaming(source, importObject?, compileOptions?)`. `source` is "A Response object or a promise that will fulfill with one."
- Returns a Promise of `{ module, instance }`. The `module` "can be instantiated again or shared via postMessage()."
- **MIME rule:** "If the response has an incorrect MIME type (instead of `application/wasm`), the promise rejects with a TypeError." "For this to work, `.wasm` files should be returned with an `application/wasm` MIME type by the server."
- **CSP:** "Webpages that have strict Content Security Policy (CSP) might block WebAssembly from compiling and executing modules." See `06-…csp…`.
- An import mismatch throws `WebAssembly.LinkError`.

## The older path (works with any MIME type)
```js
fetch("module.wasm")
  .then((response) => response.arrayBuffer())
  .then((bytes) => WebAssembly.instantiate(bytes, importObject))
```
MDN: `instantiate()` "doesn't work on the direct stream", so it needs this extra step.

## Applied
- OpenCV.js 4.13.0 embeds its Wasm in the JS file, so **no `.wasm` is served and no MIME header is needed for OpenCV**.
- Any custom `.wasm` we add gets `Content-Type = "application/wasm"` in `netlify.toml` through the rule `for = "/*.wasm"` (shipped choice; Netlify docs: "Wildcards (*) can be used at any place inside of a path segment"). It covers root-level files; add a rule per subfolder. A `/wasm/*` folder rule also works but is not what we ship.
- `../examples/01-instantiate-streaming/` proves both halves:
  - served correctly → `via=streaming`;
  - served as `application/octet-stream` → TypeError → fallback `via=arrayBuffer`, plus a console warning naming the MIME type.
