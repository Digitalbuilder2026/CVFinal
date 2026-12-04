# Live status announcements: ARIA `status` role (MDN)

**Source:** MDN, ARIA `status` role: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/status_role

## Key facts
- "The `status` role defines a live region containing advisory information for the user that is not important enough to be an `alert`."
- It is "often, but not necessarily, presented as a status bar."
- **"Do not give focus to the status when its content updates."** Live regions inform users without "interrupting the user's current activity with a change in context."
- "Elements with the role status have an implicit `aria-live` value of `polite` and an implicit `aria-atomic` value of `true`." The whole region is read each time it changes.

## Applied
- Use one status region in the header: `<p id="status" role="status">`. Update its text for "Preparing image engine…", "Ready", "Processing…", "Done in 42 ms", "Saved to gallery".
- Errors that need action (OpenCV failed, storage full, database blocked) use `role="alert"` next to the control involved, together with a button for the next step.
- Never move focus because the status changed.
