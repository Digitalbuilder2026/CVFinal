# How subagents work, and how to delegate to them (Claude Code docs)

**Source:** Claude Code docs, *Create custom subagents*: https://code.claude.com/docs/en/sub-agents

## Each expert starts fresh
- "Each subagent starts with a fresh, isolated context window. It doesn't see your conversation history, the skills you've already invoked, or the files Claude has already read. Claude composes a delegation message that summarizes the task, and the subagent works from there."
- A subagent's initial context: its own **system prompt** (the agent file body), the **task message** (your brief), the **CLAUDE.md** files, a **git status** snapshot, and its **preloaded skills** ("full content of any skill named in the agent's `skills` field").
- → **The brief must stand alone.** Include paths, contracts and done-criteria (skill `task-handoff-writing`). Never write "as discussed above".

## Parallel and background
- "For independent investigations, spawn multiple subagents to work simultaneously … Each subagent explores its area independently, then Claude synthesizes the findings."
- "Foreground subagents block the main conversation until complete." "Background subagents run concurrently while you continue working." "With nothing configured, a subagent … that Claude spawns from your main conversation starts in the background."
- Background subagents keep `Read`, `Grep`, `Glob`, `Bash`, `Edit`, `Write`, `TodoWrite`, `Skill` and more. That covers everything our experts' `tools` lists name.
- Cost warning: "Running many subagents that each return detailed results can consume significant context, and each subagent spends tokens of its own." Ask for short `## HANDOFF` blocks, not file dumps.

## Who may spawn whom
- "When an agent runs as the main thread with `claude --agent`, it can spawn subagents using the Agent tool. To restrict which subagent types it can spawn, use `Agent(agent_type)` syntax in the `tools` field." This is our orchestrator: `tools: Agent(meta-agent, opencv-js-expert, …)`.
- "If you omit `Agent` from the `tools` list entirely, the agent can't spawn any subagents." This is every expert (plus `disallowedTools: Agent`), so all hand-offs come back through you.
- "The `Agent(agent_type)` allowlist syntax applies only to an agent running as the main thread with `claude --agent`." Run the team with `claude --agent orchestrator`.
- Nesting: "a subagent can spawn subagents of its own, up to three layers below the main conversation."

## Running one explicitly
- "**Run the whole session as a subagent.** Pass `--agent <name>` to start a session where the main thread itself takes on that subagent's tool restrictions and model."
- Subagents "can still discover and invoke project, user, and plugin skills through the Skill tool," besides the preloaded ones.

## Which model each expert runs on
**Source:** Claude Code docs, *Choose a model*: https://code.claude.com/docs/en/sub-agents#choose-a-model
- "When more than one source sets a model, Claude Code uses the first in this order: 1. The per-invocation `model` parameter … 2. The `model` field in the subagent's definition … 3. The `CLAUDE_CODE_SUBAGENT_MODEL` environment variable 4. The main conversation's model."
- Every agent file sets `model:` (see `docs/agent-brains.md`). **Don't pass `model` on the Agent call**, or you override that choice.
- "To check which model a subagent is running on, run `/tasks`."
