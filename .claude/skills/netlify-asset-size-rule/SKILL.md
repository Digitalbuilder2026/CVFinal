---
name: netlify-asset-size-rule
description: "The 10 MB per-file rule on Netlify and how this app meets it (ship opencv-4.13.0.js.gz at 3.54 MB, never the 10.96 MB raw file). Use when adding large assets or before every deploy."
metadata:
  roster-id: "S33"
  owner: "netlify-deploy-engineer"
  used-by: "wasm-expert, qa-test-engineer, netlify-deploy-engineer"
---
# The 10 MB asset rule

- Netlify: *"Files over 10 MB in size are not well-supported by our CDN and may fail to upload… causing your entire deploy to fail."*
- Raw `opencv.js` 4.13.0 = **10,964,323 bytes**, which is over the limit. Ship `public/vendor/opencv-4.13.0.js.gz` (gzip -9) = **3,543,358 bytes** instead.

To create it, get `opencv.js` from the 4.13.0 release asset `opencv-4.13.0-docs.zip` (`js/bin/opencv.js`), then:
```bash
gzip -9 -c opencv.js > public/vendor/opencv-4.13.0.js.gz
```

Pre-deploy check (fails if any file is ≥ 10 MB):
```bash
find public -type f -size +9500k -print
```

The loader (skill `opencv-loading-readiness`) checks the gzip magic bytes, so the raw file would still work locally if needed. Never commit the raw file to `public/`.
