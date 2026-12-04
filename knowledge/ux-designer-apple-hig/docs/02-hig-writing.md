# Writing (Apple HIG)

**Source:** Apple HIG, *Writing*: https://developer.apple.com/design/human-interface-guidelines/writing

## Key rules (quoted)
- "**Be clear.** Choose words that are easily understood and convey the right thing. … If you can use fewer words, do so."
- "**Write for everyone.** … Choose simple, plain language … avoiding jargon."
- "**Be action oriented.** … When labeling buttons and links, it's almost always best to use a verb." For example, "Send" works better than "Let's do it!", and avoid "Click here".
- "**Build language patterns.** Consistency builds familiarity."
- "Adopt capitalization rules that align with your app's style, then apply them consistently."
- "**Provide clear next steps on any blank screens.** … guide people on actions they can take, and give them a button or link to do so if possible."
- "**Write clear error messages.** … display it as close to the problem as possible, avoid blame, and be clear about what someone can do to fix it." Interjections like "oops!" or "uh-oh" "are typically unnecessary and can sound insincere."
- "If you need to direct someone to a setting, provide a direct link or button, rather than trying to describe its location."

## House style for this app
- Use sentence case everywhere ("Save project", not "Save Project").
- Buttons are verbs: Convert, Save, Export PNG, Export text, Delete, Reset app data.
- Nouns are always the same: *photo* (input), *project* (saved item), *render* (one output), *gallery*.
- Errors follow the pattern "what happened" + "what to do": "OpenCV couldn't load. Check your connection and reload the page."
- Never show raw error numbers to users; log them to the console instead.
