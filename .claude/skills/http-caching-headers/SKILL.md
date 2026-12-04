---
name: http-caching-headers
description: "HTTP caching and security headers for the Netlify site (immutable for versioned /vendor, default revalidation for app code, no-cache for sw.js, nosniff, application/wasm for custom wasm). Use when editing netlify.toml headers or debugging stale files."
metadata:
  roster-id: "S32"
  owner: "netlify-deploy-engineer"
  used-by: "wasm-expert, netlify-deploy-engineer"
---
# HTTP caching & headers

Netlify's default for static files:
```
Cache-Control: public, max-age=0, must-revalidate
```
The browser revalidates on every visit; the CDN keeps the file until the next deploy.

```toml
[[headers]]
  for = "/vendor/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"   # version is in the filename
[[headers]]
  for = "/sw.js"
  [headers.values]
    Cache-Control = "no-cache"
[[headers]]
  for = "/*"
  [headers.values]
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "no-referrer"
    Content-Security-Policy = "default-src 'self'; img-src 'self' blob: data:; worker-src 'self' blob:; script-src 'self' blob: 'unsafe-eval'; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
[[headers]]
  for = "/*.wasm"
  [headers.values]
    Content-Type = "application/wasm"   # only if a custom .wasm is added; shipped pattern
```

Rules:
- `style-src 'self'` only: no `<style>` blocks and no `style=""` attributes. Set styles from JS with CSSOM (`el.style.setProperty(...)`), which the CSP allows.
- The `.wasm` rule uses `/*.wasm` (Netlify docs: "Wildcards (*) can be used at any place inside of a path segment"), covering root-level files; add a rule per subfolder. Not `/wasm/*`. OpenCV.js embeds its Wasm, so the rule matches nothing today.
- Use long `max-age` **only** for files with the version in their name. A new OpenCV version gets a new filename.
- `Content-Encoding` can't be set via Netlify custom headers. That's why we gunzip in the browser.
- The CSP must allow `blob:` (worker and `importScripts` of the blob URL) and `'unsafe-eval'`. `'wasm-unsafe-eval'` alone is **not** enough: OpenCV.js 4.13's embind glue calls `new Function(...)`, so the worker fails to start (verified: `node scripts/run_knowledge_examples.js csp`).
- `script-src 'self'` blocks inline `<script>` blocks: put all page JS in files.
