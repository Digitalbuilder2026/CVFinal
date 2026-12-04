# Example 02: routing a HANDOFF that contains a contract change

## 1. What arrives from opencv-js-expert
```
## HANDOFF
STATUS: partial
CHANGED: public/js/pipelines/pixel.js, public/js/pipelines/ascii.js
DECISIONS: ASCII uses ramp "@%#*+=-:. " and rows = cols * h/w * 0.5 (cap 200 cols).
CONTRACT CHANGES: pixel pipeline needs the worker result to carry `palette: string[]` (hex colours) so the UI can show swatches.
NEXT: wasm-expert to pass `palette` through in the result; frontend-engineer to show swatches.
RISKS / OPEN QUESTIONS: autocrop not started; k-means with K=32 on 2048px takes ~180 ms.
```

## 2. What the orchestrator does (in order)
1. **Stop the line for the contract.** The worker result shape is shared by wasm-expert, frontend-engineer, indexeddb-expert (stores settings/results), qa-test-engineer and netlify-deploy-engineer (skill `web-workers`).
2. **Check scope** (skill `scope-control`): swatches are a *should*, not a *must*. Accept it, because it's additive (a new optional field), so old consumers keep working.
3. **Record the decision** in the brief to every sharer:
   > Contract update v1.1: worker `result` MAY include `palette: string[]` (hex). Optional; consumers must ignore it when absent. No other change.
4. **Route the work.** Send wasm-expert (pass-through) and frontend-engineer (swatches UI) **in parallel**, because they touch different files. qa-test-engineer gets one line added to its plan: "palette present for pixel mode, absent for ascii".
5. **Follow up on the risk:** a separate small task for opencv-js-expert: "Cap K-means attempts at 1 when width > 1024; report ms before/after."
6. **Don't** forward the whole HANDOFF. Each brief gets only what its agent needs.

## 3. What the orchestrator says back to opencv-js-expert
```
TASK: Finish autocrop; reduce k-means cost on large images.
CONTRACT: palette field accepted as optional (v1.1).
DONE WHEN: autocrop passes knowledge/opencv-js-expert/examples/02-perspective-warp.js style self-test; K=32 at 2048px ≤ 120 ms.
```
