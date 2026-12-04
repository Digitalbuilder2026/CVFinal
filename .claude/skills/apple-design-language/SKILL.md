---
name: apple-design-language
description: "Apple design language for this app: Human Interface Guidelines principles (clarity, deference, depth) and the Liquid Glass material style, SF-style typography, spacing and motion. Use when designing or reviewing the interface."
metadata:
  roster-id: "S22"
  owner: "ui-designer-apple-liquid-glass"
  used-by: "ui-designer-apple-liquid-glass, ux-designer-apple-hig, frontend-engineer"
---
# Apple design language (HIG + Liquid Glass)

**Principles:**
- **Clarity**: legible text, obvious controls.
- **Deference**: the user's art is the hero; the chrome recedes.
- **Depth**: layered translucent surfaces show hierarchy.

**Liquid Glass:**
- Controls and panels float on translucent, blurred, lightly tinted glass above the content.
- Specular highlights and soft shadows.
- Shapes are concentric, with consistent corner radii (panel 24 px, control 12 px, pill 999 px).

**Typography:** system font stack (SF Pro on Apple devices). Large title 34/41, title 22/28, body 17/22, footnote 13/18, with semibold for emphasis. Monospace for ASCII: `ui-monospace, "SF Mono", Menlo, monospace`.

**Layout and controls:**
- 8-pt spacing grid.
- 44×44 pt minimum hit targets.
- Segmented control for Pixel | ASCII; sliders with live values.
- One primary action per view (Choose photo → Save).

**Motion:** short (150–300 ms), ease-out spring-like transitions. Respect `prefers-reduced-motion`.

**Appearance:** light and dark modes from the same tokens; accent colour used sparingly for the primary action and focus.

Don't copy Apple logos, product names, icons or screenshots. Be inspired by the style only.
