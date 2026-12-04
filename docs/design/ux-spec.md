# UX spec: Pixel Art & ASCII Art Studio

Owner: Wren (UX). Basis: Apple HIG (Writing, Feedback, Alerts, Loading, Controls, Accessibility), `docs/README.md` decisions, `docs/05-troubleshooting-hangs-and-devtools.md`, shared contract v1. Colours and visuals are Sable's job (`ui-spec.md`).

House style: sentence case, buttons are verbs, fixed nouns: **photo** (input), **project** (saved item), **render** (one output), **gallery**. Errors say what happened, then what to do. No raw error numbers (log to console). No "oops". No alert on start. Errors never auto-dismiss.

## 1. Information architecture

| Page | Purpose | Links |
|---|---|---|
| `index.html` (app) | Everything: upload, convert, tune, save, gallery, export, reset | Header: "How it works", "Resources". Footer: same two links + GitHub repo |
| `how-it-works.html` | Plain-words explainer (section 8) | Header link "Back to the studio" (first link on the page); footer links to Resources |
| `resources.html` | Grouped links (section 9) | "Back to the studio"; footer links to How it works |

Layout of the app page (landmarks): `header` (title, nav, status pill), `main` (drop zone, stage with Original and Result, controls panel), `section` Gallery, `footer`. Wide screens (>= 900 px): stage and controls side by side. Narrow: stacked, gallery below. Dialogs (`<dialog>`): delete confirmation, reset confirmation, Settings (storage use, Reset app data).

One primary action per view: **Choose photo** while empty, then **Save** once a render exists. There is no Convert button. A photo renders automatically in the current mode as soon as the engine is ready, and every control change re-renders (debounced 150 ms, one job at a time, a newer job supersedes a queued one).

## 2. Flows

### 2.1 First visit and upload
1. Page shows at once (drop zone + empty gallery) while OpenCV (3.5 MB) loads in the background. Pill: "Preparing image engine…".
2. User picks a photo with **Choose photo** (native file input, `accept="image/jpeg,image/png,image/webp"`) or drags it onto the drop zone. Drag-and-drop is never the only way.
3. App decodes the photo on the page (`createImageBitmap`). If the long side is > 2048 px, it is downscaled to 2048 and the note "Resized to 2048 px on the long side to keep things fast." appears under the Original (kept, not a toast).
4. If the engine is not ready yet, the Original shows and the Result frame says "Waiting for the image engine…". The render starts by itself when ready.
5. Result appears with "Done in N ms" (section 4). Choosing another photo replaces the current one (nothing is lost: unsaved work is not in the library, so if a render exists and is unsaved, show no prompt; it is a quick, repeatable action).

### 2.2 Mode and tuning
- Segmented control "Pixel | ASCII" (radio group, labelled "Style"). Switching re-renders with that mode's saved settings; both modes keep their own values.
- Pixel controls (sliders with visible `<output>`, arrow keys step by 1):
  - "Pixel size" 2–32 px, default 8.
  - "Colours" 2–32, default 16.
  - "Outline" switch, default off.
- ASCII controls: "Columns" 40–200, default 100; "Invert" switch, default off.
- Every control change shows "Processing…" and then "Done in N ms". The page never blocks. Advanced options do not exist in v1 (scope control), so no "More options" disclosure.

### 2.3 Save, library, reload
- **Save** stores the project (source photo + thumbnail) and the current render. Pill: "Saved to gallery". The button label stays "Save", but while it works it reads "Saving…" and is disabled. Saving the same photo again adds a render to that project.
- Gallery list: thumbnail, name (default = file name without extension; editable later is out of scope), date ("4 Dec 2026"), newest first. Each row has **Open** (the row itself) and **Delete**.
- **Open** loads the project's source and its latest render into the stage and shows its render history count ("3 renders").
- **Delete** opens a confirmation dialog (section 5). Delete is destructive style, never primary; Cancel is the default focus.
- Reload: on start the app opens the database, then lists projects. The gallery shows "Loading your projects…" until done, then the list. The library works even if OpenCV failed to load.

### 2.4 Export
- Pixel: **Export PNG** downloads `<name>-pixel.png`.
- ASCII: **Download .txt** (`<name>-ascii.txt`) and **Copy** (copies text; pill "Copied to clipboard").
- Both are secondary buttons and enabled only when a render exists. Export works without saving first.
- Download or copy blocked: "Your browser blocked the download. Allow downloads for this site and try again." / "Couldn't copy. Select the text and copy it yourself."

### 2.5 Reset app data
Settings dialog (gear button in the header, `aria-label="Settings"`) shows "Saved projects: N · Storage used: X MB of Y MB" and **Reset app data** (destructive). See section 5 for the confirmation. It closes the database, deletes it, clears caches and the service worker, then reloads.

## 3. Status pill and message rules
- One status region in the header: `<p id="status" role="status" aria-live="polite">`. Never move focus when it changes.
- Errors that need action use `role="alert"` next to the thing involved, with a button for the next step. Non-critical messages (Saved, Copied) are status only.
- Processing uses an indeterminate indicator in the pill (a determinate bar is not possible). Under reduced motion it is static text.

## 4. States and exact microcopy

| State | Where | Copy | Action | Timeout |
|---|---|---|---|---|
| First visit, empty | Drop zone | Title "Drop a photo or choose a file". Hint "JPG, PNG or WebP. Your photo stays on this device." | **Choose photo** (primary) | none |
| Empty gallery | Gallery | "No projects yet. Convert a photo and choose Save to keep it here." | **Choose photo** | none |
| Loading engine | Pill + Result frame | "Preparing image engine…" | none; the app stays usable | 60 s, then Engine failed |
| Engine ready | Pill | "Ready" | none | none |
| Engine failed or timed out | Under drop zone, alert | "The image engine couldn't load. Check your connection and try again." | **Retry** (new worker, new load); the gallery stays usable | each try 60 s |
| Photo decoded | Under Original | "Photo: 1600 × 1200 px" (+ resize note if applied) | none | none |
| Processing | Pill + Result frame | "Processing…" (controls stay usable) | none | 20 s per job |
| Job timed out | Under result, alert | "This photo took too long to process, so we restarted the image engine. Try a smaller photo or fewer colours." | **Try again** | restart shows "Restarting image engine…" |
| Success (pixel) | Pill + timing line | "Done in 42 ms". Timing line (always visible): "Processed in 42 ms · 640 × 480 px · 16 colours" | **Save** (primary) | none |
| Success (ASCII) | Pill + timing line | "Done in 12 ms". Timing line: "Processed in 12 ms · 100 × 38 characters" | **Save** | none |
| Unsupported file | Under drop zone, alert | "That file isn't a photo we can open. Choose a JPG, PNG or WebP photo." | **Choose photo** | none |
| Photo can't be decoded or is too large | Under drop zone, alert | "We couldn't read that photo. It may be damaged or too large. Try a smaller copy." | **Choose photo** | decode waits max 10 s, then same copy |
| Worker crash / other processing error | Under result, alert | "Something went wrong while processing. Try again, or try a smaller photo." | **Try again** | none |
| Database opening | Gallery | "Opening your library…" | none | 10 s |
| DB open timed out | Gallery, alert | "Your library didn't open in time. Close other tabs of this app and try again." | **Retry** | 10 s per try |
| DB blocked by another tab | Banner, alert | "The studio is open in another tab. Close the other tab to continue." | **Retry** | the open waits max 10 s, then the timed-out copy |
| Saving | Save button | "Saving…" | none | 10 s, then "Couldn't save. Try again." + **Retry** |
| Saved | Pill | "Saved to gallery" | none | none |
| Storage full (QuotaExceededError) | Under Save, alert | "Storage is full. Delete projects or export your art to make room." | **Open gallery**, plus Export buttons stay available | none |
| Storage may be cleared | Settings | "Your browser may clear saved projects if the device is low on space. Export what you want to keep." | none | none |
| Exported / copied | Pill | "Exported <name>-pixel.png" / "Copied to clipboard" | none | none |
| Offline, engine cached | Pill (persistent) | "Offline. Everything still works." | none | none |
| Offline, first visit, engine not cached | Under drop zone, alert | "You're offline and the image engine hasn't been saved yet. Connect once, then it works offline." | **Retry** | none |
| New version ready (service worker) | Banner, status | "A new version is ready." | **Reload** | none |
| Reset in progress | Dialog | "Resetting…" | none | 10 s, then "Couldn't reset. Close other tabs and try again." |

Offline is detected with `navigator.onLine` and the `online`/`offline` events. The banner never blocks the app.

## 5. Confirmations (`<dialog>`, focus trapped, Escape = Cancel)
- **Delete project.** Title: "Delete “Beach sunset”?" Body: "This also deletes its 3 renders. This can't be undone." Buttons: **Cancel** (default focus), **Delete** (destructive). After delete: pill "Project deleted"; focus moves to the next row, or to **Choose photo** if the gallery is empty.
- **Reset app data.** Title: "Reset all app data?" Body: "This deletes every saved project, render and setting on this device. This can't be undone." Buttons: **Export first** (opens the gallery list so the user can export; not a bulk export in v1), **Cancel** (default focus), **Reset app data** (destructive). After reset: page reloads to the first-visit state.

## 6. Accessibility
Keyboard order (Tab): skip link ("Skip to main content") → header nav (How it works, Resources) → Settings → Choose photo (the drop zone is not a separate stop) → Style (arrow keys inside the radio group) → the style's sliders and switches in reading order → Save → Export PNG, or Download .txt and Copy → gallery rows (Open, then Delete in each row) → footer links.
- Visible focus ring on every control (accent colour, >= 3:1 against its surroundings). Enter or Space activates buttons; Escape closes dialogs and returns focus to the control that opened them.
- Every control has a `<label>`; sliders show their value in an `<output>` linked with `for`; icon-only buttons have `aria-label`. Switches are real checkboxes with `role="switch"`.
- Exactly one `aria-live="polite"` status region (`#status`). Errors use `role="alert"` at the spot of the problem. Focus never moves because a status changed.
- Images: Original `alt="Original photo"`. Pixel result `alt="Pixel art version, 64 by 48 blocks, 8 colours"` (filled from real values: blocks = width ÷ pixel size). Gallery thumbnails `alt="<name>, saved 4 Dec 2026"`.
- ASCII output sits in `<pre tabindex="0" role="region" aria-label="ASCII art, 100 columns by 38 rows">` so it can be scrolled with the keyboard. It is not read aloud line by line; the Copy and Download buttons are the accessible route to the content.
- Hit targets >= 44 × 44 px with spacing between. State is never colour alone (the selected segment also has a thumb and heavier weight; errors have an icon and text).
- Text contrast >= 4.5:1 in light and dark; honour `prefers-reduced-motion` (no transitions or spinner animation, state text only) and `prefers-reduced-transparency` (solid panels).
- Drag-over state: the drop zone shows "Drop to open" (visible text, not just colour).

## 7. Timeouts summary (every wait ends in a message)
| Wait | Limit | Ends in |
|---|---|---|
| OpenCV load | 60 s | "The image engine couldn't load…" + Retry |
| Worker job | 20 s | Restart worker, "This photo took too long…" + Try again |
| Open database | 10 s | "Your library didn't open in time…" + Retry |
| Decode photo | 10 s | "We couldn't read that photo…" |
| Save / reset | 10 s | Error line + Retry |

## 8. Content outline: how-it-works.html (150–300 words total)
Title "How it works". Lead: "Everything happens on your device. Your photos never leave it." Five short sections, 2–3 sentences each, plain words, each term explained the first time:
1. **OpenCV.js**: a computer-vision toolkit (OpenCV) packaged for the browser. It finds the colours and shapes in your photo and rebuilds them as pixel art or characters.
2. **WebAssembly**: a compact format browsers run at near-native speed, which is why the app shows times in milliseconds, not seconds.
3. **The Web Worker**: a background thread that does the heavy work, so sliders and buttons stay smooth.
4. **IndexedDB**: the browser's built-in database, where saved projects live. It survives a reload but isn't a backup: use Export to keep copies. Nothing is sent to any server.
5. **Where it can struggle**: busy photos and low light give noisy results (acceptance item A10). Try a clear, well-lit photo.
Footer links: Back to the studio, Resources.

## 9. Content outline: resources.html
Title "Resources". One heading per group, each a short list of link text + one-line note (URLs collected by the front-end engineer from repo files; every link opens in the same tab and has descriptive text, no "click here"):
OpenCV.js docs · WebAssembly · Web Workers & browser APIs · IndexedDB & storage · Netlify · Design (Apple HIG) · Testing (Playwright) · Project (GitHub repo https://github.com/Digitalbuilder2026/CVFinal and the guide `docs/README.md`). Top link: "Back to the studio".

## 10. Acceptance map (docs/README.md checklist)
| # | Acceptance item | Satisfied by (state / screen) | Check from the user's view |
|---|---|---|---|
| 1 | 3 photos convert to pixel art and ASCII | Success (pixel), Success (ASCII), Unsupported file | Choose each photo, toggle Pixel and ASCII, see a result for both |
| 2 | Slider re-renders without freezing | Processing + Success; 150 ms debounce, one job at a time (2.2) | Drag a slider repeatedly: pill cycles, page stays responsive |
| 3 | Save, reload, project and renders remain | Saved, Gallery list, "Opening your library…", Open (2.3) | Save, reload, project is in the gallery with its renders |
| 4 | Time shown in ms | Success timing line + pill "Done in N ms" | Visible after every run |
| 5 | Export PNG / TXT | Export (2.4): Export PNG, Download .txt, Copy; blocked-download copy | File downloads and is not empty |
| 6 | Works offline after first visit | Offline (engine cached) pill; offline-first-visit alert | Go offline, reload, convert still works |
| 7 | Netlify deploy, `.gz` 200 | Loading engine → Ready; failure shows Engine failed + Retry | Engine reaches "Ready" on the live site |
| 8 | DevTools shows `pixel-ascii-studio` with 3 stores | Not a screen; Settings shows project count and storage use; the help in docs/05 §2A applies | Count in Settings matches DevTools |
| 9 | Memory stable after 50 changes | No new screen; on repeated failures the Worker crash and Job timed out states restart the engine | 50 slider moves, then no error and the pill still reads "Done" |
| A10 | Edges: question them | how-it-works.html section 5 | Page states where results get noisy |
| — | No hangs (decision 7) | Section 7 timeouts table | Every wait ends in copy plus a next step |
