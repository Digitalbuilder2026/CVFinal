# UI spec: Pixel Art & ASCII Art Studio

Owner: Sable (UI designer). Builds on Wren's `docs/design/ux-spec.md` (flows, copy, a11y: unchanged). Theo builds `public/css/app.css` from this. Every value is a token from `public/css/tokens.css`; app.css never hard-codes colours, sizes or timings. Style: Liquid Glass in spirit only (no Apple logos or icons). Skills: apple-design-language, design-tokens, css-glass-effects, accessibility.

## 1. Principles
- **The art is the hero.** The stage, the Original, the Result and the gallery thumbnails are the content layer: no blur, tint or glass over them.
- **Glass on chrome only, two surfaces at rest:** the sticky header and the controls panel. Gallery, drop zone, cards, banners are solid `--color-surface`. A `<dialog>` is a third glass surface but a scrim covers the rest, so never more than two are readable at once. Never glass on glass.
- **One accent** (`--color-accent`): primary button fill, focus ring, links, filled slider/switch. Danger is reserved for destructive actions and errors. State is never colour alone (icon, weight, thumb or text accompanies it).
- Light and dark from the same names; follow `prefers-color-scheme`, no in-app theme switch.

## 2. Page and layout
Body: `background: var(--bg-gradient), var(--color-bg)`, `font: var(--text-body)`, colour `--color-text`. Content width `min(100% - 2*var(--gutter), var(--page-max))`, centred. Spacing on the 8-pt grid (`--space-*`).

| Region | Spec |
|---|---|
| Skip link | Visually hidden until focus; then a pill (`--color-accent` fill, `--color-on-accent`, `--radius-pill`, 44 px) at top-left. |
| Header (glass, sticky top) | Height 56 px min, padding `--space-2 --space-4`, bottom radius `--radius-control`. Row: app name (`--text-headline`) at left; nav links "How it works", "Resources" (`--text-body`, accent, 44 px target); status pill; Settings gear button (44 x 44, icon-only, `aria-label="Settings"`). Below 600 px: name and gear on row 1, nav and pill wrap to row 2. |
| Main grid | CSS grid, gap `--space-6`. **< 900 px:** one column in order: drop zone / stage, controls panel, gallery. **>= 900 px:** `grid-template-columns: minmax(0, 1fr) 360px`; stage left (sticky under header), controls panel right, gallery spans both columns below. |
| Stage | Content layer, radius `--radius-panel`, padding `--space-4`, background `--color-stage`. Two frames, "Original" and "Result" (`--text-footnote`, `--color-text-2` captions on `--color-stage`). >= 600 px side by side, below that stacked; Result first when both exist. Images `max-inline-size: 100%`, aspect kept, radius `--radius-control`. |
| Controls panel (glass) | Radius `--radius-panel`, padding `--space-6`, gap `--space-4`, order: Style, mode controls, timing line, Save, export row. Sticky under the header at >= 900 px (`max-block-size: calc(100dvh - 72px); overflow:auto`). |
| Gallery | Section title `--text-title`; solid list of cards (`--color-surface`, radius `--radius-card`, `--shadow-control`). < 600 px one column; 600-899 two; >= 900 three. |
| Sticky vs focus (WCAG 2.4.11) | `html { scroll-padding-top: 72px; }` (header height + `--space-2`) and `:focus-visible`-capable elements get `scroll-margin-top: 72px`; on the sticky panel (>= 900 px) `scroll-padding-bottom: var(--space-4)`. The header and panel never cover the focused control. |
| Stage states | See 5.11. |
| Footer | `--text-footnote`, `--color-text-2`, links accent, wraps; padding `--space-8`. |

## 3. Pixel and ASCII rendering
- Pixel PNG: `image-rendering: pixelated` (also `-webkit-optimize-contrast` fallback not needed), `image-rendering: crisp-edges` as a second declaration line. Never scale smoothly, never filter, never overlay.
- Checkerboard (`--checker-a/-b`, `--checker-size`) shows only behind images with transparency (`conic-gradient` or two linear-gradients on the frame); empty frames use solid `--color-stage`.
- ASCII `<pre>`: `font-family: var(--font-mono); white-space: pre; background: var(--ascii-bg); color: var(--ascii-fg); line-height: var(--ascii-line-height); border-radius: var(--radius-control); padding: var(--space-3); overflow: auto`. Fit to columns with pure CSS: wrapper `container-type: inline-size`; `<pre>` `font-size: max(var(--ascii-min-font), calc(100cqw / (var(--ascii-cols) * var(--ascii-advance))))`. Theo sets `--ascii-cols` with `pre.style.setProperty('--ascii-cols', n)`. The minimum font is `--ascii-min-font` = 5px (lowered from 6px so the default 100 columns fit the 382 px side-by-side Result frame at 1280 px, which needs about 5.97px). Below 5px the pre scrolls horizontally (focusable, `tabindex="0"`, focus ring). The cell ratio 0.6em x 1.2em gives the 2:1 shape the pipeline assumes.
- **CSP note (for Dash):** `style-src 'self'` blocks `style=""` attributes in HTML and `<style>` injected by JS, but does **not** block CSSOM calls (`el.style.setProperty`, `el.style.inlineSize = ...`) in current browsers. Rule for Theo: no inline `style` attributes in the three HTML files, no injected `<style>`, no `setAttribute('style', ...)`; theming only through classes and the tokens. Dynamic values (`--ascii-cols`, slider fill `--range-pct`) go through `style.setProperty`. If Dash adds `style-src 'unsafe-inline'` nothing changes here.

## 4. Type
Hierarchy by weight and `--color-text-2`, one family plus mono. App name `--text-headline`; page titles of the content pages `--text-large-title`; panel and section titles `--text-title`; labels, buttons `--text-body` / `--text-button`; hints, timing line, captions, footer `--text-footnote`. Errors `--text-body` (not smaller). Layout must survive 200% text size (rem, wrapping, no fixed heights on text).

## 5. Components
Common focus rule for every interactive element: `:focus-visible { outline: 3px solid var(--color-focus); outline-offset: 2px; }`, never `outline: none`. Common disabled: `opacity: var(--opacity-disabled); cursor: not-allowed` plus the real `disabled` attribute. Transitions: `background-color, transform, border-color var(--motion-fast) var(--ease-out)`. Hit target `min-block-size: var(--hit-target)` and `min-inline-size: var(--hit-target)`. Hover applies only inside `@media (hover: hover)`.

### 5.1 Buttons
| Variant | Anatomy | default | hover | pressed | disabled | loading | error |
|---|---|---|---|---|---|---|---|
| Primary (Choose photo, Save) | Pill, padding `--space-3 --space-6`, `--text-button`, fill `--color-accent`, label `--color-on-accent`, `--shadow-control` | as stated | fill `--color-accent-hover` | fill `--color-accent-pressed`, `scale(.98)` | opacity token, no hover | label "Saving…", 16 px spinner left of label (`--color-on-accent`, `--motion-loop`; static "…" under reduced motion), `aria-busy`, disabled | n/a; error text goes in the alert (5.7) |
| Secondary (Export PNG, Download .txt, Copy, Retry, Cancel, Try again, Open) | Radius `--radius-control`, fill `--color-fill`, 1 px `--color-control-border`, label `--color-text` | as stated | fill `--color-hover` | fill `--color-pressed`, `scale(.98)` | opacity token | as primary | n/a |
| Destructive (Delete, Reset app data) | In dialogs: fill `--color-danger`, label `--color-on-danger`, pill. In gallery rows: text button, label `--color-danger-text`, trash icon + word "Delete", no fill | as stated | dialog: `--color-danger-hover`; row: `--color-hover` | row: `--color-pressed` | opacity token | "Deleting…" + spinner | n/a |
| Icon (gear) | 44 x 44 circle, glyph `--color-text`, fill transparent | | `--color-hover` | `--color-pressed` | | | |
Only one primary per view. Destructive is never primary and never the default focus.

### 5.2 Segmented control (Style: Pixel | ASCII)
Follows knowledge example 03. Fieldset + legend "Style" + 2 radios. Track `--color-fill`, `--radius-control`, 2 px padding, equal segments 44 px high, `--text-body`. Selected: thumb `--color-segment-thumb`, `--shadow-control`, radius `calc(var(--radius-control) - 2px)`, weight `--weight-selected`. States: hover (unselected) `--color-hover`; pressed `scale(.98)`; focus-visible ring on the segment; disabled while the engine loads is **not** allowed (the user can pick a mode before OpenCV is ready); loading none; error none. Thumb slide `--motion-base` `--ease-out`; none under reduced motion.

### 5.3 Slider + value output (Pixel size, Colours, Columns)
Row: label (`--text-body`) left, `<output>` right (`--text-body`, weight 600, tabular numbers, min width 4ch), slider below, full width. Native `<input type="range">` restyled: height 44 px hit area; track 4 px, radius pill, filled part `--color-accent` (via `--range-pct`), rest `--color-fill` with 1 px `--color-control-border`; thumb 28 px circle `--color-thumb`, 2 px `--color-control-border`, `--shadow-control`. States: hover thumb shadow grows; pressed thumb `scale(1.08)`; focus-visible ring around the thumb; disabled opacity token; loading n/a (stays usable while processing); error n/a. No transition on value changes (frequent action).

### 5.4 Toggle switch (Outline, Invert)
Real `<input type="checkbox" role="switch">` visually restyled, label left, switch right, row 44 px. Track 51 x 31, radius pill; off: fill `--color-fill`, 2 px border `--color-control-border`; on: fill `--color-accent`, border accent. Knob 27 px `--color-thumb`, slides 20 px (`--motion-fast`). Redundant cue: knob position plus a visible "On"/"Off" word in `--text-footnote` `--color-text-2`. States: hover `--color-hover` row wash; pressed knob widens 4 px; focus-visible ring on track; disabled opacity token.

### 5.5 File drop zone
Solid card (content layer): `--color-surface`, 2 px dashed `--color-control-border`, radius `--radius-panel`, padding `--space-8`, min-height 240 px, centred stack: icon (decorative, `--color-text-2`), title `--text-title`, hint `--text-footnote` `--color-text-2`, **Choose photo** (primary). States: default as stated; hover (pointer over zone) border `--color-accent`; pressed n/a (the button handles it); **drag-over**: border solid 2 px `--color-accent`, fill `--color-accent-tint`, title text becomes "Drop to open" (text, not colour only); focus-visible: the Choose photo button's ring (zone itself is not a stop); disabled n/a; loading n/a; error: the alert (5.7) sits directly under the zone, zone keeps default look. After a photo is loaded the zone collapses to a compact "Choose another photo" secondary button above the stage; drag-and-drop still works on the whole stage.

### 5.6 Status pill (header, `#status`)
Pill (`--radius-pill`, min height 32 px, padding `--space-1 --space-3`), fill `--color-fill`, text `--text-footnote` weight 600 `--color-text`, leading 16 px glyph. States: Ready/Done: check glyph in `--color-success-text`; Preparing/Processing/Saving/Restarting: indeterminate 2 px bar under the text (`--color-accent`, `--motion-loop`; static under reduced motion, the text alone says it); Saved/Copied: check glyph; Offline: persistent, cloud-off glyph; On error the pill reads "Needs attention" (`--color-danger-text`, "!" glyph); the full message lives only in the assertive alert, so it is not announced twice. Offline: the persistent pill "Offline. Everything still works." is the only offline UI when the engine is cached; on a first visit with no cached engine only the banner shows (pill stays neutral, no pill text for offline). Never two live announcements for the same event. Text never truncates: pill wraps to a second line at 200% text.

### 5.7 Alert (inline error) and banner
- **Alert** (`role="alert"`, under the drop zone or result): solid `--color-danger-bg`, 1 px `--color-danger-text` border, radius `--radius-control`, padding `--space-3 --space-4`, "!" icon + message in `--color-text` (`--text-body`), button row (secondary) below the text. Never auto-dismisses.
- **Banner** (offline-first-visit, DB blocked, new version): solid `--color-surface`, `--shadow-panel`, radius `--radius-control`, full width under the header, icon accent, text `--color-text`, one secondary button (Retry / Reload). `role="status"` for "new version", `role="alert"` for DB blocked. Slides in `--motion-base`; instant under reduced motion.
- **Toast:** the pill is the toast. There is no separate floating toast in v1.
States: default; hover/pressed/focus on the inner button only; loading: the inner button shows its loading state; disabled n/a; error: this is the error state.

### 5.8 Dialogs (`<dialog>`: delete, reset, settings)
Native `showModal()`, `::backdrop` `--color-scrim` (no blur), panel glass (`--glass-bg`, `--glass-filter`, `--glass-border`, `--shadow-dialog`), radius `--radius-panel`, padding `--space-6`, width `min(420px, 100% - 2*var(--space-4))`. Title `--text-title`, body `--text-body` `--color-text`, gap `--space-3`. **Reset dialog** DOM and tab order: Export first, Cancel, Reset app data; Cancel has default focus (`autofocus`). Below 600 px the buttons stack top to bottom in the same DOM order (no `column-reverse`, so visual and tab order match); Cancel is the first reachable button because the dialog opens focused on it, and Reset app data is last. Row layout >= 600 px, right-aligned, same order. Delete dialog: Cancel (default focus), Delete. Opens with fade+scale from .96 (`--motion-base`); none under reduced motion. Settings content: two rows (Saved projects, Storage used) as label `--color-text-2` + value `--color-text`, a storage-note paragraph `--text-footnote` `--color-text-2`, then buttons in DOM order **Close (default focus), Reset app data (last, destructive)**. Reset app data closes Settings and opens the Reset confirmation; after Cancel, focus returns to the gear button. Loading ("Resetting…"): buttons disabled, spinner row. Error: alert (5.7) inside the dialog. Esc closes; the page behind does not scroll.

### 5.9 Gallery cards and list
Card = solid `--color-surface`, radius `--radius-card`, padding `--space-2`, `--shadow-control`, grid: 72 px thumbnail (radius `--radius-control` minus 4 = 8, `object-fit: cover`, `image-rendering: pixelated`), name `--text-headline` (ellipsis at 1 line, full name in `title`), date + "3 renders" `--text-footnote` `--color-text-2`, **Open** (the whole card body is a button, 44 px min) and **Delete** (text button 5.1). States: hover `--color-hover` wash; pressed `scale(.99)` + `--color-pressed`; focus-visible ring on Open and Delete separately; current project: 3 px `--color-accent` bar on the leading edge plus "Open now" label (not colour alone); loading: 3 skeleton rows (`--color-fill`, static under reduced motion) with "Loading your projects…" / "Opening your library…" text; empty: centred message `--color-text-2` + Choose photo; error: alert with Retry; disabled n/a. Transparent thumbnail areas show the checker.

### 5.11 Stage states
All stage text is `--text-footnote` in `--color-text-2` on `--color-stage` (7.2 light / 10.1 dark, see section 10). The Result frame always has the Original's aspect ratio (`aspect-ratio` from the photo's width/height). "Waiting for the image engine…" and "Processing…" are centred in the empty Result frame (static text; with a 2 px indeterminate bar in `--color-accent` unless reduced motion). Under the Original: "Photo: W × H px" caption, then the resize note when applied (same style, never a toast). The timing line "Processed in N ms · W × H px · …" sits directly above Save in the controls panel, always visible, `--text-footnote`, `--color-text-2` on glass (5.4 / 5.7). Error alerts for these states use 5.7.

### 5.10 Content pages (how-it-works.html, resources.html)
Same body gradient, no stage. Skip link, then "Back to the studio" as the first link (accent, 44 px, with a back chevron). Reading column `max-inline-size: var(--measure)`, centred, padding `--gutter`. Title `--text-large-title`, lead paragraph `--text-reading` `--color-text`, section headings `--text-title` with `--space-8` above, body `--text-reading` (line height 26 px), paragraphs `--space-4` apart. Terms on first use in weight 600. Links in text: `--color-accent`, always underlined (not colour alone), `text-underline-offset: 3px`; hover thickens the underline; visited same colour; focus ring token. Resources: each group is a heading + list; each item a link (`--text-body`, 44 px row) with a one-line note (`--text-footnote` `--color-text-2`) under it. The reading column sits directly on the page gradient (no glass); a footer repeats the nav.

## 6. Layers and shadows
Bottom to top: page gradient, content layer (stage, drop zone, gallery cards), glass chrome (header, controls panel), banner, dialog scrim, dialog. Shadows: panels `--shadow-panel`, small controls `--shadow-control`, dialog `--shadow-dialog`. Highlight: `box-shadow: var(--shadow-panel), inset 0 1px 0 var(--glass-highlight)`.

## 7. Glass recipe (app.css `.glass`)
`background: var(--glass-bg); -webkit-backdrop-filter: var(--glass-filter); backdrop-filter: var(--glass-filter); border: var(--border-width) solid var(--glass-border);` plus `@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) { .glass { background: var(--glass-fallback-bg); } }`. Do not animate the blur. `--glass-filter: none` and solid `--glass-bg` arrive automatically from `prefers-reduced-transparency: reduce`.

## 8. Motion
Hover/press/focus `--motion-fast`; thumbs, dialogs, banners `--motion-base`; indeterminate bars `--motion-loop` linear. `prefers-reduced-motion: reduce` zeroes all three tokens; app.css must also set `animation: none` on spinners and bars and show the text state (Wren section 3). No motion on slider drags or ticks.

## 9. Responsive and zoom
Phone first. Breakpoints 600 px (side-by-side frames, 2 gallery columns, nav on one row) and 900 px (two-column page). No horizontal page scroll at 320 px or at 200% zoom; only the ASCII `<pre>` scrolls. `viewport` meta without `user-scalable=no`. Safe-area padding: header `padding-inline: max(var(--space-4), env(safe-area-inset-left))`.

## 10. Contrast (WCAG 2.2 AA), computed
Worst-case glass = `--glass-bg` over black (light) / white (dark) backdrop, the harshest stops of the tested set; real page backdrop (soft gradient) is lighter/darker so real ratios are higher. Surface L: light glass 0.571, dark glass 0.060. Formula as in example 02 (`(L1+.05)/(L2+.05)`).

| Pair | Light | Dark | Need |
|---|---|---|---|
| `--color-text` on glass | 10.1 | 8.8 | 4.5 |
| `--color-text-2` on glass | 5.4 | 5.7 | 4.5 |
| `--color-accent` text (links, nav) on glass | 4.7 | 4.6 | 4.5 |
| `--color-on-accent` on `--color-accent` (primary) | 7.9 | 10.1 | 4.5 |
| on-accent on accent-hover / pressed | 11.0 / 13.0 | 12.6 / 8.1 | 4.5 |
| `--color-on-danger` on `--color-danger` | 5.7 | 7.4 | 4.5 |
| `--color-danger-text` on glass | 5.5 | 5.6 | 4.5 |
| `--color-danger-text` on `--color-fill` (hover state worst) | 4.8 | 4.7 | 4.5 |
| `--color-success-text` on glass | 4.9 | 5.6 | 4.5 |
| `--color-text` on `--color-fill` (secondary btn, pill, track) | 8.8 | 7.3 | 4.5 |
| `--color-text-2` on `--color-fill` | 4.7 | 4.7 | 4.5 |
| `--color-text` on `--color-surface` (cards, drop zone, banner) | 17.0 | 15.6 | 4.5 |
| `--color-text-2` on `--color-surface` / `--color-stage` | 9.1 / 7.2 | 10.1 / 10.1 | 4.5 |
| `--color-text` / `--color-text-2` on `--color-danger-bg` | 14.9 / 8.0 | 15.4 / 10.0 | 4.5 |
| `--color-danger-text` on `--color-danger-bg` | 8.2 | 9.9 | 4.5 |
| `--ascii-fg` on `--ascii-bg` | 17.0 | 17.3 | 4.5 |
| `--color-accent` on page gradient (footer / content-page links) | 6.3 | 9.0 | 4.5 |
| `--color-text-2` on page gradient | 7.2 | 10 | 4.5 |
| Focus ring `--color-focus` vs glass / surface | 4.7 / 7.9 | 4.6 / 8.2 | 3 |
| `--color-control-border` vs glass (slider, switch, drop zone, secondary btn) | 3.5 | 3.3 | 3 |
| `--color-accent` vs glass (filled track/switch) | 4.7 | 4.6 | 3 |
| Selected segment (weight + thumb + text on thumb) `--color-text` on `--color-segment-thumb` | 17.0 | 5.5 | 4.5 |
Notes: Accent text on `--color-fill` is **not** used (4.1:1, fails), so accent is never a label on a secondary button. Disabled controls are exempt (WCAG 1.4.3) but keep their text legible at 0.4. Under `prefers-contrast: more` text-2 becomes the text colour and the accent darkens (light) or lightens (dark), glass goes to 0.96 / 0.97. Under reduced transparency glass becomes `--color-surface`: text 17.0 / 15.6, text-2 9.1 / 10.1, accent 7.9 / 8.2.
Caveat: ratios were calculated by hand (I have no shell). Run `node scripts/run_knowledge_examples.js contrast` for the glass pairs and axe-core in QA for the rest.

## 11. Token contract for Theo (names in `tokens.css`)
Spacing `--space-1..6,8,12`, `--gutter`, `--page-max`, `--measure`. Shape `--radius-panel|card|control|thumb|pill`, `--hit-target`, `--border-width`. Type `--font-ui|mono`, `--text-large-title|title|headline|body|reading|footnote|button`, `--weight-selected`, `--ascii-advance|line-height|min-font`. Colour `--color-bg|surface|text|text-2|accent(-hover|-pressed|-tint)|on-accent|danger(-hover|-text|-bg)|on-danger|success-text|focus|control-border|fill|hover|pressed|segment-thumb|thumb|divider|scrim|stage`, `--bg-gradient`, `--opacity-disabled`, `--checker-a|b|size`, `--ascii-bg|fg`. Glass `--glass-bg|border|highlight|blur|saturate|filter|fallback-bg`. Elevation `--shadow-panel|control|dialog`. Motion `--motion-fast|base|loop`, `--ease-out`. App-set variables (not in tokens.css, defined by JS via `style.setProperty`): `--ascii-cols`, `--range-pct`.
