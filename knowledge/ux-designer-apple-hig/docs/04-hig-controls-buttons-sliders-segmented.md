# Controls: buttons, sliders, segmented controls (Apple HIG)

**Sources:**
- Apple HIG, *Buttons*: https://developer.apple.com/design/human-interface-guidelines/buttons
- Apple HIG, *Sliders*: https://developer.apple.com/design/human-interface-guidelines/sliders
- Apple HIG, *Segmented controls*: https://developer.apple.com/design/human-interface-guidelines/segmented-controls

## Buttons
- "A button initiates an instantaneous action."
- "As a general rule, a button needs a hit region of at least 44x44 pt."
- "Always include a press state for a custom button."
- "Use a button that has a prominent visual style for the most likely action in a view." "Use style, not size, to visually distinguish the preferred choice."
- "Ensure that each button clearly communicates its purpose." "Consider using text when a short label communicates more clearly than an icon."
- "Assign the primary role to the button people are most likely to choose." "Don't assign the primary role to a button that performs a destructive action."

## Sliders
- "A slider is a horizontal track with a control, called a thumb, that people can adjust between a minimum and maximum value."
- "Use familiar slider directions": minimum on the left, maximum on the right.
- "Consider supplementing a slider with a corresponding text field and stepper." On the web, show the current value in an `<output>`; arrow keys give fine steps.

## Segmented controls
- "Use a segmented control to provide closely related choices that affect an object, state, or view."
- "Limit the number of segments in a control." "In general, keep segment size consistent."
- "Prefer using either text or images, not a mix of both." "Use nouns or noun phrases for segment labels."

## Applied
- There is one primary (prominent) button per view: **Choose photo** until a render exists, then **Save**. Our shipped spec has no Convert button: a photo renders automatically and every control change re-renders.
- Mode switcher: a segmented control with "Pixel | ASCII".
- Sliders show their value: Pixel size (2–32), Colours (2–32), Outline (switch), ASCII Columns (40–200), Invert (switch). The shipped v1 has no advanced options, so no "More options" disclosure (docs/design/ux-spec.md §2.2).
