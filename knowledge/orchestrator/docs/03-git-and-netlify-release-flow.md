# Release flow: git push to main → Netlify atomic deploy

**Sources:**
- Git docs, `git push`: https://git-scm.com/docs/git-push
- Netlify Docs, *Deploy overview*: https://docs.netlify.com/deploy/deploy-overview/
- Netlify Docs, *Caching overview* ("all new deploys invalidate the cache"): https://docs.netlify.com/build/caching/caching-overview/

## What happens when you push
1. You are the **only** agent that pushes to `main` (CLAUDE.md). Experts commit locally or hand you their changes.
2. Netlify watches `main`. Each push builds (we have no build command, so it just publishes `public/`) and makes an **atomic deploy**: the new version goes live all at once. "To support atomic deploys, all new deploys invalidate the cache for the given deploy context by default."
3. Pull requests get **Deploy Previews**, which are useful for a design review before merging.

## Gate before pushing (skill `release-gating`)
- QA report green with evidence. `python3 scripts/validate_agents.py` passes. `node scripts/run_knowledge_examples.js` passes when knowledge changed.
- `bash knowledge/netlify-deploy-engineer/examples/03-check-asset-sizes.sh public` → OK (no file ≥ 10 MB).

## git push basics (git-scm)
- `git push <remote> <src>:<dst>` updates the remote ref `<dst>` from local `<src>`. For example, `git push origin HEAD:main` pushes the current commit to `main`.
- A push is rejected if it isn't a fast-forward. Fetch and merge, then push again. **Never force-push `main`.** Roll back with `git revert` (a new commit), which Netlify deploys like any other.
