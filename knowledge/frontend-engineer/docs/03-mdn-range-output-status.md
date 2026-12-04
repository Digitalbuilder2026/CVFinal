# Controls: <input type="range">, <output> and the status region (MDN)

**Sources:**
- MDN, `<input type="range">`: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/range
- MDN, `<output>`: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/output
- MDN, ARIA `status` role: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/status_role

## range
- It lets the user "specify a numeric value which must be no less than a given value, and no more than another given value. The precise value, however, is not considered important."
- "Because this kind of widget is imprecise, it should only be used if the control's exact value isn't important." So we always show the exact value next to it.
- "The value will be a multiple of `step`. The default is 1." Arrow keys move one step, so keyboard users can set exact values.

## output
- "a container element into which a site or app can inject the results of a calculation or the outcome of a user action."
- `for`: "A space-separated list of other elements' ids, indicating that those elements contributed input values."
- Pattern: `<input id="blocks" type="range"> <output for="blocks">64</output>`. Update `output.value` on every `input` event (cheap); debounce the expensive job.

## status
- "Elements with the role status have an implicit `aria-live` value of `polite`." "Do not give focus to the status when its content updates."

## Verified (`../examples/02-slider-debounce`)
15 rapid ArrowRight presses produced **1** job, with the final value (79). The `<output>` showed 79, and the status region announced the update without moving focus.
