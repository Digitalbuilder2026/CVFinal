---
name: wasm-memory-management
description: "Mandatory cv.Mat / MatVector cleanup with try/finally, heap-ceiling awareness and leak checks for OpenCV.js. Use whenever code creates OpenCV objects."
metadata:
  roster-id: "S14"
  owner: "wasm-expert"
  used-by: "opencv-js-expert, wasm-expert"
---
# Wasm memory management

The JS garbage collector **never** frees OpenCV memory. Every object you create must be `.delete()`d.

```js
function withMats(fn) {
  const mats = [];
  const track = (m) => (mats.push(m), m);
  try { return fn(track); }
  finally { for (const m of mats) if (!m.isDeleted()) m.delete(); }
}
// usage: withMats(track => { const g = track(new cv.Mat()); ... return plainResult; });
```

Delete these:
- `cv.Mat`, `cv.MatVector`
- **every Mat returned by `vec.get(i)`**
- Mats from `matFromArray` / `matFromImageData`
- the `getPerspectiveTransform` result
- `cv.CLAHE` objects

Don't delete: `cv.Size`, `cv.Point`, `cv.Scalar`, `cv.TermCriteria` (plain JS objects).

Rules:
- Never return a Mat out of a pipeline. Return Blobs, text or numbers.
- Downscale input to a ≤ 2048 px long side; the heap ceiling is 1024 MB.
- Leak check: log `cv.HEAPU8.length` before and after 50 runs. It must not keep growing. (Verified: 40 × 4 MB Mats without delete = +128 MB.)
