---
name: agent-evaluation-retro
description: "Evaluating how the agent team performed (drift from decisions, duplicated work, broken hand-offs, rule violations) and patching agent or skill definitions. Use after each phase or when a run goes wrong."
metadata:
  roster-id: "S29"
  owner: "meta-agent"
  used-by: "meta-agent"
---
# Agent evaluation & retrospectives

After each phase, review:
1. **Decision drift**: did any output contradict `docs/README.md` decisions (e.g. OpenCV on the main thread, raw `opencv.js` committed, `await` inside a transaction)?
2. **Ownership**: did any agent edit files outside its ownership map in `CLAUDE.md`?
3. **Hand-offs**: did every expert end with a complete `## HANDOFF` block? Were contract changes routed through the orchestrator?
4. **Parallelism**: did the orchestrator run independent experts together, or serialise them without need?
5. **Quality**: QA failures per agent, and recurring bug types.

Fix by editing the smallest thing:
- the agent's prompt, for behaviour;
- a skill, for knowledge;
- the `skills:` list, for wiring;
- `tools`, for permissions.

Record each fix in `docs/agent-changelog.md` (date, agent, problem, change). Re-run `python3 scripts/validate_agents.py` after edits.
