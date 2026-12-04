# Example 03: a retro finding and the smallest fix, as logged in docs/agent-changelog.md

## 2026-12-04: Build phase retro

| # | Agent | Problem (evidence) | Root cause | Smallest fix | Verified by |
|---|---|---|---|---|---|
| 1 | netlify-deploy-engineer | Under the planned CSP the worker posted `fatal` and the UI said "OpenCV: failed" (knowledge/netlify-deploy-engineer example 01 test). | Skill `http-caching-headers` listed `'wasm-unsafe-eval'` only; OpenCV.js 4.13 (embind) also builds functions with `new Function`, which needs `'unsafe-eval'`. | Skill text changed to `script-src 'self' blob: 'unsafe-eval'`. | `node scripts/run_knowledge_examples.js csp` → PASS |
| 2 | ui-designer-apple-liquid-glass | Secondary text on light glass measured 2.5:1 over dark content. | Glass at 55–62% opacity is too thin over dark art. | Tokens: glass 78% (light) / 82% (dark); darker `--color-text-2`, text-safe accent. | example 02 contrast check → PASS (light + dark) |
| 3 | frontend-engineer | Edited `public/js/db.js` (owned by indexeddb-expert). | Brief said "fix saving" without naming the owner. | Orchestrator brief template now lists OUT OF SCOPE files. No agent change needed. | Next phase brief review |

After the edits: `python3 scripts/validate_agents.py` → OK.
