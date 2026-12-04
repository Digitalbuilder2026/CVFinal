---
name: opencv-js-api
description: "OpenCV.js 4.13 API rules and exact signatures used by this app (Mat types, RGBA order, resize, cvtColor, GaussianBlur, Canny, kmeans, findContours, approxPolyDP, perspective warp, adaptiveThreshold, imshow). Use when writing or reviewing OpenCV.js code."
metadata:
  roster-id: "S9"
  owner: "opencv-js-expert"
  used-by: "opencv-js-expert, wasm-expert"
---
# OpenCV.js API (4.13)

Full reference: `docs/01-opencv-js-functions-and-loading.md`.

```js
cv.matFromImageData(imgData)          // worker-safe input -> CV_8UC4 (RGBA)
cv.imread(el) / cv.imshow(canvas, m)  // MAIN THREAD ONLY (need the DOM)
cv.cvtColor(src, dst, cv.COLOR_RGBA2GRAY | cv.COLOR_RGBA2RGB)
cv.GaussianBlur(src, dst, new cv.Size(k, k), 0, 0, cv.BORDER_DEFAULT)  // k odd
cv.resize(src, dst, new cv.Size(w, h), 0, 0, cv.INTER_AREA)            // shrink
cv.resize(src, dst, new cv.Size(W, H), 0, 0, cv.INTER_NEAREST)         // pixel upscale
cv.Canny(gray, edges, t1, t2)
cv.adaptiveThreshold(gray8u, dst, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, block /*odd*/, C)
cv.kmeans(samplesCV_32F_Nx3, K, labels, new cv.TermCriteria(cv.TermCriteria_EPS + cv.TermCriteria_MAX_ITER, 10, 1.0), 3, cv.KMEANS_PP_CENTERS, centers)
cv.findContours(binary, contours /*MatVector*/, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)
cv.approxPolyDP(cnt, approx, 0.02 * cv.arcLength(cnt, true), true)
cv.getPerspectiveTransform(src4x1_32FC2, dst4x1_32FC2); cv.warpPerspective(src, dst, M, dsize)
```

Rules:
- Images are **RGBA**, not BGR. Use `COLOR_RGBA2*`.
- Blur and median kernel sizes and the `adaptiveThreshold` `blockSize` must be **odd**.
- `findContours` and `adaptiveThreshold` need 8-bit single-channel input.
- `kmeans` labels are `CV_32S` (`labels.data32S`); centers are `CV_32F` (`centers.data32F`).
- `imencode`/`imdecode` are **not** in the build. Encode PNGs with `OffscreenCanvas.convertToBlob`.
- When an operation fails, log `mat.type()`, `mat.channels()` and `mat.size()` first.
