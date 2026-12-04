---
name: design-tokens
description: "Design tokens and component specs as CSS custom properties (color, glass, radius, shadow, spacing, type scale, motion) with light/dark variants. Use when defining or consuming the visual system."
metadata:
  roster-id: "S23"
  owner: "ui-designer-apple-liquid-glass"
  used-by: "ui-designer-apple-liquid-glass, ux-designer-apple-hig, frontend-engineer"
---
# Design tokens & component specs

The single source of truth is `public/css/tokens.css` (owner: Sable). The front-end only consumes tokens and never hard-codes values.

```css
:root {
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-6: 24px; --space-8: 32px;
  --radius-control: 12px; --radius-panel: 24px; --radius-pill: 999px;
  --font-ui: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
  --font-mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
  --text-title: 600 22px/28px var(--font-ui); --text-body: 400 17px/22px var(--font-ui);
  --glass-bg: rgb(255 255 255 / 0.78); --glass-border: rgb(255 255 255 / 0.65);
  --glass-blur: 24px; --glass-saturate: 180%; --shadow-panel: 0 8px 32px rgb(0 0 0 / 0.12);
  --color-bg: #f2f2f7; --color-text: #1c1c1e; --color-text-2: #48484d; --color-accent: #004ea8;
  --color-on-accent: #fff; --color-danger: #c4271c; --motion-fast: 150ms; --motion-base: 250ms; --ease-out: cubic-bezier(.2,.8,.2,1);
}
@media (prefers-color-scheme: dark) { :root {
  --glass-bg: rgb(28 28 30 / 0.82); --glass-border: rgb(255 255 255 / 0.12);
  --color-bg: #000; --color-text: #f5f5f7; --color-text-2: #c7c7cc;
  --color-accent: #79b8ff; --color-on-accent: #000; } }
```

These values are contrast-tested: glass at 55–62% opacity failed WCAG AA (2.5:1) over dark artwork. Proof: `knowledge/ui-designer-apple-liquid-glass/examples/02-glass-panel.html` (`node scripts/run_knowledge_examples.js contrast`). Don't lower the glass opacity without re-running it.

Every component spec lists: purpose, anatomy, states (default, hover, pressed, focus, disabled, loading, error), tokens used, and its accessibility notes (from Wren).
