# CLAUDE.md: Pixel Art & ASCII Art Studio

This is the CAI 2840 Computer Vision final project. A browser-only app turns a photo into **retro pixel art** or **ASCII art**:
- **OpenCV.js** (OpenCV compiled to **WebAssembly**) does the image work inside a **Web Worker**.
- **IndexedDB** keeps the project library.
- The site is deployed as a **static site on Netlify**. There are no servers, no API keys, and no build step.

Read `docs/README.md` first. Its **Decisions the build team must follow** are fixed.

## The team

A team of 10 project subagents (`.claude/agents/`) builds the app. Each one has its project skills (`.claude/skills/`) preloaded through the `skills:` field. The full roster and skills matrix is in `docs/expert-roster.md`. Each agent's model (`model:` field), first name and personality are listed in `docs/agent-brains.md`.

| Agent | Name / role | Model | Owns |
|---|---|---|---|
| `orchestrator` | **Juno**, project lead. Runs the team | `opus` | Plan, phase gates, pushes to `main` |
| `meta-agent` | **Quill**, team architect | `sonnet` | `.claude/agents/`, `.claude/skills/`, `docs/expert-roster.md`, `scripts/validate_agents.py` |
| `opencv-js-expert` | **Iris**, computer-vision engineer | `opus` | `public/js/pipelines/` (pixel, ASCII, auto-crop) |
| `wasm-expert` | **Rook**, WebAssembly & performance | `opus` | `public/js/cv-worker.js`, `public/js/worker-client.js`, worker protocol |
| `indexeddb-expert` | **Archie**, storage engineer | `sonnet` | `public/js/db.js`, storage API |
| `ui-designer-apple-liquid-glass` | **Sable**, visual UI (Liquid Glass) | `sonnet` | `public/css/tokens.css`, `docs/design/ui-spec.md` |
| `ux-designer-apple-hig` | **Wren**, UX (Apple HIG) | `sonnet` | `docs/design/ux-spec.md` |
| `frontend-engineer` | **Theo**, front-end integrator | `sonnet` | `public/index.html`, `public/css/app.css`, `public/js/main.js`, `public/js/ui.js` |
| `qa-test-engineer` | **Vera**, quality gate | `sonnet` | `tests/`, `docs/qa-report.md` |
| `netlify-deploy-engineer` | **Dash**, deploy & offline | `haiku` | `netlify.toml`, `public/vendor/opencv-4.13.0.js.gz`, `public/sw.js` |

Agents edit only the files they own. A shared file is changed only through a request routed by the orchestrator.

## How the team works

### The orchestrator runs experts in parallel
- The orchestrator is the only agent with the `Agent` tool.
- When tasks don't depend on each other, it starts the experts **in parallel**: several Agent calls in one message.
- Typical order:
  1. **Design:** `ux-designer-apple-hig` (Wren), then `ui-designer-apple-liquid-glass` (Sable). Sable builds on Wren's flows.
  2. **Build, in parallel:** `wasm-expert`, `opencv-js-expert`, `indexeddb-expert`, `netlify-deploy-engineer`.
  3. **Integrate:** `frontend-engineer`, after the worker and storage contracts exist.
  4. **Test, in parallel:** `qa-test-engineer`, plus Wren and Sable design reviews.
  5. **Deploy:** the orchestrator pushes to `main`; Netlify deploys; `netlify-deploy-engineer` and QA smoke-test it.
  6. **Retro:** `meta-agent` tunes the agents and skills.
- Tasks run one after another only when one needs another's output, or when they would edit the same file.

### Agents hand work to each other through the orchestrator
- Experts have **no** `Agent` tool (`disallowedTools: Agent`), so they can't call each other directly.
- Every expert ends its task with a `## HANDOFF` block: STATUS, CHANGED, DECISIONS, CONTRACT CHANGES, NEXT, RISKS.
- The orchestrator reads it and passes the relevant results, files and contracts to the next agent in a new task brief (skill `task-handoff-writing`).
- **Contract changes** (the worker message protocol, the `db.js` API, design tokens) pause the affected work until the orchestrator has confirmed the change with every agent that shares the contract.
- Work is done only when the owner **and** `qa-test-engineer` agree. Only the orchestrator pushes to `main`.

### Running it
```bash
claude --agent orchestrator
```
This runs the orchestrator as the main session, so it can spawn the experts listed in its `tools`. From a normal session you can also say "Use the orchestrator agent to…", or `@`-mention a single expert for a focused task. Run `/agents` to see the team.

## Project rules (summary of docs/README.md)
1. Ship OpenCV.js 4.13.0 as `public/vendor/opencv-4.13.0.js.gz` (3.54 MB; Netlify's per-file limit is 10 MB). The worker gunzips it with `DecompressionStream`.
2. All `cv.*` calls run in one classic Web Worker. Results come back as PNG Blobs or text.
3. Readiness: poll for `cv.Mat` with a timeout. **Never return or resolve `cv` itself**: it is a thenable, and the Promise hangs.
4. `.delete()` every Mat in `finally`. Downscale input to a long side of ≤ 2048 px.
5. IndexedDB `pixel-ascii-studio` v1 (`projects`, `renders`, `settings`). Always set `onversionchange → close()`. Never `await` other work inside a transaction.
6. Netlify: `publish = "public"`, an empty build command, `immutable` caching only for `/vendor/*`.
7. Every wait has a timeout and a visible message.
8. CSP: `script-src 'self' blob: 'unsafe-eval'`. OpenCV.js 4.13 needs `'unsafe-eval'` (`'wasm-unsafe-eval'` alone fails), and inline `<script>` is blocked, so all JS lives in files.

## Agent knowledge
Each agent has `knowledge/<agent-name>/docs/` (notes from the official docs, with source links) and `examples/` (small worked examples that are tested). Every agent file has a **Before you answer** section: read the whole folder first and prefer it over memory. See `knowledge/README.md`.

## Docs
- `docs/01-opencv-js-functions-and-loading.md`: OpenCV.js
- `docs/02-webassembly-memory-and-web-workers.md`: Wasm and workers
- `docs/03-indexeddb-storage.md`: IndexedDB
- `docs/04-netlify-deployment.md`: Netlify
- `docs/05-troubleshooting-hangs-and-devtools.md`: hangs and DevTools
- `docs/expert-roster.md`: the team and the skills matrix

## Checks
- `node scripts/run_knowledge_examples.js` runs every knowledge example (needs `OPENCV_JS`, `OPENCV_GZ`, Playwright). Run it after any change in `knowledge/`.
- `python3 scripts/validate_agents.py` validates the agent and skill frontmatter, the `skills:` wiring, Agent-tool access, the match with the roster, and each agent's "Before you answer" section and knowledge folder. Run it after any change in `.claude/`.
- `claude plugin validate .claude/agents` and `claude plugin validate .claude/skills` check the official formats.
