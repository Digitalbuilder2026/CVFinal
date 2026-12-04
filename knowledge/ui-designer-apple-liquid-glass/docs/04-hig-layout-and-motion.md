# Layout and Motion (Apple HIG)

**Sources:**
- Apple HIG, *Layout*: https://developer.apple.com/design/human-interface-guidelines/layout
- Apple HIG, *Motion*: https://developer.apple.com/design/human-interface-guidelines/motion
- Apple HIG, *Buttons* (hit targets): https://developer.apple.com/design/human-interface-guidelines/buttons

## Layout
- "Order content by relative importance." "Group related items." "Use progressive disclosure to make layouts cleaner."
- **"Differentiate controls from content."** This is the same idea as Liquid Glass sitting above the content layer.
- "Design a layout that adapts gracefully and consistently." "Be prepared for text-size changes."
- "Determine layout based on size classes, not device type or orientation." On the web, use container and viewport width breakpoints, not user-agent checks.
- Buttons: "a button needs a hit region of at least 44x44 pt."

## Motion
- "Add motion purposefully, supporting the experience without overshadowing it."
- **"Make motion optional."** Don't use motion as the only way to communicate information. On the web, honor `prefers-reduced-motion`.
- "Aim for brevity and precision in feedback animations." "Generally avoid adding motion to UI interactions that occur frequently", such as every slider tick.
- "Let people cancel motion."

## Applied
- Grid: stage (before/after) and controls side by side at ≥ 900 px, stacked below that. Space on an 8-pt grid (4-pt half steps).
- Corner radii are concentric: panel 24, control 12, and the inner selected segment uses `calc(12px - 2px)` inside 2 px padding.
- Motion tokens: 150 ms for state changes, 250 ms for panels, ease-out. Turn them off under `prefers-reduced-motion`. Never animate the blur radius (GPU-heavy).
