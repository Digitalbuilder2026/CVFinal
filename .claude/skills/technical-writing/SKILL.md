---
name: technical-writing
description: "Clear, plain technical writing for code comments, READMEs, hand-off notes and in-app help text. Use whenever writing words others will read."
metadata:
  roster-id: "S30"
  owner: "shared"
  used-by: "orchestrator, meta-agent, opencv-js-expert, wasm-expert, indexeddb-expert, ui-designer-apple-liquid-glass, ux-designer-apple-hig, frontend-engineer, qa-test-engineer, netlify-deploy-engineer"
---
# Clear technical writing

- Lead with the point; one idea per sentence. Plain words over jargon (explain a term the first time it appears).
- Code comments say **why**, not what. Put a JSDoc on every exported function: purpose, params, return, throws.
- In-app text is short and action-oriented:
  - "Drop a photo or choose a file".
  - "OpenCV failed to load. Reload the page."
  - Never show raw error numbers to users; log them to the console instead.
- Hand-offs use the `## HANDOFF` block (skill `task-handoff-writing`). Docs use headings, short lists and tables, and cite their sources.
- Use consistent names: "Pixel Art & ASCII Art Studio", "project", "render", "gallery".
