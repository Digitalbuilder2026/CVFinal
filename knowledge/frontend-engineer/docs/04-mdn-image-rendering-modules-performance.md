# Small but important: image-rendering, JS modules, performance.now (MDN)

**Sources:**
- MDN, `image-rendering`: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/image-rendering
- MDN, *JavaScript modules*: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules
- MDN, `performance.now()`: https://developer.mozilla.org/en-US/docs/Web/API/Performance/now

## image-rendering: pixelated
- The property "sets an image scaling algorithm." With `pixelated`, "The image is scaled with the 'nearest neighbor' or similar algorithm to the nearest integer multiple of the original image size, then uses smooth interpolation to bring the image to the final desired size. This is intended to preserve a 'pixelated' look."
- Put it on every pixel-art `<img>` and `<canvas>`; otherwise the browser blurs the blocks when it scales them. Verified as the computed style in example 01.

## ES modules on the page
- Modules "are automatically in strict mode, and you can only use import and export statements in modules." They "are executed in their own scope, not in the global scope."
- Load them with `<script type="module" src="js/main.js">`. They need an HTTP server, not `file://`.
- **Keep scripts in files, not inline.** The site's CSP (`script-src 'self' …`) blocks inline `<script>`. This was verified in the Netlify engineer's CSP test.
- The OpenCV worker is a **classic** script (it needs `importScripts`); page code is modules.

## performance.now()
- "returns a high resolution timestamp in milliseconds." In a worker, it counts from "the time when the worker is run."
- "Unlike Date.now, the timestamps returned by performance.now() are not limited to one-millisecond resolution." They are coarsened for security, which is fine for showing "42 ms".
- Show both the worker's own time and the page's round trip: "Done: worker 39 ms · total 85 ms".
