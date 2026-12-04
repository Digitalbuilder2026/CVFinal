---
name: static-site-constraints
description: "Constraints of a browser-only static site on Netlify: no server, no secrets or API keys, no build step, everything served from /public with relative paths. Use when making any architecture or dependency decision."
metadata:
  roster-id: "S27"
  owner: "orchestrator"
  used-by: "orchestrator, opencv-js-expert, wasm-expert, indexeddb-expert, frontend-engineer, qa-test-engineer, netlify-deploy-engineer"
---
# Static-site constraints

- **No server code**: no Netlify Functions, Edge Functions, databases, or APIs. All processing happens in the browser.
- **No secrets or API keys** anywhere in the repo or the page. Nothing to hide, because nothing calls out.
- **No build step**: Netlify `command = ""`, `publish = "public"`. Files are deployed as written.
- **No runtime third-party requests**: OpenCV is self-hosted at `/vendor/opencv-4.13.0.js.gz`; system fonts only; no CDN scripts, no analytics.
- Paths are root-relative (`/js/...`, `/vendor/...`) and case-sensitive (Netlify's file system is case-sensitive).
- Keep each deployed file **under 10 MB** (Netlify guidance).
- User data never leaves the device (privacy is a feature, so say so in the UI).
- Anything that seems to need a server is out of scope. Raise it with the orchestrator.
