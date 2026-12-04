# Build log (in progress)

Who did what and every hand-off, in order. Juno (orchestrator) planned the waves; because a subagent can't spawn subagents in this session, the main session dispatched Juno's briefs and routed every hand-off.

- Juno planned waves; could not spawn (no Agent tool as subagent). Main session dispatched Juno's briefs.
- User attached sample image → saved as tests/fixtures/user-sample-portrait.webp (for Vera).
- Wren → Juno: ux-spec.md done (no Convert button, live render; settings dialog; needs distinct error names).
- Juno → Rook, Archie: contract v1.1 clarification (error.name values, onStatus states).
- Juno → Sable: ux-spec.md §1,§4,§6 for ui-spec + tokens.
- Archie → Juno: db.js done, 20/20 then (after v1.1) 21/21 browser checks; error names TimeoutError/BlockedError/QuotaExceededError; additions storageEstimate, requestPersist, onDbVersionChange. Accepted. To route: Theo (API + error handling + DevTools help copy), Vera (adopt tests/unit/db, real quota check), Quill (align indexeddb skill + docs/03 schema).
- Dash → Juno: netlify.toml, vendor gz (sha256 OK, 3,543,358 B), sw.js (VERSION pixel-studio-v1, all-or-nothing precache, {type:'skipWaiting'}), scripts/serve.js (reads netlify.toml). Juno verified "/*.wasm" wording against live Netlify docs (Custom headers → Wildcards and placeholders in paths). Accepted. To route: Theo (style-src 'self' → no style=""/<style>; SW registration + {type:'skipWaiting'}), Quill (knowledge examples/skill still show 'unsafe-inline' styles and /wasm/*).
- Iris → Juno: pixel.js + ascii.js done; Node self-tests PASS (12 combos, determinism, alpha, clamping, heap 134217728 stable over 30 runs); pixel 2048×1536 defaults 73 ms, worst 256 ms; ran both on the user's portrait (pixel 59 ms, ascii 6 ms). To route: Rook (importScripts + pass palette), Vera (adopt tests/unit/pipelines.node.js; add 2+ fixtures), Quill (docs/01 §2 blockW→pixelSize). Pending: peer review by Rook.
- Rook → Juno: cv-worker.js + worker-client.js done; Chromium ALL PASS under production CSP (ready ~400 ms; timeout/restart; supersede; LoadError/JobError; heap 134217728 stable over 50 real jobs; pixel 640×480 ~11 ms). v1.1 confirmed. Additions accepted (totalMs, restart, dispose, debounceMs, __stats).
- Peer review (parallel): Iris reviews Rook's worker+client; Rook reviews Iris's pipelines.
- Sable → Juno: tokens.css + ui-spec.md done (kept tested glass values; added text-safe danger/success colours; control-border; ASCII fit via container query; CSP note: CSSOM only). Ratios hand-calculated → QA to verify.
- Juno → Theo: ux-spec, ui-spec, tokens, worker-client API (Rook), db.js API + DevTools copy (Archie), sw registration + {type:'skipWaiting'} + CSP style-src 'self' (Dash), user sample image.
- Peer review: Wren reviews Sable's ui-spec/tokens (parallel with Theo's build).
- Iris → Juno (review of Rook's worker/client): APPROVE, no must-fix. Ran Rook's runner with real pipelines: ALL PASS, heap stable over 50 jobs. Findings: (1) v1.1 error names should be recorded → already recorded in contract v1.1 and given to Theo; (2) nit: bound arrayBuffer+gunzip in worker timeout → routed to Rook; (3) nit comment on dead Promise branch; (4) nit: raw error strings → routed to Theo (friendly copy + console detail); (5) nit __stats kept for QA leak tests.
- Juno → Theo: friendly error copy (from Iris's finding 4).
- Wren → Juno (review of Sable's ui-spec/tokens): APPROVE WITH FIXES (no must-fix). should-fix: focus not obscured by sticky header; Settings default focus; status pill error copy; stage state visuals. nits: Reset order, live-region stacking, others accepted.
- Juno → Sable: apply fixes 1,2,3,4,6,7 to ui-spec. Juno → Theo: same fixes for implementation (sent directly to avoid rework).
- Sable → Juno: ui-spec updated for Wren's fixes 1,2,3,4,6,7 (tokens unchanged). Accepted; design spec closed.
- Usage limit paused Theo (mid-build) and Rook (mid-review of Iris). After reset: Juno → Theo: resume, finish the review fixes and the local check. Juno → Rook: resume the read-only review of Iris's pipelines and apply the worker load-timeout fix (from Iris's finding 2).
- Juno → Quill (in parallel): retro to align the knowledge and skills with contract v1.1 and the verified decisions (indexeddb schema, pixelSize, style-src 'self', /*.wasm, Wren's control names, wasm example 03 client, web-workers skill v1.1).
