# netlify.toml basics, caching and the 10 MB file guidance

**Sources** (quotes collected for docs/04-netlify-deployment.md, re-checked in this session where noted):
- Netlify, *File-based configuration*: https://docs.netlify.com/build/configure-builds/file-based-configuration/
- Netlify, *Caching overview*: https://docs.netlify.com/build/caching/caching-overview/
- Netlify, *Build troubleshooting tips → Large files or sites*: https://docs.netlify.com/build/configure-builds/troubleshooting-tips/#large-files-or-sites
- Netlify, *Deploy overview*: https://docs.netlify.com/deploy/deploy-overview/

## Build settings
```toml
[build]
  publish = "public"
  command = ""
```
- `netlify.toml` in the repo root overrides the build settings in the Netlify UI.
- No build command means files are deployed exactly as committed. Don't name a build command `build`; leave it empty.

## Caching defaults
- Netlify serves static files with:
  ```
  Cache-Control: public, max-age=0, must-revalidate
  Netlify-CDN-Cache-Control: public, s-maxage=31536000, must-revalidate
  ```
  The browser revalidates every time, while the CDN keeps the file.
- "To support atomic deploys, all new deploys invalidate the cache for the given deploy context by default." So every push to `main` goes live in full; there is no mix of old and new files from the CDN.
- Add long `max-age` / `immutable` **only** to files whose name changes when the content changes (`/vendor/opencv-4.13.0.js.gz`).

## Large files
- "Files over 10 MB in size are not well-supported by our CDN and may fail to upload to our system, causing your entire deploy to fail."
- `opencv.js` 4.13.0 is 10,964,323 bytes (over the limit). gzip -9 gives 3,543,358 bytes, which is what we ship. `../examples/03-check-asset-sizes.sh` enforces the rule before every deploy.
