---
name: agent-definition-engineering
description: "Writes and fixes Claude Code subagent and skill definitions for this team (frontmatter, tool access, skills wiring, prompts). Use when creating or changing files in .claude/agents or .claude/skills."
metadata:
  roster-id: "S5"
  owner: "meta-agent"
  used-by: "orchestrator, meta-agent"
---
# Prompt & agent-definition engineering

Follow the official formats (code.claude.com/docs/en/sub-agents and /skills).

**Subagent** `.claude/agents/<name>.md`:
- YAML frontmatter must start on line 1. `name` (lowercase-hyphen, no `:`) and `description` are required.
- Use `tools` as an allowlist; omit `Agent` from every expert so it can't spawn other agents (hand-offs go through the orchestrator).
- Use `skills:` to preload skill text, at most 32 per agent. Skills with `disable-model-invocation: true` can't be preloaded, so don't set it on team skills.
- The body is the system prompt: role, owned files, rules, and the hand-off format.

**Skill** `.claude/skills/<name>/SKILL.md`:
- The folder name is the skill name.
- `description` puts the use case first (description plus `when_to_use` is capped at 1,536 characters).
- Keep the body short and directive, under 500 lines; link to `docs/` for detail.

Field names must match exactly; unknown fields are silently ignored. After editing, run `python3 scripts/validate_agents.py`.
