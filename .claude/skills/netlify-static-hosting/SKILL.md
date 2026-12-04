---
name: netlify-static-hosting
description: "Netlify static hosting for this repo: netlify.toml with publish=public and no build command, GitHub continuous deployment from main, atomic deploys and Deploy Previews. Use when configuring or deploying the site."
metadata:
  roster-id: "S31"
  owner: "netlify-deploy-engineer"
  used-by: "orchestrator, netlify-deploy-engineer"
---
# Netlify static hosting

Reference: `docs/04-netlify-deployment.md`.

```toml
[build]
  publish = "public"
  command = ""
```

- Connect the GitHub repo in Netlify (import an existing project → GitHub), branch `main`, no build command, publish `public`. `netlify.toml` overrides the UI.
- Every push to `main` creates an **atomic** deploy, and the CDN cache is invalidated per deploy. Pull requests get Deploy Previews.
- Don't name a build command `build`. Leave it empty.
- Header rules that Netlify can't parse appear in the deploy log/summary but don't fail the deploy, so read the Deploy Summary after the first deploy.
- Rollback: in Netlify, publish the previous deploy; in git, revert the commit.
