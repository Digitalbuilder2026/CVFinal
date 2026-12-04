---
name: retro-palettes
description: "Exact RGB values for the app's fixed retro palettes (Game Boy, PICO-8) and how to map pixels to the nearest palette colour. Use when implementing or reviewing fixed-palette pixel art."
metadata:
  owner: "opencv-js-expert"
---
# Retro palettes

| Palette | Colours (hex) |
|---|---|
| gameboy | `#0f380f #306230 #8bac0f #9bbc0f` |
| pico8 (first 8) | `#000000 #1d2b53 #7e2553 #008751 #ab5236 #5f574f #c2c3c7 #fff1e8` |

Nearest colour = smallest squared RGB distance. Precompute the palette as a flat Int32Array; loop pixels once.
Keep this file short; link to `docs/01-opencv-js-functions-and-loading.md` for the pipeline.
