---
name: agent-orchestration
description: "Runs the expert subagents: decides what can run in parallel, launches independent experts together, waits for their results and routes hand-offs. Use when coordinating the team."
metadata:
  roster-id: "S4"
  owner: "orchestrator"
  used-by: "orchestrator, meta-agent"
---
# Agent orchestration

## Parallel by default
- Launch **independent** tasks in the **same message**, with several Agent tool calls, so they run in parallel. Examples:
  - Design phase: `ux-designer-apple-hig` first, then `ui-designer-apple-liquid-glass` (sequential, because the UI builds on the UX).
  - Build phase, in parallel: `wasm-expert` (worker + loader), `opencv-js-expert` (pipelines), `indexeddb-expert` (db module), `netlify-deploy-engineer` (`netlify.toml` + gz asset). Then `frontend-engineer`, which depends on all four.
  - Test phase: `qa-test-engineer`, in parallel with design reviews by Sable and Wren.
- Run tasks **sequentially** only when one needs another's output.
- Give each subagent a complete task brief (skill `task-handoff-writing`): subagents don't see this conversation.

## Routing hand-offs
- Experts can't call each other. Read each `## HANDOFF` block, then pass the relevant facts and files to the next agent in its brief.
- A `CONTRACT CHANGES` entry stops the line: confirm the change with every agent that shares the contract (see `docs/expert-roster.md` §4) before more work proceeds.
- If two experts edit the same file, run them one after the other instead.

## Limits
- Keep at most about 5 experts running at once, so results stay reviewable.
- Background subagents can't ask the user questions. Collect open questions and ask the user yourself.
