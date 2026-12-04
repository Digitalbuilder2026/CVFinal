---
name: read-project-docs
description: "Reads and applies this project's research docs and fixed decisions before any design, code, test or deploy work on the Pixel Art & ASCII Art Studio. Use at the start of every task."
metadata:
  roster-id: "S1"
  owner: "orchestrator"
  used-by: "orchestrator, meta-agent, opencv-js-expert, wasm-expert, indexeddb-expert, ui-designer-apple-liquid-glass, ux-designer-apple-hig, frontend-engineer, qa-test-engineer, netlify-deploy-engineer"
---
# Read & apply the project docs

Before starting any task, read in this order:
1. `docs/README.md`: the **Decisions the build team must follow** and the verified-facts table.
2. The topic doc for your role:
   - `docs/01-opencv-js-functions-and-loading.md`: OpenCV.js
   - `docs/02-webassembly-memory-and-web-workers.md`: WebAssembly and workers
   - `docs/03-indexeddb-storage.md`: IndexedDB
   - `docs/04-netlify-deployment.md`: Netlify
   - `docs/05-troubleshooting-hangs-and-devtools.md`: hangs and DevTools
3. `docs/expert-roster.md`: who owns what, and the shared contracts (§4).

Rules:
- The README decisions are fixed. If a task conflicts with one, stop and report the conflict to the orchestrator instead of working around it.
- Prefer facts marked "verified" in the docs over memory or general web knowledge.
- Quote the doc and section when you justify a choice in a hand-off.
