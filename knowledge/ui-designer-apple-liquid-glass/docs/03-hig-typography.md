# Typography (Apple HIG)

**Source:** Apple HIG, *Typography*: https://developer.apple.com/design/human-interface-guidelines/typography

## Key rules
- "Use font sizes that most people can read easily." "In general, avoid light font weights."
- "Adjust font weight, size, and color as needed to emphasize important information and help people visualize hierarchy."
- "Minimize the number of typefaces you use, even in a highly customized interface."
- The system fonts are San Francisco (SF Pro, SF Mono, …) and New York. They are available from Ultralight to Black.
- "Consider using the built-in text styles" (Large Title, Title, Headline, Body, Footnote, …). Don't embed system fonts; access them through the system.
- Dynamic Type: "Make sure your app's layout adapts to all font sizes" and "Keep text truncation to a minimum as font size increases."

## Web translation for this app
- Stack: `-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif`. This gives SF on Apple devices and the native UI font elsewhere, with no web-font download (which also keeps us offline-friendly).
- Monospace for ASCII: `ui-monospace, "SF Mono", Menlo, Consolas, monospace`.
- Scale, based on iOS default text styles: Large Title 34/41 bold, Title 22/28 semibold, Body 17/22 regular, Footnote 13/18. Use `rem` in the app so browser zoom and text size settings still work.
- One family plus one monospace. Create hierarchy with weight and color (`--color-text-2`), not more fonts.
