# Skills: what each expert already knows (Claude Code docs)

**Sources:**
- Claude Code docs, *Skills*: https://code.claude.com/docs/en/skills
- Claude Code docs, *Create custom subagents → Preload skills into subagents*: https://code.claude.com/docs/en/sub-agents#preload-skills-into-subagents

- Project skills live at `.claude/skills/<skill-name>/SKILL.md` and apply to "Sessions in this repository."
- Preloading: "The full content of each listed skill is injected into the subagent's context at startup, up to the first 32 distinct names in the list."
- "This field controls which skills are preloaded, not which skills the subagent can access." Experts can still call other skills through the Skill tool.
- `disable-model-invocation: true` "also prevents the skill from being preloaded into subagents", so none of our team skills set it.
- `description`: "Put the key use case first: the combined `description` and `when_to_use` text is truncated at 1,536 characters."

## Practical use for the orchestrator
- Look up the **skills matrix** in `docs/expert-roster.md` §3 to see who shares knowledge. For example, `web-workers` (the worker contract) is preloaded into wasm-expert, opencv-js-expert, indexeddb-expert, frontend-engineer, qa-test-engineer and netlify-deploy-engineer. A protocol change must be confirmed with all of them.
- Every agent also has a **knowledge folder** (`knowledge/<agent>/docs` and `examples`), and its "Before you answer" rule makes it read that folder first. In a brief, point to the exact example to copy (for example "follow `knowledge/indexeddb-expert/examples/02-save-blob-in-one-transaction.js`").
