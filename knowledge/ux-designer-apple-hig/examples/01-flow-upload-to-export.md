# Example 01: user flow spec (upload → auto-render → tune → save → gallery → export)

A finished flow from Wren. Each step lists what the user sees, the single primary action, and every non-happy state.
HIG basis: Loading "Show something as soon as possible" (https://developer.apple.com/design/human-interface-guidelines/loading); Layout "Use progressive disclosure" (https://developer.apple.com/design/human-interface-guidelines/layout); Writing "Be action oriented" (https://developer.apple.com/design/human-interface-guidelines/writing).

| # | Step | User sees | Primary action | Other states |
|---|---|---|---|---|
| 0 | First open | Drop zone "Drop a photo or choose a file" + status "Preparing image engine…" | Choose photo | Engine failed → inline alert "The image engine couldn't load. Check your connection and reload." + **Reload** |
| 1 | Photo chosen | Original on the left, result frame on the right ("Waiting for the image engine…" until ready), Style = Pixel; the render starts by itself, there is no Convert button | **Choose photo** (stays primary until a render exists) | File not an image → "Choose a JPG, PNG or WebP photo." (next to the drop zone) |
| 2 | Rendering | Status "Processing…" in the header pill; controls stay usable | none | > 20 s → "This photo took too long. Try a smaller photo." + **Try again** |
| 3 | Result | Pixel art + "Done in 42 ms"; sliders: Pixel size 2–32, Colours 2–32, Outline switch (ASCII: Columns 40–200, Invert switch); no "More options" in v1 | **Save** | Tune a slider → re-render after 150 ms; never blocks |
| 4 | Saved | Status "Saved to gallery"; gallery count +1 | none (stay on result) | Storage full → "Storage is full. Delete or export old projects." + **Open gallery** |
| 5 | Gallery | Grid of thumbnails, newest first | Open a project | Empty → "No projects yet. Add a photo and tap Save to keep it here." + **Choose photo** |
| 6 | Export | Menu: **Export PNG**, **Export text** (ASCII) | Export | Download blocked → "Your browser blocked the download. Allow downloads for this site and try again." |

Rules carried through all steps:
- There is one primary button per view. Destructive actions (Delete, Reset app data) are never primary and always have Cancel.
- Keyboard order matches the table order. Focus never jumps because of a status update.
- If OpenCV is missing, the user can still browse the gallery (IndexedDB doesn't depend on OpenCV).
