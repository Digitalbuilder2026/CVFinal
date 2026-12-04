# QA report: Pixel Art & ASCII Art Studio

**Author:** Vera (QA & test engineer). **Date:** 2026-12-04. **Target:** local `scripts/serve.js` (applies `netlify.toml` headers incl. CSP), Chromium via Playwright (headless). **Final run:** against the files on disk at 16:36 UTC (Theo's review fixes, Sable's `--ascii-min-font: 5px`, Rook's bounded load, Iris's ascii row cap v1.2).

## Recommendation: **GO for deploy, with 2 should-fix items and a post-deploy smoke test**

- 12 of 13 suites pass; **no must-fix defect was found.**
- The one failing check (`A11.touch`, switch row 31 px high at 375 px) is **should-fix**, not a blocker: it passes WCAG 2.2 AA (24 px) and fails only the project's own 44 px target (skill `accessibility`) and Apple HIG.
- Netlify itself is untested. Every header check ran against `serve.js`, which reads `netlify.toml`. **After deploy, QA and Dash must run the docs/04 §5 smoke test** (gz 200 and 3,543,358 B, cache headers, CSP in the console, offline reload). Release-gating item 6 (Wren's sign-off) is the orchestrator's call.

## How to run

```bash
node tests/run-all.js            # everything: starts/stops serve.js, prints the PASS/FAIL table, exit 1 on any failure (~2.5 min)
ONLY=05,06 node tests/run-all.js # only e2e scripts whose name starts with 05 or 06 (SKIP_UNIT=1 skips the unit suites)
node tests/fixtures/make-fixtures.js   # regenerates the two synthetic fixtures (deterministic)
```

`tests/run-all.js` sets `NODE_PATH=/opt/node22/lib/node_modules` if unset and unzips `public/vendor/opencv-4.13.0.js.gz` itself for the pipeline suite, so no `OPENCV_JS` is needed (the explicit `OPENCV_JS=.../scratchpad/exp/opencv.js node tests/unit/pipelines.node.js` run also passes, 48/48). Each e2e script is plain Node + Playwright, exits non-zero on failure, and also runs on its own (it starts `serve.js` if `BASE_URL` is unset). Per-check JSON is in `tests/artifacts/results/`, the suite table in `tests/artifacts/last-run.json`.

The suite uses **every image in `tests/fixtures/`**, so a new photo is picked up automatically:

| Fixture | Why |
|---|---|
| `user-sample-portrait.webp` (609×800) | The user's own photo. Used in every flow. |
| `photo-landscape-3000x2000.jpg` | Photo-like, > 2048 px: downscale note and the worker input cap. |
| `transparent-logo.png` (800×600) | PNG with transparent and semi-transparent areas. |
| in-test synthetic 100×2048, 2048×100, 1×1500 | Extreme ASCII aspect ratios (contract v1.2). |

## Result table

Final run output (`node tests/run-all.js`):

```
PASS  unit: db (IndexedDB module)          21/21
PASS  unit: worker + client                29/29
PASS  unit: pipelines (pixel/ascii, heap)  48/48
PASS  static: asset sizes < 10 MB
PASS  e2e: 01-acceptance-flow              63/63
PASS  e2e: 02-pages-nav-links              19/19
PASS  e2e: 03-offline                      10/10
PASS  e2e: 04-memory                       7/7
PASS  e2e: 05-hang-scenarios               23/23
FAIL  e2e: 06-accessibility                34/35   <- A11.touch (should-fix)
PASS  e2e: 07-layout-ascii-fit             50/50
PASS  e2e: 08-headers-and-assets           11/11
PASS  e2e: 09-screenshots                  6/6
```

### Acceptance checklist (docs/README.md; Wren's map in ux-spec §10)

| # | Item | Result | Evidence |
|---|---|---|---|
| A1 | 3 photos → pixel art and ASCII | **PASS** | `01` check `A1`, `A1.ascii`, run for all 3 fixtures: PNG blob shown; `<pre role="region" aria-label="ASCII art, 100 columns by 33 rows">`. |
| A2 | Slider re-renders, page stays responsive | **PASS** | `01` `A2.rerender` (pixel size, colours, outline each change the result URL); `A2.responsive`: 20 slider moves, longest main-thread task 0 ms (limit 200 ms); `A2.coalesce`: 20 moves send 1 job (debounce + supersede). |
| A3 | Save → reload → project and renders remain | **PASS** | `01` `A3`: after reload the card reads "4 Dec 2026 · 2 renders"; `A3.reopen` restores the last mode; delete: `A3.cancel` keeps it, `A3.delete` removes it. |
| A4 | Time in ms | **PASS** | `01` `A4`: "Processed in 104 ms · 2048 × 1365 px · 16 colours · total 107 ms"; the pill reads "Done in N ms". Portrait: 56 to 61 ms pixel, 7 ms ASCII. |
| A5 | Export PNG / TXT | **PASS** | `01` `A5.png` (real PNG, 29,579 B for the portrait), `A5.txt` (6,665 B). Also the quota alert's "Export this render" (`05` `H8.download`). |
| A6 | Offline after first visit | **PASS** | `03`: `setOffline(true)`, reload → "Offline. Everything still works.", portrait renders, ASCII renders, **save to IndexedDB works**, the other 2 pages load from cache, no console messages. |
| A7 | Netlify `.gz` 200, < 10 MB, cache header | **PASS locally; deploy not tested** | `08`: 200, 3,543,358 B, gzip magic, `application/gzip`, no Content-Encoding, `immutable`; no file ≥ 10 MB. **Post-deploy smoke test still required.** |
| A8 | `pixel-ascii-studio` with 3 stores | **PASS** | `01` `A8`: `indexedDB.databases()` → version 1, stores `projects,renders,settings`. |
| A9 | Memory stable after 50 changes | **PASS** | `04`: 61 jobs (portrait) and 41 jobs (3000×2000, capped to 2048), both modes, varied settings through the real UI: `HEAPU8.length` 134,217,728 B before and after, never restarted. The test can detect leaks: `unit: worker` "leak detector sees un-deleted Mats" shows +402,653,184 B after 12 leaky jobs. |
| A10 | "Edges: question them" | **PASS** | `02` `A10`: how-it-works.html names where results get noisy (busy photos, low light). |

### Hang causes (docs/05)

| # | Result | Evidence |
|---|---|---|
| H1 `cv` thenable | **PASS** | Engine reaches ready in all runs; `unit: worker` "ready fires with ms" (about 400 to 535 ms). The worker returns a wrapper, never `cv`. |
| H2 readiness | **PASS** | Same as H1. `unit: worker` "load timeout → LoadError" (1 s override) and "stalled OpenCV body → worker posts fatal itself" (after 1.5 s). The real 60 s cap is not run in e2e (too slow), only through the `?loadTimeoutMs=` test query. |
| H3 OpenCV 404 | **PASS** | `05`: route the gz to 404 → pill "Needs attention", copy "The image engine couldn't load. Check your connection and try again." plus **Retry**; no "404", "HTTP" or raw error on screen (`H3.raw`); Retry after the file is back → engine ready and photo renders. |
| H4 stuck worker | **PASS** | `05`: worker patched to swallow the pixel job → readable "took too long… restarted the image engine" after **20.3 s**, with "Try again"; the retry succeeds on a second worker (workers created: 2). Unit: "forced hang → TimeoutError", job queued behind it succeeds, status sequence `busy > restarting > ready`. |
| H5 leaks / OOM | **PASS** | A9 above. Input cap: the worker never received > 2048 px (3000×2000 → 2048×1365, buffer = w·h·4; `H5.cap`); the note "Resized to 2048 px on the long side…" is visible (`H5.note`). The unit suite rejects a 3000×10 image. |
| H6 blocked upgrade | **PASS** | `05`: tab B opens v2 while tab A is open → **not blocked** (A closed on `versionchange`), A shows "The studio was updated in another tab. Reload this page to continue." + Reload. Reloading A against the newer DB shows "Your library couldn't be opened…" + Retry (no endless "Opening your library…"). Reset blocked by a tab holding a connection without a handler → "Couldn't reset. Close other tabs and try again." after 10.0 s and the dialog is usable again. |
| H7 await in tx | **PASS** | `unit: db` 21/21 (save + first render in one transaction, delete cascades); save, reopen and delete work in e2e. |
| H8 quota | **PASS (real quota)** | `05`: CDP `Storage.overrideQuotaForOrigin` (the DevTools "simulate custom storage quota" call) with 1 byte → a real `QuotaExceededError` → "Storage is full. Delete projects or export your art to make room." with **Export this render** and **Open gallery**. A stubbed error gives the same copy; Export downloads `user-sample-portrait-pixel.png`; the Save button recovers (not stuck on "Saving…"). |
| H9 main-thread freeze | **PASS** | No `cv.*` in `main.js`, `ui.js` or `db.js`. ASCII ≤ 200 columns and ≤ 400 rows (below). A2 responsiveness. |
| H10 stale SW | **PASS (update prompt not run)** | `03`: exactly one cache, `pixel-studio-v2`, 15 entries incl. the engine; `sw.js` has `Cache-Control: no-cache`. The "Update available → Reload" flow needs two deployed versions, so it is **not tested**. |

### Other required checks

| Check | Result | Evidence |
|---|---|---|
| ASCII extreme sizes (Juno) | **PASS** | `01` `A12.tall`: 100×2048, 2048×100, 1×1500 → ≤ 400 rows, ≤ 200 columns. `unit: pipelines`: 1×2048 at 200 columns capped, 100×800 gives exactly 400 rows, still dark→light. (Before Iris's v1.2 cap landed, 100×2048 gave 1024 rows and 1×1500 gave 75,000. Both are fixed in the final run.) |
| No console errors/warnings, no CSP violations, 3 pages | **PASS** | `02` and `01` `CONSOLE`/`CSP`: `securitypolicyviolation` listener via `addInitScript` plus console, `pageerror` and worker console; no third-party requests (`STATIC`). |
| Navigation and Resources links | **PASS** | `02`: Studio → How it works → Resources → Studio via the header; `aria-current`; browser Back. 34 external hrefs: **33 appear verbatim in repo files** and **1** is the GitHub-file exception, `https://github.com/Digitalbuilder2026/CVFinal/blob/main/docs/README.md` (file exists). Method note: "verbatim" is a substring match, so the bare repo URL is also a prefix of that link. Internal links all return 200; no `target=_blank` without `noopener`. |
| Keyboard | **PASS** | `06`: Tab order `Skip to main content > Studio > How it works > Resources > settings-btn > choose-another-btn > mode-pixel > pixel-size > colors > outline > save-btn > export-png > Open <project> > Delete <project> > footer links`; all 18 controls reached; the unchecked radio is reached with arrow keys (`A11.kbd.radio`); every focus has an outline or shadow; the skip link appears on focus. |
| Dialogs | **PASS** | Settings opens on **Close**, Escape returns focus to the gear, Tab stays inside; Reset and Delete open on **Cancel**. |
| Live region, names, alt | **PASS** | One polite region with text (`#status`). Every control has a name, no duplicate ids, 1 `h1`, no heading skips, `lang="en"`. Original alt "Original photo"; result alt "Pixel art version, 76 by 100 blocks, 16 colours". |
| Reduced motion | **PASS** | `emulateMedia({reducedMotion:'reduce'})`: no animation or transition > 50 ms. (`prefers-reduced-transparency` cannot be emulated by Playwright, so `tokens.css` L158 is unverified.) |
| Contrast, light **and** dark | **PASS** | **axe-core is not installed and cannot be installed here; I used my own rendered-pixel check.** Text is hidden, the page is screenshotted, and the worst pixel behind each text box is compared with the computed text colour (alpha and opacity applied) using the WCAG formula. 8 states × 2 schemes (16 measurements), **no pair under 4.5:1**. Lowest: **light 5.75** (Settings and Delete dialogs), **dark 5.50** (studio pages); most states are ≥ 7. Sable's hand-calculated ratios hold. Covers the studio (empty, pixel, ASCII, error alert), both dialogs (only the dialog text is measured behind the modal) and both static pages. Disabled controls are exempt. |
| ASCII fit (Juno) | **PASS at 1280 and 768, 375 by design** | `07`: 100 columns at **1280 px**: `scrollWidth 382 = clientWidth 382` (light and dark), last character inside the frame, so **the clipping Theo saw (385 vs 382) is gone**. 768 px: 328 vs 327 (1 px rounding, tolerated). **375 px**: pre scrollWidth 325 vs clientWidth 307 (scrolls inside the pre, by design) and **the page itself does not overflow** (375 vs 375). All 3 pages at 320, 375, 768 and 1280 px: no horizontal overflow. See F2 for legibility. |
| Headers | **PASS (via serve.js)** | `08`: `netlify.toml` parses with python3 `tomllib`. Every page and asset has `nosniff`, `Referrer-Policy: no-referrer` and a CSP identical to the toml (`script-src 'self' blob: 'unsafe-eval'`, no `unsafe-inline`). Only `/vendor/*` is immutable; `sw.js` is `no-cache`; no inline script, `<style>`, `style=""` or `on*=` in the 3 pages; path traversal gives 404. |
| Bad input | **PASS** | `05`: a `.txt` shows "That file isn't a photo we can open…"; a corrupt PNG shows "We couldn't read that photo…" + Choose photo; the next good photo works. |
| Screenshots | **PASS** | `tests/artifacts/`: `pixel-result`, `ascii-result`, `library`, `how-it-works`, `resources`, `dark-mode` at deviceScaleFactor 2, 170 to 370 KB each (PNG was over 0.9 MB, so they are JPEG). |

## Findings

No must-fix items. Owners follow the ownership map in CLAUDE.md.

| ID | Severity | Owner | Finding | Steps to reproduce | Expected / actual | Evidence |
|---|---|---|---|---|---|---|
| F1 | **should-fix** | Theo (`app.css`), design values by Sable | The switch rows (Outline, Invert) are 31 px high on a phone | Open the studio at 375 px width, load a photo. Measure the `Outline` row. | Expected ≥ 44×44 (skill `accessibility`, HIG). Actual 293×31. Passes WCAG 2.2 AA (24 px). | `06` `A11.touch`: `outline 293x31`. This is the only red check in the suite. |
| F2 | **should-fix** (legibility, not a bug) | Sable (token), Theo (layout) | At the default 100 columns, ASCII is tiny, and at about 1100 px it does not fit. | Pixel → ASCII with the portrait. At 1280 px the font is 5.97 px; at 768 px it is 5.05 px; at 1100 px the result frame is only 300 px wide, so the pre sits at the 5 px minimum and scrolls (325 vs 300). At 200 columns it is always 5 px and scrolls. | Expected readable text, or a wider result column. Actual: fits at 1280 and 768 only at 5 to 6 px. Scrolling inside the pre is within the design, and the page never overflows. | `07` output (`FINDING` line at 1100 px); `tests/artifacts/ascii-result.jpg` (the right edge is cut off in that 1100 px shot). The stage column could give the result frame more width on laptop widths, or the ASCII view could be larger. |
| F3 | nit | Theo (`main.js`) | After an OpenCV load failure, adding a photo shows the placeholder "Waiting for the image engine…" behind the "couldn't load" banner. | `05` H3 scenario: engine 404, then choose a photo. | Expected the failed copy ("couldn't load…") or Retry guidance in the placeholder; actual "Waiting…". Not a spinner and the banner has Retry, so no hang. | `05` `H3.noSpinner` evidence. |
| F4 | nit | Theo (`main.js`, `initServiceWorker`) | `reg.waiting` is read without a guard. Under Playwright's `serviceWorkers:'block'`, `register()` resolves to `undefined` and logs `TypeError: Cannot read properties of undefined (reading 'waiting')`. | Open the page in a context created with `serviceWorkers:'block'`. | Real browsers resolve or reject, so users are unaffected. `reg?.waiting` would be harmless. | Seen in an earlier `06` run (the suite no longer blocks the SW there). |
| F5 | nit | Theo | A second `role="status"` element (`#update-banner`) exists besides the pill. It is empty by default, so only one region speaks. | Inspect the DOM. | Wren's spec says one polite region; actual 1 region with text, 2 polite elements. | `06` `A11.live`. |

## Not covered, and why

- **Real Netlify headers and the live smoke test** (docs/04 §5): no deploy exists yet.
- **axe-core**: not available offline. The hand-written checks above replace it; keep Wren's manual review.
- **Firefox and Safari**, real touch hardware, a screen reader, `prefers-reduced-transparency`: Playwright Chromium only.
- **SW "Update available" prompt** (needs two deployed versions) and the **real 60 s OpenCV load timeout** (only the `?loadTimeoutMs=` query is tested, in the unit suite).
- The CDP quota override is a Chromium feature. The stub path is kept as a second check.

## Notes for the meta-agent (knowledge folder)

1. `knowledge/qa-test-engineer/docs/03-what-to-test-hangs-and-storage.md` says to stub `IDBObjectStore.prototype.add` for quota. In this Chromium, `Storage.overrideQuotaForOrigin` (CDP, `quotaSize` in bytes) **produces a real `QuotaExceededError`** from a save, so it works as the real simulation: `const cdp = await context.newCDPSession(page); await cdp.send('Storage.overrideQuotaForOrigin', {origin, quotaSize: 1})`. See `tests/e2e/05-hang-scenarios.js`.
2. `docs/02` suggests `@axe-core/playwright`. It is not installable here; document the rendered-pixel contrast method in `tests/e2e/06-accessibility.js` as the fallback.
3. Worth recording: in `new Worker` tests, wrap `Worker.prototype.postMessage` and the constructor in `addInitScript` (see `tests/e2e/_lib.js`) to capture posted job sizes and call the debug op `__stats` from the page.
4. Native radio groups put only the checked radio in the Tab order; a "Tab reaches every control" test must use arrow keys for the others.

— Vera, QA & test engineer

## Addendum: final gate (added by Juno, orchestrator)
- F1 (switch rows below 44 px) fixed by Theo (`app.css`, `min-block-size: var(--hit-target)`); F4 (unguarded `reg.waiting`) fixed by Theo (`main.js`).
- A one-off dark-mode contrast sample (1.04, "Result" caption measured over image pixels) was root-caused by Vera as a test timing race (screenshot taken before layout and image decode settled; a frame-by-frame trace showed no real overlap, minimum gap +8 px). `tests/e2e/06-accessibility.js` now waits for fonts, decode and a stable layout, and re-measures if boxes move.
- Final runs of `node tests/run-all.js`: **13/13 suites, twice** (db 21/21, worker 29/29, pipelines 48/48, asset sizes OK, e2e 63/63, 19/19, 10/10, 7/7, 23/23, 35/35, 50/50, 11/11, 6/6).
- Still open (should-fix, not blocking): F2, ASCII font size at laptop widths. Still required after deploy: the docs/04 §5 smoke test on the Netlify URL.
- Decision: **GO**.
