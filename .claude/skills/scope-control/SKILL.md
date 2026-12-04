---
name: scope-control
description: "Keeps the project small enough to finish in one 5-hour session; cuts nice-to-haves and protects the fixed decisions. Use when planning or when new ideas appear mid-build."
metadata:
  roster-id: "S6"
  owner: "orchestrator"
  used-by: "orchestrator, ux-designer-apple-hig"
---
# Scope control

**Must have** (the course brief and the README acceptance checklist):
- Upload → pixel art and ASCII art.
- Sliders that re-render without freezing.
- Save, reload and gallery (IndexedDB).
- Timing shown in ms.
- Export PNG/TXT.
- Netlify deploy.

**Should have:** offline service worker, the auto-crop/straighten pre-step, light/dark mode.

**Won't have:** accounts, servers, cloud sync, AI models, frameworks or build tools, extra pages.

Rules:
- Every new idea gets labelled must, should or won't. Only "must" may delay a phase gate.
- Prefer the simplest thing that passes the checklist.
- If a phase overruns its time box, cut "should" items before cutting tests.
