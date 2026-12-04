# CSS used to build glass: backdrop-filter and reduced motion (MDN)

**Sources:**
- MDN, `backdrop-filter`: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter
- MDN, `prefers-reduced-motion`: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion

## backdrop-filter
- "lets you apply graphical effects such as blurring or color shifting to the area behind an element."
- "Because it applies to everything *behind* the element, to see the effect the element or its background needs to be transparent or partially transparent." That is why `--glass-bg` has alpha.
- It takes filter functions such as `blur()` and `saturate()`, alone or combined: `backdrop-filter: blur(24px) saturate(180%)`.
- Safari historically needed `-webkit-backdrop-filter`, so ship both, plus an `@supports not (...)` fallback with a near-opaque background.

## prefers-reduced-motion
- "used to detect if a user has enabled a setting on their device to minimize the amount of non-essential motion."
- `reduce` means the user asked for less motion. Remove or shorten transitions and animations:
  ```css
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
  ```

## Also in the example
- `prefers-reduced-transparency: reduce` swaps glass for a solid surface (Apple: test with Reduce Transparency on).
- `prefers-color-scheme: dark` provides the dark token set.
