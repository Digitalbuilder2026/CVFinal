---
name: performance-measurement
description: "Measuring and displaying processing speed (performance.now around the full pipeline, debouncing, one job at a time) to demonstrate Wasm speed. Use when optimizing or showing timings."
metadata:
  roster-id: "S17"
  owner: "wasm-expert"
  used-by: "wasm-expert, frontend-engineer"
---
# Performance measurement

- Time inside the worker with `performance.now()` around the **whole** job: decode input → OpenCV → encode PNG. Return `ms`.
- Also time the round trip on the page (post → result) and show both: `OpenCV 39 ms · total 85 ms`.
- Keep an in-memory list of the last 20 timings and show the median, which is more stable than a single run.
- Before optimizing, measure. Typical wins:
  - smaller input (≤ 2048 px);
  - fewer k-means attempts;
  - reusing Mats inside one job;
  - avoiding per-pixel JS loops when an OpenCV call or `cv.LUT` exists.
- Debounce sliders (~150 ms), and never queue more than one pending job.
- Reference numbers (headless Chromium, 640×480): full pixel pipeline ~39 ms; OpenCV ready ~0.2 s after the script loads.
