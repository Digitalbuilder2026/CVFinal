# Example 03: a phase-gate decision (Test → Deploy)

**Inputs:** `docs/qa-report.md` from qa-test-engineer, Wren's review, `node scripts/run_knowledge_examples.js` output.

| Gate item (skill `release-gating`) | Evidence | Status |
|---|---|---|
| A1–A10 acceptance checks | qa-report: 9 pass, A6 offline: **fail** ("sw.js precache missing /vendor/opencv-4.13.0.js.gz") | ❌ |
| No console errors | QA smoke test (pattern: knowledge/qa-test-engineer/examples/01) | ✅ |
| Hang scenarios H1–H10 | all handled; H8 tested with stubbed QuotaExceededError | ✅ |
| Heap stable after 50 changes | 134217728 → 134217728 bytes | ✅ |
| Every file < 10 MB | 03-check-asset-sizes.sh public → OK | ✅ |
| Wren sign-off | PASS with 1 follow-up (alt text wording), non-blocking | ✅ |

**Decision: NO-GO.** One must-have fails (offline). The fix is small and owned by one agent.

**Action:**
```
TASK: Add /vendor/opencv-4.13.0.js.gz to the precache list and bump VERSION.
OWNER: netlify-deploy-engineer
DONE WHEN: knowledge/qa-test-engineer/examples/03 pattern passes against the real app (offline reload reaches "Ready").
```
Then re-run only A6 and the smoke test. If both pass: GO → `git push origin HEAD:main` → Netlify deploy → post-deploy checks (netlify-deploy-engineer docs/05).

What *not* to do: deploy anyway and "fix later" (offline is in the course brief), or ask two agents to edit `sw.js` at once.
