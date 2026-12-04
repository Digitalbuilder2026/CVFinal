# Example 01: launching the Build phase in parallel (one message, four Agent calls)

**When:** design is signed off (`docs/design/ux-spec.md`, `docs/design/ui-spec.md`, `public/css/tokens.css` exist).
**Why parallel:** these four tasks touch different files, and each depends only on contracts that already exist (the worker protocol in skill `web-workers`, the DB API in skill `indexeddb`).
**Why not frontend-engineer yet:** it needs `worker-client.js` and `db.js` to exist first, so it runs after.

The orchestrator sends ONE message containing these four Agent tool calls (background):

---
**Agent → wasm-expert**
```
TASK: Build the OpenCV worker and its page-side client.
OWNER: wasm-expert
INPUTS: knowledge/wasm-expert/ (read all), docs/02, skill web-workers (contract), skill opencv-loading-readiness
OUTPUT: public/js/cv-worker.js, public/js/worker-client.js
CONTRACT: worker message protocol exactly as in skill web-workers. No changes without orchestrator approval.
DONE WHEN: ready/fatal messages work; 20 s job timeout restarts the worker; heap stable over 50 jobs
           (same checks as knowledge/wasm-expert/examples/03-opencv-worker); pipelines loaded via importScripts('pipelines/*.js').
OUT OF SCOPE: pipelines/*.js (opencv-js-expert), any UI file.
```
**Agent → opencv-js-expert**
```
TASK: Implement pixel, ascii and autocrop pipelines as pure functions.
OWNER: opencv-js-expert
INPUTS: knowledge/opencv-js-expert/ (read all), docs/01, skill pixel-ascii-algorithms
OUTPUT: public/js/pipelines/pixel.js, ascii.js, autocrop.js  (signature: (cv, imageData, settings) -> {pngRgba|text, ms, width, height})
CONTRACT: return plain data only, never a Mat; every Mat deleted in finally.
DONE WHEN: Node self-tests like knowledge/opencv-js-expert/examples/*.js pass on 3 synthetic images; HEAPU8 unchanged across 30 runs.
OUT OF SCOPE: cv-worker.js (wasm-expert) — hand over the function names in your HANDOFF.
```
**Agent → indexeddb-expert**
```
TASK: Build the storage module.
OWNER: indexeddb-expert
INPUTS: knowledge/indexeddb-expert/ (read all), docs/03, skills indexeddb + browser-storage-limits
OUTPUT: public/js/db.js exporting openDB, saveProject, addRender, listProjects, getProject, listRenders,
        deleteProject, getSettings, putSettings, exportAll, resetAll
CONTRACT: API names above are the contract for frontend-engineer.
DONE WHEN: all checks in knowledge/indexeddb-expert/examples/test-page.html pass against db.js (adapt the page into tests/).
OUT OF SCOPE: UI text (send DevTools help copy to the orchestrator).
```
**Agent → netlify-deploy-engineer**
```
TASK: Hosting config and vendor file.
OWNER: netlify-deploy-engineer
INPUTS: knowledge/netlify-deploy-engineer/ (read all), docs/04
OUTPUT: netlify.toml, public/vendor/opencv-4.13.0.js.gz (+ .sha256), public/sw.js (precache list incl. the .gz)
CONTRACT: CSP must include script-src 'self' blob: 'unsafe-eval' (verified requirement for OpenCV.js 4.13).
DONE WHEN: TOML parses; 03-check-asset-sizes.sh public → OK; sha256 recorded.
OUT OF SCOPE: sw.js registration (frontend-engineer).
```
---

**After all four HANDOFFs arrive:** check each for `CONTRACT CHANGES: none`. Then brief `frontend-engineer`, including the exact exported names from the db.js HANDOFF and the `client.run(op, imageData, settings)` signature from the wasm HANDOFF.
