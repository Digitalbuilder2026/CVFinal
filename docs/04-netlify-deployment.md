# 04 — Deploying on Netlify (Static Site, No Build Step)

**Topic owner:** DevOps agent

---

## 1. The one thing that can break the deploy: file size

Netlify's "Build troubleshooting tips → Large files or sites" says:

> *"Files over 10 MB in size are not well-supported by our CDN and may fail to upload to our system, causing your entire deploy to fail."*

A Netlify support engineer repeats this: *"the recommended size for uploading to deploys is no more than 10MB."*

**OpenCV.js 4.13.0 is 10,964,323 bytes (10.46 MiB). That is over the limit.** Committing the raw `opencv.js` risks a failed deploy, or a CDN that serves it badly.

### Decision: ship it gzipped and unpack it in the browser

| | Raw `opencv.js` | **`opencv-4.13.0.js.gz` (chosen)** |
|---|---|---|
| File size in the deploy | 10.96 MB (over the limit) | **3.54 MB** |
| Download size | ~3.5 MB if the CDN compresses it | 3.54 MB |
| Extra code | none | ~10 lines (`DecompressionStream('gzip')`, doc 01) |
| Browser support | — | `DecompressionStream`: Chrome/Edge 80+, Firefox 113+, Safari 16.4+ |

- *Verified:* the gzip-and-unpack loader in doc 01 loaded and initialized OpenCV 4.13.0 in a Web Worker in **3/3 runs (~0.8 s)**.
- **Why not let Netlify do the gzip?** `Content-Encoding` is in Netlify's list of headers that **cannot be set with custom headers** ("Custom headers for these are typically ignored"). So we can't serve a `.gz` and have the browser treat it as transparently compressed. We unpack it ourselves.
- The loader checks the gzip magic bytes (`1f 8b`), so it still works if the file is ever served uncompressed or already decoded.

Create the file once and commit it:

```bash
gzip -9 -c opencv.js > public/vendor/opencv-4.13.0.js.gz
```

```bash
sha256sum public/vendor/opencv-4.13.0.js.gz > public/vendor/opencv-4.13.0.js.gz.sha256
```

Where `opencv.js` comes from: `js/bin/opencv.js` or `doc/doxygen/html/opencv.js` inside
`https://github.com/opencv/opencv/releases/download/4.13.0/opencv-4.13.0-docs.zip` (125 MB zip), or `https://docs.opencv.org/4.13.0/opencv.js`.

Fallbacks, if the gzip route ever fails:
1. A custom `--disable_single_file` build. This writes the Wasm to its own `.wasm` file (about 8 MB, since base64 inflates by 4/3) and needs Emscripten or Docker. Too heavy for this project.
2. Load from `https://docs.opencv.org/4.13.0/opencv.js` with `importScripts` in the worker (classic `importScripts` doesn't need CORS). This depends on a third-party server and breaks offline use, so use it only as an emergency fallback.

---

## 2. Project layout and `netlify.toml`

```
/                     repo root (docs/ and tests/ are NOT deployed)
├── netlify.toml
├── docs/
└── public/           <- publish directory
    ├── index.html
    ├── css/app.css
    ├── js/main.js        (UI, IndexedDB, worker client)
    ├── js/db.js
    ├── js/cv-worker.js   (classic worker: loads OpenCV, runs pipelines)
    ├── sw.js             (service worker, optional offline mode)
    └── vendor/opencv-4.13.0.js.gz
```

```toml
# netlify.toml
[build]
  publish = "public"
  command = ""            # no build step: plain static files

# OpenCV bundle: the version is in the filename, so it can be cached forever
[[headers]]
  for = "/vendor/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

# App code keeps Netlify's default revalidation so a new deploy is picked up immediately
[[headers]]
  for = "/*"
  [headers.values]
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "no-referrer"

# Service worker must never be cached long, or users get stuck on old versions
[[headers]]
  for = "/sw.js"
  [headers.values]
    Cache-Control = "no-cache"

# Only needed if a separate custom .wasm file is added (doc 02 §4). Shipped pattern: "/*.wasm"
# ("Wildcards (*) can be used at any place inside of a path segment": Netlify Custom headers)
[[headers]]
  for = "/*.wasm"
  [headers.values]
    Content-Type = "application/wasm"
```

Notes from Netlify's "Custom headers" doc:
- Headers can live in `netlify.toml` (`[[headers]]` with `for` and `[headers.values]`) **or** a `_headers` file in the publish directory. Use one place only.
- Paths support `*` wildcards. Header names are case-insensitive.
- Header rules Netlify can't process are reported in the deploy log/summary but **do not fail the deploy**. Check the Deploy Summary after the first deploy.
- **Don't name the build command `build`**: it breaks in Netlify's build environment. An empty command is fine.

---

## 3. Caching behaviour (Netlify "Caching overview")

- Default headers for static files:
  ```
  Netlify-CDN-Cache-Control: public, s-maxage=31536000, must-revalidate
  Cache-Control: public, max-age=0, must-revalidate
  ```
  The browser revalidates every time, while the CDN keeps the file.
- *"To support atomic deploys, all new deploys invalidate the cache for the given deploy context by default."* Every Git push publishes everything at once, so there are no half-updated sites.
- So only add long `max-age` to **files whose name changes when their content changes**, like `opencv-4.13.0.js.gz`. Keep `index.html`, `js/*.js` and `sw.js` on the defaults. Otherwise users keep running old code after you fix a bug.

### MIME types
- `.js`, `.html` and `.css` get the standard types automatically. The `.gz` file's type doesn't matter, because we `fetch()` it as bytes.
- `opencv.js` 4.13 embeds its Wasm, so **no `application/wasm` header is needed for OpenCV**. You only need it for a custom `.wasm` loaded with `WebAssembly.instantiateStreaming` (MDN: a wrong MIME type makes it reject with a `TypeError`).

---

## 4. Optional offline mode (course deck slide 9: "Service Worker + Cache API")

- Pre-cache `index.html`, CSS, JS, the worker and `vendor/opencv-4.13.0.js.gz` on `install`. Serve them cache-first and update in the background.
- Put a **version string** in the cache name (`pixel-studio-v3`) and delete old caches on `activate`.
- Deck reminder: *"Initial delivery may be online. Offline needs cached dependencies."* Test it in DevTools: Application, Service workers, **Offline**, then reload.
- A buggy service worker is the #1 cause of "my fix deployed but I still see the old site". See doc 05.

---

## 5. Connecting GitHub to Netlify (continuous deployment)

1. Netlify: **Add new project → Import an existing project → GitHub**, authorize, pick the repository.
2. Branch to deploy: `main`. Build command: *(leave empty)*. Publish directory: `public` (`netlify.toml` overrides the UI anyway).
3. Deploy. Every push to `main` triggers a new atomic deploy, and pull requests get Deploy Previews.
4. After the first deploy, open the site and check in DevTools → **Network**:
   - `opencv-4.13.0.js.gz` is 200, about 3.5 MB, with `cache-control: public, max-age=31536000, immutable`.
   - `index.html` has `cache-control: public, max-age=0, must-revalidate`.
   - The UI shows "OpenCV ready" (from the worker's `ready` message).

Other limits worth knowing: a Git repo file over 100 MB is blocked by GitHub (ours is 3.5 MB), and Netlify allows up to 54,000 files per directory (far above what we need).

---

## Sources
- Netlify Build troubleshooting tips, "Large files or sites": https://docs.netlify.com/build/configure-builds/troubleshooting-tips/#large-files-or-sites
- Netlify support forum, max object size: https://answers.netlify.com/t/what-is-the-maximum-allowed-object-size/145182
- Netlify Custom headers: https://docs.netlify.com/manage/routing/headers/
- Netlify Caching overview: https://docs.netlify.com/build/caching/caching-overview/
- Netlify Deploy overview: https://docs.netlify.com/deploy/deploy-overview/
- Netlify File-based configuration: https://docs.netlify.com/build/configure-builds/file-based-configuration/
- MDN `WebAssembly.instantiateStreaming()`: https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/instantiateStreaming_static
- OpenCV Build OpenCV.js (`--disable_single_file`): https://docs.opencv.org/4.13.0/d4/da1/tutorial_js_setup.html
