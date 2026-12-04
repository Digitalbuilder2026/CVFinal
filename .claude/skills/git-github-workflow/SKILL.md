---
name: git-github-workflow
description: "Git and GitHub workflow rules for this repo: small commits, clear messages, only the orchestrator pushes to main. Use when committing, branching or pushing."
metadata:
  roster-id: "S2"
  owner: "orchestrator"
  used-by: "orchestrator, meta-agent, opencv-js-expert, wasm-expert, indexeddb-expert, frontend-engineer, qa-test-engineer, netlify-deploy-engineer"
---
# Git & GitHub workflow

- Work only in the files your role owns (see the ownership map in `CLAUDE.md`).
- Make small, focused commits with an imperative subject (`Add k-means palette to pixel pipeline`) and a body that says why.
- **Only the orchestrator pushes to `main`**, and only after `qa-test-engineer` has signed off. Other agents commit locally, or hand their changes to the orchestrator.
- Never commit secrets (this app has none, and must stay that way), `node_modules/`, or temporary test output.
- Never rewrite published history (`push --force`, `rebase` of pushed commits).
- Before committing, check `git status` and `git diff --stat` to confirm that only intended files changed.
- Large binaries: only `public/vendor/opencv-4.13.0.js.gz` (~3.5 MB) is allowed. Never commit the raw 10.96 MB `opencv.js`.
