---
name: acceptance-testing
description: "Acceptance tests mapped to the course brief and README checklist (3 photos, change a threshold, save, reload, offline, measure speed, export). Use when verifying a phase or the release."
metadata:
  roster-id: "S28"
  owner: "qa-test-engineer"
  used-by: "orchestrator, ux-designer-apple-hig, qa-test-engineer"
---
# Acceptance testing against the course brief

Each item needs evidence: a Playwright test name, or a screenshot path in `tests/artifacts/`.

| # | Check | How |
|---|---|---|
| A1 | 3 different photos → pixel art + ASCII | `tests/fixtures/` has 3 images (portrait, landscape, high-contrast) |
| A2 | Change a threshold/slider → re-render, page stays responsive | Drag a slider 10×; the main thread is never blocked > 200 ms |
| A3 | Save → reload → project and render history still there | Reload the page, then check the gallery count and the IndexedDB contents |
| A4 | Speed shown in ms | The timing element is visible after each run |
| A5 | Export PNG / TXT | Download event fires; file size > 0 |
| A6 | Offline after first visit (if the service worker is built) | `context.setOffline(true)` → reload → convert works |
| A7 | Netlify: `.gz` 200, < 10 MB, correct cache header | Post-deploy smoke test |
| A8 | DevTools shows `pixel-ascii-studio` with 3 stores | `indexedDB.databases()` plus a store-name check |
| A9 | Memory stable after 50 changes | `cv.HEAPU8.length` doesn't keep growing |
| A10 | "Edges: question them": the README notes where the pipeline fails (busy photos, low light) | Docs review |
