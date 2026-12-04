---
name: pixel-ascii-algorithms
description: "The app's art algorithms: pixel-art (downscale, palette, nearest upscale, outlines, dithering) and ASCII-art (grayscale, char aspect, brightness ramps, edge chars). Use when implementing or tuning the art styles."
metadata:
  roster-id: "S12"
  owner: "opencv-js-expert"
  used-by: "opencv-js-expert, wasm-expert"
---
# Pixel-art & ASCII-art algorithms

Contract v1 settings (docs/build/contract.md) are fixed. Pixel: `{ pixelSize: 2–32 (default 8), colors: 2–32 (default 16), outline: bool }`; the output is the same size as the input (nearest-neighbour upscale back) with a hex `palette`. ASCII: `{ columns: 40–200 (default 100), invert: bool }`. Anything below marked "optional" (fixed palettes, dithering, ramp choice, edge characters) is NOT in the contract; do not add settings without the orchestrator.

## Pixel art (settings: `pixelSize`, `colors`, `outline`)
1. Optional pre-blur (3×3) to reduce noise.
2. Downscale by `pixelSize` (width / pixelSize, proportional height) with `INTER_AREA`.
3. Palette:
   - `auto`: k-means with K = `colors` (attempts 3, KMEANS_PP_CENTERS).
   - Fixed palette: nearest colour by squared RGB distance.
4. Optional Floyd–Steinberg dithering (error diffusion 7/16, 3/16, 5/16, 1/16) toward the chosen palette.
5. Optional outline: Canny on the small grayscale image, then darken the edge pixels.
6. Upscale by an integer factor with `INTER_NEAREST`; the result is a PNG Blob.

## ASCII art (settings: `columns` 40–200, `invert`)
1. Grayscale, light blur, optional CLAHE/`equalizeHist` for contrast.
2. `rows = round(columns × (h / w) × 0.5)`: characters are about twice as tall as they are wide.
3. Downscale to columns × rows with `INTER_AREA`.
4. Map brightness to the ramp: `ramp[floor(v / 256 × ramp.length)]`.
   - Default ramp, dark to light: `@%#*+=-:. `
   - `invert` reverses it, for dark backgrounds.
5. Optional edge characters: where Canny fires, use the gradient direction to pick `| / - \`.
6. Output: plain text (monospace) plus an optional PNG render. Cap at 200 columns so the DOM stays fast.

Keep functions pure: `(ImageData, settings) → { pngBlob | text, ms }`.
