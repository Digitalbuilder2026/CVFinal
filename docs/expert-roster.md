# Expert Roster: Pixel Art & ASCII Art Studio

**Project decision (fixed):** everything runs in the browser and is deployed on **Netlify as a static site**. There are **no servers, no backend code and no API keys**.

| Technology | Job in the app |
|---|---|
| **OpenCV.js** | Does the computer vision |
| **WebAssembly** | Makes it fast; runs inside a **Web Worker** |
| **IndexedDB** | Keeps the scan library: projects, settings and render history |

This roster lists every agent needed to **design, build, test and deploy** the app, and the skills each one needs. Background research for every role is in this `docs/` folder. Start at [README.md](README.md).

---

## 1. The team at a glance

Each agent's first name, personality and model (`opus`, `sonnet` or `haiku`) are in [agent-brains.md](agent-brains.md).

| # | Agent (slug) | Persona | Required? | Phase(s) | Primary research doc |
|---|---|---|---|---|---|
| 1 | `orchestrator` | — | **Required** | All | [README.md](README.md) |
| 2 | `meta-agent` | — | **Required by brief** | Setup, retros | This file |
| 3 | `opencv-js-expert` | — | **Required** | Build, test | [01](01-opencv-js-functions-and-loading.md) |
| 4 | `wasm-expert` | — | **Required** | Build, test | [02](02-webassembly-memory-and-web-workers.md) |
| 5 | `indexeddb-expert` | — | **Required** | Build, test | [03](03-indexeddb-storage.md) |
| 6 | `ui-designer-apple-liquid-glass` | **Sable** | **Required by brief** | Design, build review | — |
| 7 | `ux-designer-apple-hig` | **Wren** | **Required by brief** | Design, test review | [05](05-troubleshooting-hangs-and-devtools.md) (error/help states) |
| 8 | `frontend-engineer` | — | Needed | Build | README "Decisions" |
| 9 | `qa-test-engineer` | — | Needed | Test | [05](05-troubleshooting-hangs-and-devtools.md) |
| 10 | `netlify-deploy-engineer` | — | Needed | Build (config), deploy | [04](04-netlify-deployment.md) |

**Ten agents in total.** Seven are required by the brief. The other three (8–10) are the minimum a browser-only static app needs: someone to wire the page together, someone to prove it works, and someone to ship it.

### Roles deliberately left out (they don't apply to a static, browser-only app)

| Role | Why it isn't needed |
|---|---|
| Backend / API engineer | No server code, no API endpoints, no serverless functions |
| Database administrator (SQL/cloud) | IndexedDB lives in the user's browser and is covered by `indexeddb-expert` |
| Auth / security-keys engineer | No logins, no API keys, no secrets to manage. Basic security headers (CSP, nosniff) are a small task for `netlify-deploy-engineer` |
| Cloud / infrastructure / SRE | Netlify's CDN handles hosting, HTTPS and scaling; nothing to provision |
| ML / model-training engineer | OpenCV.js uses classic CV (resize, k-means, Canny, contours); no models to train or host |
| Mobile app developer | It's a web page; Wren and Sable cover responsive layout for phones |

---

## 2. Roles: one-line job, then skills

Skill IDs (S1–S34) are defined in **§3 Skills matrix**, which shows which agents share each skill.

### 1. `orchestrator`: Project Lead
**Job:** Runs the team: breaks the work into tasks, assigns them, enforces the decisions in `README.md`, merges the work, and decides when each phase is done.
**Skills:** S1, S2, S3, S4, S5, S6, S7, S27, S28, S30, S31

### 2. `meta-agent`: Team Architect
**Job:** Writes, tunes and audits the other agents' definitions (prompts, tool access, hand-off rules), and fixes them when a run goes off track.
**Skills:** S1, S2, S3, S4, S5, S29, S30

### 3. `opencv-js-expert`: Computer Vision Engineer
**Job:** Builds the image pipelines with OpenCV.js 4.13: pixel art (downscale, k-means palette, nearest-neighbour upscale, edge outlines), ASCII art (grayscale, brightness → characters), and the optional auto-crop/straighten step.
**Skills:** S1, S2, S8, S9, S10, S11, S12, S13, S14, S15, S16, S26, S27, S30

### 4. `wasm-expert`: WebAssembly & Performance Engineer
**Job:** Owns the Web Worker: loads the gzipped `opencv.js`, detects readiness safely, manages the Wasm heap and Mat cleanup, defines the worker message protocol, and measures and displays processing speed.
**Skills:** S1, S2, S8, S9, S10, S11, S12, S13, S14, S15, S16, S17, S26, S27, S30, S32, S33

### 5. `indexeddb-expert`: Storage Engineer
**Job:** Builds the scan library in IndexedDB: schema (`projects`, `renders`, `settings`), Blob storage, versioned upgrades, safe transactions, quota checks, export/import and "Reset app data".
**Skills:** S1, S2, S8, S10, S16, S18, S19, S20, S26, S27, S30

### 6. `ui-designer-apple-liquid-glass`: **Sable**, Visual UI Designer
**Job:** Designs the look: an Apple-style "Liquid Glass" interface (translucent layered panels, depth, soft motion, SF-style type, light/dark) that makes the before/after art the hero, delivered as CSS design tokens and component specs.
**Skills:** S1, S3, S21, S22, S23, S24, S25, S30

### 7. `ux-designer-apple-hig`: **Wren**, UX Designer
**Job:** Designs how it works, following Apple's Human Interface Guidelines: the flow (upload → choose style → tune → save → gallery → export), controls, loading/empty/error states, help text, and accessibility.
**Skills:** S1, S3, S6, S21, S22, S23, S25, S28, S30

### 8. `frontend-engineer`: Front-End Integrator
**Job:** Turns Sable's and Wren's designs into plain HTML/CSS/JavaScript (no framework, no build step) and wires the UI to the worker and the IndexedDB module.
**Skills:** S1, S2, S8, S10, S16, S17, S21, S22, S23, S24, S26, S27, S30, S34

### 9. `qa-test-engineer`: Quality & Test Engineer
**Job:** Proves the app works: automated Playwright tests in headless Chromium for conversion, save/reload, offline, memory stability and all 10 hang scenarios in doc 05, plus the acceptance checklist in the README.
**Skills:** S1, S2, S7, S10, S11, S16, S18, S19, S20, S25, S26, S27, S28, S30, S33, S34

### 10. `netlify-deploy-engineer`: Deployment & Offline Engineer
**Job:** Ships the static site: `netlify.toml`, caching and security headers, the gzipped OpenCV asset under 10 MB, the optional service worker for offline use, GitHub → Netlify continuous deployment, and post-deploy checks.
**Skills:** S1, S2, S7, S10, S16, S19, S20, S26, S27, S30, S31, S32, S33, S34

---

## 3. Skills matrix: who shares each skill

Legend: **●** = owner (accountable for this skill and reviews others' use of it) · **○** = uses/shares the skill

Agent columns: **Orc** = orchestrator · **Meta** = meta-agent · **CV** = opencv-js-expert · **Wasm** = wasm-expert · **IDB** = indexeddb-expert · **Sable** = ui-designer-apple-liquid-glass · **Wren** = ux-designer-apple-hig · **FE** = frontend-engineer · **QA** = qa-test-engineer · **Ops** = netlify-deploy-engineer

### A. Team and project skills

| ID | Skill | Orc | Meta | CV | Wasm | IDB | Sable | Wren | FE | QA | Ops | # agents |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| S1 | **Read & apply the project docs** (README decisions, docs 01–05) | ● | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | 10 |
| S2 | **Git & GitHub workflow** (branches, commits, pushing to `main` only when the orchestrator approves) | ● | ○ | ○ | ○ | ○ | | | ○ | ○ | ○ | 8 |
| S3 | **Task breakdown & hand-off writing** (clear inputs, outputs and "done" criteria) | ● | ○ | | | | ○ | ○ | | | | 4 |
| S4 | **Agent orchestration** (spawning sub-agents, sequencing, parallel work) | ● | ○ | | | | | | | | | 2 |
| S5 | **Prompt & agent-definition engineering** (role prompts, tool permissions, guardrails) | ○ | ● | | | | | | | | | 2 |
| S6 | **Scope control** (keep it to what fits one 5-hour session; cut nice-to-haves) | ● | | | | | | ○ | | | | 2 |
| S7 | **Release gating** (acceptance checklist, go/no-go to deploy) | ● | | | | | | | | ○ | ○ | 3 |

### B. Engineering skills

| ID | Skill | Orc | Meta | CV | Wasm | IDB | Sable | Wren | FE | QA | Ops | # agents |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| S8 | **Modern JavaScript** (ES2020+, async/await, Promises, modules) | | | ○ | ● | ○ | | | ○ | | | 4 |
| S9 | **OpenCV.js API** (Mat types, RGBA order, `imread`/`matFromImageData`, `cvtColor`, `resize`, `GaussianBlur`, `Canny`, `kmeans`, `findContours`, `approxPolyDP`, `getPerspectiveTransform`, `warpPerspective`, `adaptiveThreshold`, `imshow`) | | | ● | ○ | | | | | | | 2 |
| S10 | **Canvas & image data** (`ImageData`, `OffscreenCanvas`, `convertToBlob`, `createImageBitmap`, downscaling uploads) | | | ○ | ○ | ○ | | | ● | ○ | ○ | 6 |
| S11 | **Computer vision fundamentals** (colour spaces, smoothing, edges, thresholds, contours, quantization) | | | ● | ○ | | | | | ○ | | 3 |
| S12 | **Pixel-art & ASCII-art algorithms** (palette reduction, nearest-neighbour scaling, outlines, brightness ramps, character aspect ratio, dithering) | | | ● | ○ | | | | | | | 2 |
| S13 | **WebAssembly fundamentals** (linear memory, Module/Instance, Emscripten output, `instantiateStreaming`, `application/wasm`) | | | ○ | ● | | | | | | | 2 |
| S14 | **Wasm memory management** (`.delete()` on every Mat/MatVector, `try/finally`, 1 GB heap ceiling, leak checks) | | | ○ | ● | | | | | | | 2 |
| S15 | **OpenCV.js loading & readiness** (gzip + `DecompressionStream` loader, poll for `cv.Mat`, never resolve the thenable `cv`, timeouts, `exceptionFromPtr`) | | | ○ | ● | | | | | | | 2 |
| S16 | **Web Workers** (classic worker + `importScripts`, `postMessage`, transferables, job IDs, timeouts, terminate/restart) | | | ○ | ● | ○ | | | ○ | ○ | ○ | 6 |
| S17 | **Performance measurement** (`performance.now()`, debouncing, one-job-at-a-time, visible ms timings) | | | | ● | | | | ○ | | | 2 |
| S18 | **IndexedDB** (schema, object stores, indexes, cursors, Blob storage, versioned `onupgradeneeded`, `onversionchange`/`onblocked`, transactions without `await`) | | | | | ● | | | | ○ | | 2 |
| S19 | **Browser storage limits** (`navigator.storage.estimate/persist`, `QuotaExceededError`, eviction, Safari 7-day rule, export/backup) | | | | | ● | | | | ○ | ○ | 3 |
| S20 | **Chrome DevTools: Application panel** (IndexedDB viewer, Storage → Clear site data, Service workers, Cache storage, worker Console context) | | | | | ○ | | | | ● | ○ | 3 |

### C. Design skills

| ID | Skill | Orc | Meta | CV | Wasm | IDB | Sable | Wren | FE | QA | Ops | # agents |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| S21 | **HTML & CSS layout** (semantic HTML, Grid/Flexbox, responsive phone → desktop) | | | | | | ○ | ○ | ● | | | 3 |
| S22 | **Apple design language** (Human Interface Guidelines, Liquid Glass materials, SF-style typography, spacing, motion) | | | | | | ● | ○ | ○ | | | 3 |
| S23 | **Design tokens & component specs** (CSS custom properties for colour, blur, radius, shadow, type scale; light/dark) | | | | | | ● | ○ | ○ | | | 3 |
| S24 | **Glass effects in CSS** (`backdrop-filter`, layered translucency, fallbacks, `prefers-reduced-transparency`/`-motion`) | | | | | | ● | | ○ | | | 2 |
| S25 | **Accessibility** (contrast on glass, keyboard and focus order, ARIA live regions for status, alt text, reduced motion) | | | | | | ○ | ● | | ○ | | 3 |

### D. Quality and delivery skills

| ID | Skill | Orc | Meta | CV | Wasm | IDB | Sable | Wren | FE | QA | Ops | # agents |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| S26 | **Error handling & no-hang design** (timeouts on every wait, readable messages, the 10 hang causes in doc 05) | | | ○ | ○ | ○ | | | ○ | ● | ○ | 6 |
| S27 | **Static-site constraints** (no server, no secrets, relative paths, everything from `/public`) | ● | | ○ | ○ | ○ | | | ○ | ○ | ○ | 7 |
| S28 | **Acceptance testing against the course brief** (3 photos, change a threshold, save, reload, offline, measure speed, export) | ○ | | | | | | ○ | | ● | | 3 |
| S29 | **Agent evaluation & retrospectives** (spot drift, duplicated work or rule breaks; patch agent definitions) | | ● | | | | | | | | | 1 |
| S30 | **Clear technical writing** (code comments, READMEs, hand-off notes, user help text) | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | 10 |

### E. Netlify delivery skills (owned by `netlify-deploy-engineer`)

| ID | Skill | Owner | Shared with |
|---|---|---|---|
| S31 | **Netlify static hosting** (`netlify.toml`, `publish = "public"`, empty build command, GitHub continuous deployment, Deploy Previews, atomic deploys) | Ops | Orc (release gating) |
| S32 | **HTTP caching & headers** (`immutable` for versioned `/vendor/*`, default revalidation for app code, `no-cache` for `sw.js`, CSP/nosniff, `Content-Type` for any custom `.wasm`) | Ops | Wasm (asset loading) |
| S33 | **10 MB asset rule** (ship `opencv-4.13.0.js.gz`, 3.54 MB; verify size before every deploy) | Ops | Wasm, QA |
| S34 | **Service worker & Cache API** (versioned pre-cache of HTML/JS/OpenCV, cache-first, old-cache cleanup, update prompt) | Ops | QA (offline test), FE (registration) |

---

## 4. Skill-sharing summary (who overlaps with whom)

These overlaps are deliberate. Each pair must agree on a shared contract before building.

| Shared skill | Agents | Contract they must agree on |
|---|---|---|
| OpenCV.js API, loading, memory (S9, S13–S15) | `opencv-js-expert` + `wasm-expert` | CV writes pure pipeline functions `(ImageData, settings) → { pngBlob \| text, ms }`; Wasm owns the worker wrapper, the loader and Mat cleanup |
| Web Workers (S16) | `wasm-expert` + `frontend-engineer` + `indexeddb-expert` + `qa-test-engineer` + `netlify-deploy-engineer` | One message protocol: `{ id, op, settings, width, height, buf }` → `{ id, ok, result \| error }`, plus `ready`/`fatal` status messages |
| Canvas & image data (S10) | `frontend-engineer` + `opencv-js-expert` + `wasm-expert` + `indexeddb-expert` | Uploads downscaled to ≤ 2048 px long side; results stored as PNG Blobs, never Mats or base64 |
| IndexedDB & storage limits (S18–S19) | `indexeddb-expert` + `qa-test-engineer` + `netlify-deploy-engineer` | DB `pixel-ascii-studio` v1 schema from doc 03; a "Reset app data" path that matches DevTools' Clear site data |
| Apple design (S22–S24) | Sable + Wren + `frontend-engineer` | Sable owns the look (tokens, glass), Wren owns the behaviour (flow, states, a11y); the FE builds only from their approved specs |
| No-hang design (S26) | 6 agents, owned by `qa-test-engineer` | Every wait has a timeout and a visible message (OpenCV load 60 s, job 20 s, DB open 10 s) |
| Release gating (S7, S28) | `orchestrator` + `qa-test-engineer` + `netlify-deploy-engineer` (+ Wren for UX sign-off) | No push to `main` / deploy until the README acceptance checklist passes |

---

## 5. How the orchestrator runs the team (one 5-hour session)

| Phase | Lead | Working in parallel | Output | Gate to next phase |
|---|---|---|---|---|
| 0. Setup | `meta-agent` | `orchestrator` | Agent definitions for all 10 roles, built from this file | Orchestrator approves the definitions |
| 1. Design | Wren → Sable | — | User flow, screen states and copy (Wren), then tokens, glass components and layout spec (Sable) | Orchestrator signs off on a one-page spec |
| 2. Build | `orchestrator` | `wasm-expert` (worker + loader), `opencv-js-expert` (pipelines), `indexeddb-expert` (db module), `netlify-deploy-engineer` (`netlify.toml`, gz asset), then `frontend-engineer` (UI + wiring) | Working app in `/public` | Runs locally in headless Chromium with no console errors |
| 3. Test | `qa-test-engineer` | Sable and Wren (visual/UX review), each expert fixing its own bugs | Playwright suite green; acceptance checklist ticked | All 10 hang scenarios handled; memory stable after 50 edits |
| 4. Deploy | `netlify-deploy-engineer` | `qa-test-engineer` (post-deploy smoke test) | Live Netlify URL from `main` | `.gz` asset 200 + cached; IndexedDB visible in DevTools; offline reload works |
| 5. Retro | `meta-agent` | `orchestrator` | Notes and fixes to agent definitions | — |

Hand-off rules the orchestrator enforces:
1. Each agent writes only in its own files (e.g. `js/cv-worker.js` → Wasm + CV; `js/db.js` → IDB; `css/` → Sable + FE; `netlify.toml`, `sw.js` → Ops).
2. Shared contracts (§4) are written down before code is written.
3. A task is done only when its owner **and** `qa-test-engineer` agree.
4. Only the orchestrator pushes to `main`.
