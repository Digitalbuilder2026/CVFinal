# Agent knowledge folders

Every agent in `.claude/agents/` has its own folder here. Each agent file has a **Before you answer** section that tells it to read its whole folder first and to prefer it over memory.

```
knowledge/<agent-name>/
  docs/       reference notes taken from the official documentation, each with its source link
  examples/   two or three small, correct worked examples that show what good looks like
```

| Agent | Main sources in `docs/` | Examples |
|---|---|---|
| `opencv-js-expert` | docs.opencv.org 4.13.0 (loading, Mat/delete, RGBA, Canny, contours, perspective warp, adaptive threshold) | Canny + contours, perspective warp, adaptive threshold + ASCII (Node self-tests) |
| `wasm-expert` | webassembly.org, MDN (WebAssembly concepts, instantiateStreaming + `application/wasm`, Memory, Web Workers, DecompressionStream, CSP) | streaming instantiation, memory.grow, the OpenCV worker + client |
| `indexeddb-expert` | MDN (open, onupgradeneeded, versions, transactions, stores, indexes, Blobs, quotas, onblocked), Chrome DevTools IndexedDB | open/upgrade, Blob save in one transaction, blocked upgrade |
| `frontend-engineer` | MDN (createImageBitmap, OffscreenCanvas, postMessage/transfer, range/output, status role, image-rendering, modules) | upload → downscale → transfer, debounced slider |
| `netlify-deploy-engineer` | Netlify Docs (headers, netlify.toml, caching, limits, continuous deployment), MDN (Cache-Control, CSP, service workers) | netlify.toml, offline service worker, asset-size check |
| `qa-test-engineer` | playwright.dev (library, offline, downloads, accessibility) | smoke test, IndexedDB persists after reload, offline after first visit |
| `ui-designer-apple-liquid-glass` | Apple HIG (Materials/Liquid Glass, Color, Dark Mode, Typography, Layout, Motion), MDN backdrop-filter | tokens.css, contrast-checked glass panel, segmented-control spec |
| `ux-designer-apple-hig` | Apple HIG (Accessibility, Writing, Feedback, Alerts, Loading, Controls), MDN status role | upload→export flow, states + microcopy, accessibility review |
| `orchestrator` | Claude Code docs (subagents, parallel/background, skills preload), git push, Netlify deploys | parallel build dispatch, routing a HANDOFF with a contract change, phase-gate decision |
| `meta-agent` | Claude Code docs (subagent and skill formats, `claude plugin validate`) | subagent file, skill file, retro changelog entry (+ validator) |

## Verified findings (from running the examples)
- **CSP:** OpenCV.js 4.13 needs `script-src 'self' blob: 'unsafe-eval'`. `'wasm-unsafe-eval'` alone is not enough, because its embind glue calls `new Function(...)`. `script-src 'self'` also blocks inline `<script>`, so put page JS in files.
- **Glass contrast:** glass at 55–62% opacity fails WCAG AA over dark artwork. Use 0.78 (light) / 0.82 (dark), with the text and accent tokens in `ui-designer-apple-liquid-glass/examples/01-tokens.css`.
- **IndexedDB:** an `await` on other work inside a transaction ends it (`TransactionInactiveError`).
- **OpenCV.js:** never resolve a Promise with `cv` itself; return `{ cv }`.

## Run every example
```bash
OPENCV_JS=/path/to/opencv.js OPENCV_GZ=/path/to/opencv-4.13.0.js.gz node scripts/run_knowledge_examples.js
```
Add a filter word to run a subset, e.g. `... run_knowledge_examples.js csp`. Needs Node 18+, Playwright with Chromium and python3. `opencv.js` 4.13.0 comes from the official `opencv-4.13.0-docs.zip` (`js/bin/opencv.js`).
