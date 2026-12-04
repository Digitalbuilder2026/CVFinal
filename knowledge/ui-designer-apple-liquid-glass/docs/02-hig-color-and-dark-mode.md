# Color and Dark Mode (Apple HIG)

**Sources:**
- Apple HIG, *Color*: https://developer.apple.com/design/human-interface-guidelines/color
- Apple HIG, *Dark Mode*: https://developer.apple.com/design/human-interface-guidelines/dark-mode

## Color: key rules
- "Avoid using the same color to mean different things." Use color consistently for status and interactivity.
- "Make sure all your app's colors work well in light, dark, and increased contrast contexts."
- **Inclusive color:** "Avoid relying solely on color to differentiate between objects, indicate interactivity, or communicate essential information." Add text labels or glyph shapes.
- Use semantic (dynamic) colors defined "by its purpose, rather than its appearance". Don't redefine meanings; for example, don't use secondary label color as a background.
- **Liquid Glass color:** glass "has no inherent color, and instead takes on colors from the content directly behind it."
  - "Apply color sparingly to the Liquid Glass material."
  - "To emphasize primary actions, apply color to the background rather than to symbols or text", as prominent buttons do with the accent color.
- "If your app features colorful backgrounds or visually rich content, prefer a monochromatic appearance for toolbars and tab bars."

## Dark Mode: key rules
- "Avoid offering an app-specific appearance setting." Follow the system setting. On the web that means `prefers-color-scheme`.
- "Ensure that your app looks good in both appearance modes."
- Dark colors "aren't necessarily inversions of their light counterparts."
- **Contrast:** "At a minimum, make sure the contrast ratio between colors is no lower than 4.5:1. For custom foreground and background colors, strive for a contrast ratio of 7:1, especially in small text."
- "Soften the color of white backgrounds" in dark contexts, for example by slightly darkening a white image.
- Test with Increase Contrast and Reduce Transparency turned on. On the web, that's `prefers-contrast: more` and `prefers-reduced-transparency: reduce`.

## Applied in our tokens
- One set of variable names, with light and dark values: `--color-text`, `--color-text-2`, `--color-accent`, `--glass-bg` (`../examples/01-tokens.css`).
- The accent fills the primary button background (Choose photo / Save), with white or black label text for at least 4.5:1.
- There is no in-app theme switch; we follow `prefers-color-scheme`.
