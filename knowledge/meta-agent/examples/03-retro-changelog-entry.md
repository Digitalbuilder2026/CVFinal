# Example 03: a retro finding and the smallest fix, as logged in docs/agent-changelog.md

## 2026-12-04: Build phase retro

| # | Agent | Problem (evidence) | Root cause | Smallest fix | Verified by |
|---|---|---|---|---|---|
| 1 | netlify-deploy-engineer | Under the planned CSP the worker posted `fatal` and the UI said "OpenCV: failed" (knowledge/netlify-deploy-engineer example 01 test). | Skill `http-caching-headers` listed `'wasm-unsafe-eval'` only; OpenCV.js 4.13 (embind) also builds functions with `new Function`, which needs `'unsafe-eval'`. | Skill text changed to `script-src 'self' blob: 'unsafe-eval'`. | `node scripts/run_knowledge_examples.js csp` → PASS |
| 2 | ui-designer-apple-liquid-glass | Secondary text on light glass measured 2.5:1 over dark content. | Glass at 55–62% opacity is too thin over dark art. | Tokens: glass 78% (light) / 82% (dark); darker `--color-text-2`, text-safe accent. | example 02 contrast check → PASS (light + dark) |
| 3 | frontend-engineer | Edited `public/js/db.js` (owned by indexeddb-expert). | Brief said "fix saving" without naming the owner. | Orchestrator brief template now lists OUT OF SCOPE files. No agent change needed. | Next phase brief review |

After the edits: `python3 scripts/validate_agents.py` → OK.

## 2026-12-04: Retro 1 (after the build wave), knowledge and skills aligned to contract v1/v1.1

Source of truth: `docs/build/contract.md`. Rule for next time: when a skill or knowledge note disagrees with the contract, the contract wins and the note is edited, never the other way round.

| # | Agent | Problem (evidence) | Root cause | Smallest fix | Verified by |
|---|---|---|---|---|---|
| 1 | indexeddb-expert | Skill and notes said autoIncrement ids and indexes `by_createdAt`, `by_mode`, `by_projectId`; shipped db.js uses UUID ids, indexes `updatedAt` / `projectId`, errors `TimeoutError`, `BlockedError`, `QuotaExceededError` (Archie HANDOFF). | Notes were written before the contract fixed the schema. | Edited skill `indexeddb`, docs 01 + 04, examples 01 + 02 + test page (UUID ids, `name`, `updatedAt`, `projectId`, error names). | `run_knowledge_examples.js indexeddb` |
| 2 | opencv-js-expert | Settings named `blockW` in the skill `pixel-ascii-algorithms` and docs/01 §2 (Iris). | Same. | Skill now lists contract settings (`pixelSize` 2-32, `colors`, `outline`; ASCII `columns`, `invert`) and marks fixed palettes, dither, ramp, edge chars as outside the contract. docs/01 is research, left for the orchestrator. | validator |
| 3 | netlify-deploy-engineer | Example toml, docs/03 note and skill `http-caching-headers` had `style-src 'self' 'unsafe-inline'`; `.wasm` rule on `/wasm/*` (Dash). | Written before the CSP was tightened. | `style-src 'self'` (CSSOM `setProperty` is allowed); `.wasm` pattern `/*.wasm` as shipped, noted in wasm doc 03. | `run_knowledge_examples.js csp` |
| 4 | ux-designer-apple-hig | Examples used Convert, Block width, Edge strength, "More options", "Pixel Studio" (Wren). | Pre-spec drafts. | Examples and notes now use Pixel size 2-32, Colours, Outline, Columns, Invert, auto-render, "Pixel Art & ASCII Art Studio" (also in ui-designer notes/example, frontend slider example, skill `apple-design-language`). | validator |
| 5 | wasm-expert | Example 03 client had no load timeout, no supersede (Rook). | Teaching version. | Added `loadTimeoutMs` (60 s) and a header note that `public/js/worker-client.js` is the full client. Supersede stays out (small example). | `run_knowledge_examples.js wasm-expert/03` |
| 6 | wasm-expert + all workers users | Skill `web-workers` showed the pre-v1.1 protocol incl. `autocrop`. | Generated before v1.1. | Rewritten to v1 + v1.1: error names, onStatus states, `totalMs`, `restart()`, `dispose()`, `debounceMs`. | validator |
