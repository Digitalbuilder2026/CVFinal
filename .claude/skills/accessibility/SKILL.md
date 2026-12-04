---
name: accessibility
description: "Accessibility requirements for the app (WCAG AA contrast incl. on glass, keyboard/focus order, ARIA live status, labels, alt text, reduced motion/transparency). Use when designing, building or testing UI."
metadata:
  roster-id: "S25"
  owner: "ux-designer-apple-hig"
  used-by: "ui-designer-apple-liquid-glass, ux-designer-apple-hig, qa-test-engineer"
---
# Accessibility (WCAG 2.2 AA)

- **Contrast:** text ≥ 4.5:1 (large text ≥ 3:1), measured on the glass surface over the worst-case background.
- **Keyboard:**
  - Every action is reachable with Tab/Shift+Tab, in a logical order (upload → mode → sliders → convert → save → gallery).
  - The visible focus ring uses `--color-accent`.
  - Enter or Space activates; Escape closes dialogs.
- **Labels:**
  - Every input has a `<label>`; sliders show their value in an `<output>`.
  - Icon-only buttons get `aria-label`.
- **Status:** one `role="status"` (`aria-live="polite"`) region announces "OpenCV ready", "Processing…", "Saved", and errors (assertive for errors).
- **Images:** the original gets alt "Original photo"; results get "Pixel art version, 64 by 48 blocks, 8 colours". ASCII `<pre>` gets an `aria-label` summary.
- **Drop zone:** also a real `<input type="file">` button; drag-and-drop is never the only way.
- Respect `prefers-reduced-motion` and `prefers-reduced-transparency`.
- Touch targets ≥ 44×44 px. Never use colour alone to show state.
- Test: keyboard-only pass, plus an axe-core run in Playwright (qa-test-engineer).
