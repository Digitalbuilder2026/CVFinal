---
name: css-glass-effects
description: "Implementing Liquid Glass surfaces in CSS (backdrop-filter, layered translucency, highlights) with fallbacks and reduced-transparency/motion support. Use when styling glass panels or controls."
metadata:
  roster-id: "S24"
  owner: "ui-designer-apple-liquid-glass"
  used-by: "ui-designer-apple-liquid-glass, frontend-engineer"
---
# Glass effects in CSS

```css
.glass {
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-panel), inset 0 1px 0 rgb(255 255 255 / 0.5); /* top highlight */
}
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass { background: color-mix(in srgb, var(--color-bg) 92%, transparent); }
}
@media (prefers-reduced-transparency: reduce) { .glass { background: var(--color-bg); backdrop-filter: none; } }
@media (prefers-reduced-motion: reduce) { * { transition-duration: 0ms !important; animation: none !important; } }
```

Rules:
- Glass goes over **content** (a soft gradient or the user's image), never glass on glass more than two layers deep.
- Text on glass must still meet WCAG contrast (check it in both light and dark). Add a tint if it doesn't.
- `backdrop-filter` is GPU-heavy: limit it to a few large surfaces. Don't animate the blur radius.
- Never put glass over the pixel-art output itself; the art stays crisp and untouched.
