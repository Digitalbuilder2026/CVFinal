# Validating the team and running retros

**Sources:**
- Claude Code docs, *Plugin manifest reference → Validate the manifest* (`claude plugin validate`): https://code.claude.com/docs/en/plugins/manifest-reference#validate-the-manifest
- Claude Code docs, *Create custom subagents*: https://code.claude.com/docs/en/sub-agents

## Checks to run after any change in `.claude/` or `knowledge/`
```bash
python3 scripts/validate_agents.py
```
```bash
claude plugin validate .claude/agents
```
```bash
claude plugin validate .claude/skills
```
```bash
node scripts/run_knowledge_examples.js
```
- `validate_agents.py` covers frontmatter, the `skills:` wiring, Agent-tool access (only the orchestrator), the roster match, and the presence of a "Before you answer" section plus a non-empty `knowledge/<name>/docs` and `examples` for every agent.
- `run_knowledge_examples.js` runs every runnable example in `knowledge/`. A failing example means the knowledge is wrong. Fix the note, not just the test.

## Retro loop (skill `agent-evaluation-retro`)
1. Collect evidence: HANDOFF blocks, QA report, rule violations.
2. Find the root cause: missing knowledge, a wrong skill, or an unclear prompt.
3. Patch the smallest thing: a knowledge note, a skill line, or an agent body.
4. Re-run the checks above. Log the change (see `examples/03-retro-changelog-entry.md`).
