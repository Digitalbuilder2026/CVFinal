# Skill files: location, frontmatter, size (Claude Code docs)

**Source:** Claude Code docs, *Skills*: https://code.claude.com/docs/en/skills

- Project skills: `.claude/skills/<skill-name>/SKILL.md`. The directory name is the skill name.
- Frontmatter: `name`, `description` (what the skill does and when to use it), optional `when_to_use`, `allowed-tools`, `disable-model-invocation`, `user-invocable`, `metadata` and others.
- "The combined `description` and `when_to_use` text is truncated at 1,536 characters." Put the key use case first.
- `disable-model-invocation: true` hides the skill from automatic use **and** "also prevents the skill from being preloaded into subagents." Never set it on a team skill.
- Supporting files (reference docs, scripts, examples) may sit next to SKILL.md and be linked from it. "Keep SKILL.md under 500 lines." Move detail into supporting files.
- Preloaded skills cost context in every run of that agent. Keep each skill short and specific. Long reference material belongs in `knowledge/<agent>/docs`, which the agent reads on demand.
