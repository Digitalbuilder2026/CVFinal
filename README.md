# Pixel Art & ASCII Art Studio

A browser-only app that turns a photo into **retro pixel art** or **ASCII art**. It is the CAI 2840 Computer Vision final project.

- **OpenCV.js 4.13** (OpenCV compiled to **WebAssembly**) does the image work inside a **Web Worker**, so the page never freezes.
- **IndexedDB** keeps your project library in your browser. Nothing is uploaded; there is no server, no account and no API key.
- It is a **static site**: plain HTML, CSS and JavaScript in `public/`, with no build step. It deploys to **Netlify**.

The app has three pages: the Studio (`index.html`), **How it works** (`how-it-works.html`, OpenCV.js, WebAssembly and IndexedDB in plain words) and **Resources** (`resources.html`, every link the project relies on). Both extra pages are linked from the app header.

## Features
- Upload a photo (button or drag and drop). Large photos are scaled down to 2048 px on the long side.
- **Pixel mode:** pixel size 2–32, colours 2–32 (k-means colour reduction), optional outline. **ASCII mode:** 40–200 columns, invert.
- Every change re-renders automatically and shows the processing time in milliseconds.
- Save to a library, reload the page and find it again, reopen, delete. Export PNG, download `.txt` or copy the ASCII text.
- Works offline after the first visit (service worker).
- Every wait has a time limit and a clear message (engine load 60 s, each job 20 s, storage 10 s).

## Run it locally
Requirements: Node.js 18 or newer. No `npm install` is needed to run the app.

```bash
node scripts/serve.js
```

Open http://localhost:8080/. The local server serves `public/` with the **same headers as `netlify.toml`** (including the Content-Security-Policy), so what works locally works on Netlify. Use another port with `PORT=8081 node scripts/serve.js`.

Opening `public/index.html` directly from disk (`file://`) does not work: Web Workers, the service worker and the gzipped OpenCV file need http.

## Run the tests
The tests use Playwright with Chromium (`npm i -D playwright && npx playwright install chromium` on a fresh machine) and python3 for the TOML check.

```bash
node tests/run-all.js
```

It starts the local server, runs the unit suites (pipelines, worker, storage) and the browser tests (the full acceptance flow with every image in `tests/fixtures/`, offline mode, memory stability, error and hang scenarios, accessibility, contrast, headers and the Resources links), then prints a PASS/FAIL table. The latest results are in [docs/qa-report.md](docs/qa-report.md). Put any extra test photo in `tests/fixtures/` and it is picked up automatically.

Other checks:

```bash
python3 scripts/validate_agents.py
```

```bash
bash knowledge/netlify-deploy-engineer/examples/03-check-asset-sizes.sh public
```

## Deploy to Netlify
1. Push this repository to GitHub (it lives at https://github.com/Digitalbuilder2026/CVFinal).
2. In Netlify: **Add new site → Import an existing project → GitHub**, then pick the repository.
3. Settings: **Branch** `main`, **Base directory** empty, **Build command** empty, **Publish directory** `public`. These values are already in `netlify.toml`, which Netlify reads automatically.
4. Click **Deploy**. Every push to `main` deploys again (an atomic deploy); pull requests get Deploy Previews.
5. After the first deploy, check the deploy summary for header-rule warnings, then open the site and confirm:
   - the status reaches "Ready" and a photo renders in both modes;
   - in DevTools → Network, `vendor/opencv-4.13.0.js.gz` has `Cache-Control: public, max-age=31536000, immutable`;
   - the Console shows no Content-Security-Policy errors.

What `netlify.toml` sets:
- `publish = "public"` and an empty build command.
- Long-term `immutable` caching only for the versioned OpenCV file in `/vendor/*`; `no-cache` for `sw.js`; revalidation for the app's HTML, CSS, JS and SVG.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` and a CSP with `script-src 'self' blob: 'unsafe-eval'` (OpenCV.js 4.13 needs `'unsafe-eval'`).
- `Content-Type: application/wasm` for `/*.wasm`. The app ships no separate `.wasm` file today, because `opencv.js` embeds its WebAssembly; the rule is there for a future one.

OpenCV.js ships gzipped (`public/vendor/opencv-4.13.0.js.gz`, 3.54 MB) because the raw file is 10.96 MB and Netlify's per-file limit is 10 MB. The worker unzips it in the browser with `DecompressionStream`. Its SHA-256 is in the `.sha256` file next to it.

## Troubleshooting
- Stuck on "Preparing image engine…", a page that hangs, or saved data that seems missing: see [docs/05-troubleshooting-hangs-and-devtools.md](docs/05-troubleshooting-hangs-and-devtools.md).
- To inspect saved data: DevTools → Application → IndexedDB → `pixel-ascii-studio` (press Refresh; the view is not live). To wipe it: **Settings → Reset app data** in the app, or DevTools → Application → Storage → Clear site data.
- After a deploy, an old version can stay in the service worker until you click **Reload** on the "New version ready" banner.

## Project layout
| Path | What it is |
|---|---|
| `public/` | The site: three pages, `css/`, `js/` (app, worker, pipelines, storage), `sw.js`, `vendor/` |
| `netlify.toml` | Publish folder, headers and caching |
| `scripts/serve.js` | Local server that applies the `netlify.toml` headers |
| `tests/` | Unit and browser tests, fixtures and screenshots |
| `docs/` | Research guide ([docs/README.md](docs/README.md)), design specs, contract, QA report, build log |
| `.claude/`, `knowledge/` | The agent team that built the app (see [CLAUDE.md](CLAUDE.md) and [docs/build-log.md](docs/build-log.md)) |
