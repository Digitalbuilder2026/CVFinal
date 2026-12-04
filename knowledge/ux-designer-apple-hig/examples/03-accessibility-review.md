# Example 03: an accessibility review report (Wren signs off the build)

A completed review in the expected format: each finding cites the guideline, the evidence and the owner.
Guidelines: Apple HIG *Accessibility* (https://developer.apple.com/design/human-interface-guidelines/accessibility), MDN ARIA status role.

**Build reviewed:** knowledge examples (`frontend-engineer/examples/*`, `ui-designer-apple-liquid-glass/examples/02-glass-panel.html`)
**Result:** PASS with 2 follow-ups

| # | Check | Guideline | Evidence | Result | Owner |
|---|---|---|---|---|---|
| 1 | Text contrast on glass ≥ 4.5:1, light + dark | HIG contrast table (≤17 pt → 4.5:1); "check … both light and dark" | Example 02 contrast check: text 10.05/8.81, secondary 5.37/5.70, link 4.67/4.62 | Pass | Sable |
| 2 | Controls ≥ 44×44 | HIG Buttons "hit region of at least 44x44 pt" | `--hit-target: 44px` on segments, primary button, slider block size | Pass | FE |
| 3 | Keyboard only: upload → slider → result | HIG "use the keyboard alone" | Slider moved with ArrowRight in QA run; file input is a native `<input type=file>` | Pass | FE |
| 4 | Status announced without moving focus | MDN status role: implicit `aria-live="polite"`; "Do not give focus to the status" | `#status` has `role="status"`; focus stays on the slider | Pass | FE |
| 5 | Not color alone | HIG "Convey information with more than color alone" | Selected segment = thumb + 600 weight | Pass | Sable |
| 6 | Result image alt text describes the output | HIG "Describe your app's interface and content" | Example 01 sets alt "Processed version, 2048 by 1024 pixels". Follow-up: include style + colours in the real app. | Follow-up | FE |
| 7 | Reduced motion / transparency | HIG "Make motion optional" | Media queries present in example 02 | Pass | Sable |
| 8 | Error copy has a next step | HIG Writing "be clear about what someone can do" | Example 01 error: "Couldn't process this photo: … Try another file." Follow-up: replace the raw message with the copy table in example 02. | Follow-up | FE |

Hand-off: STATUS done; NEXT frontend-engineer for #6 and #8 (copy from `02-states-and-microcopy.md`).
