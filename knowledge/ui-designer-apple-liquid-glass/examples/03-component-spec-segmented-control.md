# Example 03: a component spec (Segmented control: Pixel | ASCII)

How a finished spec from Sable looks. `frontend-engineer` builds from it; Wren reviews the accessibility notes.
Grounded in Apple HIG *Segmented controls* (https://developer.apple.com/design/human-interface-guidelines/segmented-controls): "Use a segmented control to provide closely related choices that affect an object, state, or view"; "Limit the number of segments"; "Prefer using either text or images, not a mix of both"; "Use nouns or noun phrases for segment labels."

| Field | Spec |
|---|---|
| Purpose | Choose the art style for the current photo. Changing it re-renders immediately. |
| Anatomy | Track (fill `rgb(120 120 128 / .16)`, radius `--radius-control`, 2 px padding) → 2 equal segments → selected thumb (`--glass-highlight` + 1 px shadow, radius `calc(var(--radius-control) - 2px)`). |
| Labels | "Pixel", "ASCII": text only, nouns, equal width. |
| Size | Height `--hit-target` (44 px); full width of the control panel. |
| Type | `--text-body`; selected segment 600 weight (weight + thumb, never color alone). |
| States | default · hover (thumb 4% darker) · pressed (scale .98, `--motion-fast`) · focus-visible (3 px `--color-accent` outline, 2 px offset) · disabled while OpenCV loads (opacity .4, `aria-disabled`) |
| Motion | Thumb slides `--motion-base` `--ease-out`; no slide under `prefers-reduced-motion`. |
| Markup | `<fieldset>` + `<legend>Style</legend>` + two `<input type="radio">` inside `<label>`s. Native radios give arrow-key navigation and screen-reader semantics for free. |
| Tokens used | `--radius-control`, `--hit-target`, `--text-body`, `--glass-highlight`, `--color-accent`, `--motion-fast`, `--motion-base`, `--ease-out` |
| Contrast | Label vs glass ≥ 4.5:1 in light and dark (verified for `--color-text` in example 02: 10.05 light / 8.81 dark). |
| Don't | Add a third segment, mix icons and text, or put glass on the selected thumb over the artwork. |

Live reference implementation: `02-glass-panel.html` (`.segmented`).
