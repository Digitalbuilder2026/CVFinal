---
name: modern-javascript
description: "Modern browser JavaScript conventions for this no-build static app (ES2020+, async/await, small ES modules on the page, classic script for the worker). Use when writing any JS."
metadata:
  roster-id: "S8"
  owner: "wasm-expert"
  used-by: "opencv-js-expert, wasm-expert, indexeddb-expert, frontend-engineer"
---
# Modern JavaScript (no build step)

- Target current Chrome, Edge, Firefox and Safari. Use ES2020+ (`?.`, `??`, `async/await`, private fields if useful). No transpiler, no bundler, no npm runtime dependencies.
- **Page code:** `<script type="module">` with small modules (`js/main.js`, `js/db.js`, `js/worker-client.js`, `js/ui.js`).
- **Worker:** `js/cv-worker.js` must be a **classic** worker (`new Worker(url)`, no `type: 'module'`), because it needs `importScripts`.
- Use relative or root-relative paths only (`/vendor/...`), never absolute URLs to other hosts.
- Every `await` that can stall has a timeout (see skill `no-hang-error-handling`).
- **Never `return` or `resolve()` the OpenCV `cv` object itself**: it is a thenable, and the Promise hangs forever. Return `{ cv }` instead.
- No global state except one `app` object in `main.js`. Use `const` by default. Use JSDoc comments on exported functions.
