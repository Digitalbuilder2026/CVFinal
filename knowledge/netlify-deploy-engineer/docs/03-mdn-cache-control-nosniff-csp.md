# HTTP headers we set: Cache-Control, X-Content-Type-Options, CSP (MDN)

**Sources:**
- MDN, `Cache-Control`: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control
- MDN, `X-Content-Type-Options`: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Content-Type-Options
- MDN, CSP `script-src`: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src

## Cache-Control directives we use
- `max-age=N`: "the response remains fresh until N seconds after the response is generated."
- `immutable`: "the response will not be updated while it's fresh." Use it with `max-age=31536000` on versioned `/vendor/*`.
- `no-cache`: "the response can be stored in caches, but the response must be validated with the origin server before each reuse." Use it on `/sw.js`, so a fixed service worker is always picked up.

## X-Content-Type-Options: nosniff
- "Request blocking: For requests with a destination of `"script"` or `"style"`, the browser blocks the response if the MIME type doesn't match an expected type."
- Our `.js`/`.css` get correct types from Netlify automatically. `nosniff` turns a wrong type into a loud failure instead of a silent guess.

## CSP script-src and WebAssembly
- MDN: without `'wasm-unsafe-eval'` in a CSP's `script-src`, "WebAssembly is blocked from loading and executing." `'unsafe-eval'` "permits both compilation (and instantiation) of WebAssembly and, for example, the use of the `eval` operation."
- **Verified in this repo:** OpenCV.js 4.13.0 fails under `'wasm-unsafe-eval'` alone, because its embind glue calls `new Function(...)`. It works with `'unsafe-eval'`. Run `node scripts/run_knowledge_examples.js csp` to repeat the test.
- Our CSP therefore is:
  `default-src 'self'; script-src 'self' blob: 'unsafe-eval'; worker-src 'self' blob:; img-src 'self' blob: data:; style-src 'self'; connect-src 'self'`
  - `blob:` in `script-src` + `worker-src`: the worker `importScripts` a blob URL of the unzipped OpenCV.
  - `style-src 'self'` has no `'unsafe-inline'`: no `<style>` blocks and no `style=""` attributes; set styles from JS with CSSOM (`el.style.setProperty`), which is allowed.
  - No inline scripts: `'self'` blocks them, so every page script is a file.
