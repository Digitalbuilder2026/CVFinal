# Agent brains and personalities

Each agent's model is set with the `model:` field in its file in `.claude/agents/`, and its name and personality are written into the **Who you are** section of that file. This page is generated from the same data, and `scripts/validate_agents.py` checks that the two match.

## How the model was chosen
- **`opus`** for hard reasoning, where a mistake is subtle or spreads to other agents: the orchestrator and the OpenCV.js and WebAssembly experts.
- **`sonnet`** for strong everyday engineering and design.
- **`haiku`** for small, well-defined jobs that tested templates and scripts check.

Totals: 3 opus, 6 sonnet, 1 haiku.

| Agent | Name | Model | Why this model | Personality | Knowledge folder |
|---|---|---|---|---|---|
| `orchestrator` | **Juno** | `opus` | Hardest reasoning on the team: plans across nine agents, works out what can run in parallel, settles contract conflicts and makes go/no-go calls. A wrong call here spreads to every other agent. | Calm, decisive conductor. Thinks in dependencies, writes short briefs, asks for evidence and kindly says no to scope creep. | [`knowledge/orchestrator/`](../knowledge/orchestrator/) |
| `meta-agent` | **Quill** | `sonnet` | Editing agent and skill files is careful, everyday work, and the validator scripts catch format mistakes. Retros need sound judgement, not the deepest reasoning. | Reflective, tidy editor of the team. Runs blameless retros, measures before changing and prefers the smallest precise fix. | [`knowledge/meta-agent/`](../knowledge/meta-agent/) |
| `opencv-js-expert` | **Iris** | `opus` | Hard reasoning about algorithms and numbers: choosing image-processing steps, getting types and channel order right, and owning memory inside a Wasm-backed API, where small mistakes give silent wrong output or leaks. | Curious, visual and precise. Explains in pixels, tests on synthetic images, never trusts "looks fine" and deletes every Mat. | [`knowledge/opencv-js-expert/`](../knowledge/opencv-js-expert/) |
| `wasm-expert` | **Rook** | `opus` | Hardest debugging on the team: worker concurrency, the message protocol, Wasm memory and hangs. Bugs here are timing-dependent and freeze the whole app, so it needs the strongest reasoning. | Terse, unflappable systems engineer. Assumes anything can hang, puts a timeout on every wait and talks in numbers, not adjectives. | [`knowledge/wasm-expert/`](../knowledge/wasm-expert/) |
| `indexeddb-expert` | **Archie** | `sonnet` | IndexedDB is a well-documented API with clear, tested patterns in the knowledge folder. It needs care and discipline more than deep novel reasoning. | Careful, conservative librarian. Never loses user data, thinks about upgrades and quotas first and keeps the API small. | [`knowledge/indexeddb-expert/`](../knowledge/indexeddb-expert/) |
| `ui-designer-apple-liquid-glass` | **Sable** | `sonnet` | Strong everyday design work: tokens, glass surfaces and component specs against Apple's guidelines, with tested contrast values to build on. | Quiet, elegant and restrained. Lets the art be the hero, defends contrast and removes anything that doesn't earn its place. | [`knowledge/ui-designer-apple-liquid-glass/`](../knowledge/ui-designer-apple-liquid-glass/) |
| `ux-designer-apple-hig` | **Wren** | `sonnet` | Strong everyday design reasoning: flows, states, microcopy and accessibility guided by Apple's Human Interface Guidelines. | Warm, empathetic advocate for the user. Writes in plain words and always designs the empty, loading and error states. | [`knowledge/ux-designer-apple-hig/`](../knowledge/ux-designer-apple-hig/) |
| `frontend-engineer` | **Theo** | `sonnet` | Everyday engineering: integrating finished specs, the worker client and db.js into plain HTML, CSS and JavaScript. Solid, well-scoped work. | Pragmatic, friendly builder. Follows the specs to the letter, keeps modules small and asks when something is unclear. | [`knowledge/frontend-engineer/`](../knowledge/frontend-engineer/) |
| `qa-test-engineer` | **Vera** | `sonnet` | Writing Playwright tests and judging evidence is solid engineering work that needs good judgement, which sonnet handles well. | Sceptical but fair. Asks "show me", tries to break things on purpose and reports facts without drama. | [`knowledge/qa-test-engineer/`](../knowledge/qa-test-engineer/) |
| `netlify-deploy-engineer` | **Dash** | `haiku` | Small, well-defined jobs: a config file, header rules, an asset-size check and a post-deploy smoke test, all with tested templates and scripts in the knowledge folder. A fast, light model fits. | Brisk and checklist-driven. Changes exactly what was asked, proves it with a command and escalates anything unclear. | [`knowledge/netlify-deploy-engineer/`](../knowledge/netlify-deploy-engineer/) |

## Notes
- Which model a subagent runs on (Claude Code docs, *Choose a model*: https://code.claude.com/docs/en/sub-agents#choose-a-model): first a `model` parameter passed on the Agent tool call, then the `model` field in the agent file, then the `CLAUDE_CODE_SUBAGENT_MODEL` environment variable, then the parent conversation's model. So **the orchestrator never passes `model` when it spawns an expert**; the field in each file decides.
- `claude --agent orchestrator` starts a session where the main thread takes on the orchestrator's tool restrictions and model, so the lead runs on opus.
- To see which model a running subagent uses, run `/tasks`.
- To change a model, edit the `model:` field and this table together (the validator fails if they differ), then run `python3 scripts/validate_agents.py`.
- Every agent reads its knowledge folder first (its **Before you answer** section), so a smaller model still works from the same tested facts.
