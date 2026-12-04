# Accessibility (Apple HIG)

**Source:** Apple HIG, *Accessibility*: https://developer.apple.com/design/human-interface-guidelines/accessibility

## Vision
- "Support larger text sizes." "Bear in mind that font weight can also impact how easy text is to read."
- **"Strive to meet color contrast minimum standards."** Accessibility Inspector uses WCAG Level AA:

  | Text size | Text weight | Minimum contrast ratio |
  |---|---|---|
  | Up to 17 pts | All | 4.5:1 |
  | 18 pts | All | 3:1 |
  | All | Bold | 3:1 |

  "If your app supports Dark Mode, make sure to check the minimum contrast in both light and dark appearances."
- "Convey information with more than color alone."
- "Describe your app's interface and content for VoiceOver." On the web, that means accessible names, alt text and live regions.

## Mobility
- "Offer sufficiently sized controls." "Consider spacing between controls as important as size."
- "Support simple gestures for common interactions." "Offer alternatives to gestures." Drag-and-drop must have a button alternative.

## Speech / keyboard
- "Let people use the keyboard alone to navigate and interact with your app."

## Cognitive
- "Keep actions simple and intuitive." "Minimize use of time-boxed interface elements."
- "Be cautious with fast-moving and blinking animations."

## Applied to Pixel Art & ASCII Art Studio
- Every action can be reached by Tab in a logical order: upload → style → sliders → Save → gallery.
- Status changes ("OpenCV ready", "Processing…", "Saved") are announced through a single `role="status"` region. See `05-mdn-aria-status-role.md`.
- The result image's alt text describes the output ("Pixel art version, 64 by 48 blocks, 8 colours"). The ASCII `<pre>` gets an `aria-label` summary.
- No auto-dismissing toasts for errors; they stay until the user acts (no time-boxed elements).
