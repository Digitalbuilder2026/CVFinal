---
name: release-gating
description: "Go/no-go rules for moving between phases and deploying to Netlify, based on the acceptance checklist. Use before merging to main or deploying."
metadata:
  roster-id: "S7"
  owner: "orchestrator"
  used-by: "orchestrator, qa-test-engineer, netlify-deploy-engineer"
---
# Release gating

A phase gate passes only when **all** of these are true:
1. The `qa-test-engineer` report shows every acceptance item in `docs/README.md` checked, with evidence (test name or screenshot).
2. There are no console errors in a headless Chromium run of `public/index.html`.
3. All 10 hang scenarios in `docs/05` are handled, or explicitly deferred by the orchestrator.
4. Memory is stable after 50 slider changes (no un-deleted Mats).
5. `public/vendor/opencv-4.13.0.js.gz` is under 10 MB and loads with status 200.
6. `ux-designer-apple-hig` has signed off on the flows and error states.

**Deploy:** only the orchestrator pushes to `main`; Netlify deploys from `main`.

**After deploy,** `netlify-deploy-engineer` and `qa-test-engineer` run the smoke test in `docs/04` §5. If anything fails, roll back by reverting the commit (never force-push).
