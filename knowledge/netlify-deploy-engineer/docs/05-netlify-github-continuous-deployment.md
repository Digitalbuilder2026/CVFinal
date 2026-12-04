# GitHub → Netlify continuous deployment and post-deploy checks

**Sources:**
- Netlify, *Deploy overview*: https://docs.netlify.com/deploy/deploy-overview/
- Netlify, *Caching overview* (atomic deploys): https://docs.netlify.com/build/caching/caching-overview/
- Project doc: `docs/04-netlify-deployment.md` §5 (steps and checks)

## Setup (once)
1. In Netlify: **Add new project → Import an existing project → GitHub**, authorize, pick the repository.
2. Branch: `main`. Build command: empty. Publish directory: `public`. `netlify.toml` overrides the UI anyway.
3. Every push to `main` makes a new **atomic** deploy, and pull requests get Deploy Previews.

## Who pushes
Only the **orchestrator** pushes to `main`, after QA sign-off. The deploy engineer prepares `netlify.toml`, `sw.js` and the vendor file, and runs the checks.

## Post-deploy smoke checks (DevTools → Network, or Playwright)
| Check | Expected |
|---|---|
| `/vendor/opencv-4.13.0.js.gz` | 200, ~3.5 MB, `cache-control: public, max-age=31536000, immutable` |
| `/index.html` | `cache-control: public, max-age=0, must-revalidate` |
| `/sw.js` | `cache-control: no-cache` |
| Any page | `content-security-policy` present; UI reaches "Ready" (proves the CSP allows the worker + Wasm) |
| Deploy summary | No header-rule warnings ("Header rules Netlify can't process … do not fail the deploy") |

Rollback: in Netlify, publish the previous deploy. In git, revert the commit (never force-push).
