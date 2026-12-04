# Feedback, alerts, loading and progress (Apple HIG)

**Sources:**
- Apple HIG, *Feedback*: https://developer.apple.com/design/human-interface-guidelines/feedback
- Apple HIG, *Alerts*: https://developer.apple.com/design/human-interface-guidelines/alerts
- Apple HIG, *Loading*: https://developer.apple.com/design/human-interface-guidelines/loading
- Apple HIG, *Progress indicators*: https://developer.apple.com/design/human-interface-guidelines/progress-indicators

## Feedback
- Feedback helps people know "the current status of something", "the success or failure of an important task", get "a warning about an action that can have negative consequences", and get "an opportunity to correct a mistake."
- "The most effective feedback tends to match the significance of the information to the way it's delivered."
- "Make sure all feedback is accessible." "Consider integrating status feedback into your interface." "Use alerts to deliver critical, and ideally actionable, information."
- "Warn people when they initiate a task that can cause data loss that's unexpected and irreversible."
- "Show people when a command can't be carried out and help them understand why."

## Alerts
- "Use alerts sparingly." "Avoid using an alert merely to provide information."
- "Avoid displaying alerts for common, undoable actions, even when they're destructive."
- **"Avoid showing an alert when your app starts."**
- "Write a title that clearly and succinctly describes the situation." "Avoid using OK as the default button title unless the alert is purely informational."
- "If there's a destructive action, include a Cancel button." Use the destructive style for actions people didn't deliberately choose.

## Loading
- "The best content-loading experience finishes before people become aware of it."
- "Show something as soon as possible." "Let people do other things in your app … while they wait."
- "Clearly communicate that content is loading and how long it might take to complete."

## Progress indicators
- There are two types: **determinate** ("a task with a well-defined duration, such as a file conversion") and **indeterminate** ("unquantifiable tasks, such as loading").
- "When possible, use a determinate progress indicator." "Keep progress indicators moving."
- "Display a progress indicator in a consistent location." "When it's feasible, let people halt processing."

## Applied
- **First launch:** show the upload area immediately while OpenCV (3.5 MB) loads in the background ("Show something as soon as possible"). The status pill reads "Preparing image engine…". Convert stays disabled until the engine is ready. No alert at start.
- **Processing** uses an indeterminate indicator in one fixed place (the status pill), plus the elapsed ms when done.
- **Delete project** is destructive but deliberate, so use a confirmation sheet with Delete (destructive style) and Cancel. **Reset app data** additionally warns that it can't be undone and offers Export first.
- Non-critical messages (Saved, Exported) are inline status, not alerts.
