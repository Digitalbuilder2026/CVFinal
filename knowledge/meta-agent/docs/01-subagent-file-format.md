# Subagent files: location and frontmatter (Claude Code docs)

**Source:** Claude Code docs, *Create custom subagents*: https://code.claude.com/docs/en/sub-agents

- Project subagents are Markdown files in `.claude/agents/`. YAML frontmatter holds the configuration; the body is the system prompt.
- `name` (required): unique identifier. Lowercase letters and hyphens, no ":". Our validator also checks it matches the file name and the roster.
- `description` (required): when Claude should delegate to this agent. Lead with the use case. "Use proactively" encourages automatic delegation.
- `tools`: allowlist. Omit it to inherit all tools. `disallowedTools`: denylist. Every expert in this project sets `disallowedTools: Agent`.
- `Agent(type, …)` in `tools` limits which subagents can be spawned, but "applies only to an agent running as the main thread with `claude --agent`." Only the orchestrator lists it.
- `skills`: skills preloaded at startup. Full content is injected, "up to the first 32 distinct names in the list."
- `model` (optional): an alias (`opus`, `sonnet`, `haiku`), a full model ID, or `inherit`. Every agent in this project sets an alias: opus for hard reasoning, sonnet for everyday engineering and design, haiku for small well-defined jobs. The table is `docs/agent-brains.md`; the validator checks they match.
- A subagent starts with "a fresh, isolated context window". It gets only its system prompt, the task message, CLAUDE.md, git status and its preloaded skills. Instructions it needs every time belong in the body, for example the **Before you answer** rule pointing at `knowledge/<name>/`.
- Files are loaded at session start. After editing an agent file, restart the session or use `/agents` to pick up the change.
