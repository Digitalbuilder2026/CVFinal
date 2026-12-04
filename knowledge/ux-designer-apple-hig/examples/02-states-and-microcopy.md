# Example 02: state table and microcopy (what good copy looks like)

HIG *Writing* (https://developer.apple.com/design/human-interface-guidelines/writing): "Write clear error messages… avoid blame, and be clear about what someone can do to fix it"; interjections like "oops!" "can sound insincere."
HIG *Alerts* (https://developer.apple.com/design/human-interface-guidelines/alerts): "Avoid showing an alert when your app starts"; "Avoid using OK as the default button title unless the alert is purely informational."

| State | Where | Copy | Action | Role |
|---|---|---|---|---|
| Engine loading | Header pill | Preparing image engine… | none | status |
| Engine ready | Header pill | Ready | none | status |
| Engine failed | Under drop zone | The image engine couldn't load. Check your connection and reload the page. | **Reload** | alert |
| Processing | Header pill | Processing… | none | status |
| Done | Header pill | Done in 42 ms | none | status |
| Timed out | Under result | This photo took too long to process. Try a smaller photo. | **Try again** | alert |
| Saved | Header pill | Saved to gallery | none | status |
| Storage full | Under Save | Storage is full. Delete or export old projects to make room. | **Open gallery** | alert |
| DB blocked (2 tabs) | Banner | Pixel Art & ASCII Art Studio is open in another tab. Close the other tab to continue. | **Retry** | alert |
| New version | Banner | A new version is ready. | **Reload** | status |
| Empty gallery | Gallery | No projects yet. Add a photo and choose Save to keep it here. | **Choose photo** | none |
| Delete confirm | Sheet | Delete "Beach sunset"? This also deletes its 3 renders. | **Delete** (destructive) / **Cancel** | dialog |

Bad → good rewrites:
- "Error 7084672" → "Something went wrong while processing. Try again, or try a smaller photo." (the number goes to the console)
- "Oops! Can't save :(" → "Storage is full. Delete or export old projects to make room."
- "OK" on the delete confirmation → "Delete" + "Cancel".
