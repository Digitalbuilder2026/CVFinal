---
name: html-css-layout
description: "Semantic, responsive HTML and modern CSS layout for the single-page app (Grid/Flexbox, phone to desktop, no framework). Use when building or reviewing markup and styles."
metadata:
  roster-id: "S21"
  owner: "frontend-engineer"
  used-by: "ui-designer-apple-liquid-glass, ux-designer-apple-hig, frontend-engineer"
---
# HTML & CSS layout

- One page, `public/index.html`, semantic landmarks:
  - `<header>` (app title, status pill)
  - `<main>` (drop zone, before/after stage, controls panel)
  - `<aside>` or a section for the gallery
  - `<dialog>` for settings and help
- Layout:
  - CSS Grid for the page: stage + controls side by side at ≥ 900 px, stacked below that.
  - Flexbox inside components.
- Use CSS custom properties from `public/css/tokens.css` (Sable owns them); component styles go in `public/css/app.css`.
- Use real controls: `<input type="file">` (also drag-and-drop), `<input type="range">` with a visible `<output>`, `<button>`, a segmented control built from radio inputs.
- Images: `max-inline-size: 100%`, keep the aspect ratio, `image-rendering: pixelated` for pixel art.
- ASCII output goes in a `<pre>` in a monospace font with `white-space: pre`, scrollable, font size auto-fitted to the column count.
- No CSS framework, no web fonts that require third-party hosts (use system fonts: `-apple-system, BlinkMacSystemFont, "SF Pro", system-ui, sans-serif`).
