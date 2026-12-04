# Materials and Liquid Glass (Apple HIG)

**Source:** Apple Human Interface Guidelines, *Materials*: https://developer.apple.com/design/human-interface-guidelines/materials

## What the guidelines say
- A material "creates a sense of depth, layering, and hierarchy between foreground and background elements."
- Apple has two kinds:
  - **Liquid Glass**: "a dynamic material that unifies the design language across Apple platforms, allowing you to present controls and navigation without obscuring underlying content."
  - **Standard materials**: these "help with visual differentiation within the content layer."
- Liquid Glass "forms a distinct functional layer for controls and navigation elements, like tab bars and sidebars, that floats above the content layer."
- **"Don't use Liquid Glass in the content layer."** It "works best when it provides a clear distinction between interactive elements and content." Use standard materials for content-layer elements such as app backgrounds.
- **"Use Liquid Glass effects sparingly."** "Overusing this material in multiple custom controls can provide a subpar user experience by distracting from that content."
- There are two variants:
  - **Regular** "blurs and adjusts the luminosity of background content to maintain legibility." Use it when the content behind might cause legibility problems.
  - **Clear** is "highly translucent," for components "that float above media backgrounds, such as photos and videos." It may need a dimming layer: "If the underlying content is bright, consider adding a dark dimming layer of 35% opacity."
- Contrast versus context:
  - "Thicker materials, which are more opaque, can provide better contrast for text and other elements with fine features."
  - "Thinner materials, which are more translucent, can help people retain their context."

## What this means for Pixel Art & ASCII Art Studio (web)
- Glass is for the **chrome only**: the control panel, the top bar, the segmented control and the gallery drawer. The pixel art, the ASCII art and the original photo sit in the content layer and stay crisp, with no blur over them.
- On the web, Liquid Glass is approximated with `backdrop-filter: blur() saturate()`, a translucent tint, a 1 px light border and an inner top highlight. See `../examples/02-glass-panel.html`.
- Use the **regular** variant (the more opaque tint). Our controls carry text and sliders over any user photo, which is the legibility case Apple names.
- **Measured in our example:** at 55–62% opacity, secondary text fell to about 2.5:1 over dark content. 78% (light) and 82% (dark) passed 4.5:1 against every backdrop we tested. See `../examples/01-tokens.css`.
- The art is the hero ("deference"). Use at most two glass surfaces on screen at once, and never stack glass more than two layers deep.
