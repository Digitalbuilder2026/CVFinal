---
name: cv-fundamentals
description: "Core computer-vision concepts behind the app's pipelines (colour spaces, smoothing, edges, thresholds, contours, colour quantization). Use when choosing or explaining an image-processing step."
metadata:
  roster-id: "S11"
  owner: "opencv-js-expert"
  used-by: "opencv-js-expert, wasm-expert, qa-test-engineer"
---
# Computer vision fundamentals

- **Colour spaces:** RGB(A) for display and k-means. Grayscale (luma) for ASCII, edges and thresholds.
- **Smoothing:**
  - Gaussian blur removes noise before downscaling and Canny.
  - Median blur kills speckle.
  - The bilateral filter smooths flat areas but keeps edges (a cartoon look; slow with d > 5).
- **Downsampling:** use area averaging (`INTER_AREA`) to avoid aliasing. Nearest-neighbour upscaling keeps hard pixel edges.
- **Edges:** Canny = Gaussian → Sobel gradient → non-max suppression → hysteresis (t1 low, t2 high; a ratio of about 1:2–1:3).
- **Thresholds:**
  - Global or Otsu for even lighting.
  - Adaptive (mean/Gaussian, odd block size) for uneven lighting and the 1-bit style.
- **Contours:** boundaries of white regions in a binary image. `approxPolyDP` simplifies them. A 4-point approximation of the largest contour is a document or poster candidate.
- **Colour quantization:** k-means clusters pixel colours into K centres (a palette). Fixed retro palettes map each pixel to the nearest palette colour.
- Course deck: *"Edges are clues, not understanding."* Pipelines must degrade gracefully (e.g. no 4-corner contour → skip auto-crop).
