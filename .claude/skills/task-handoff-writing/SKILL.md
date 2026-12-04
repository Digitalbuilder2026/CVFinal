---
name: task-handoff-writing
description: "Writes task briefs and hand-off reports with clear inputs, outputs and done-criteria so agents can pass work through the orchestrator. Use when assigning work or finishing a task."
metadata:
  roster-id: "S3"
  owner: "orchestrator"
  used-by: "orchestrator, meta-agent, ui-designer-apple-liquid-glass, ux-designer-apple-hig"
---
# Task breakdown & hand-off writing

Agents never hand work directly to each other. Every hand-off goes **through the orchestrator**.

## Task brief (orchestrator → expert)
```
TASK: <one sentence>
OWNER: <agent name>
INPUTS: <files, specs, contracts to read>
OUTPUT: <files to create or change, exact paths>
CONTRACT: <shared interface to honour, e.g. worker message protocol>
DONE WHEN: <checkable criteria>
OUT OF SCOPE: <what not to touch>
```

## Hand-off report (expert → orchestrator)
End every task with exactly this block:
```
## HANDOFF
STATUS: done | blocked | partial
CHANGED: <paths>
DECISIONS: <anything others must know>
CONTRACT CHANGES: none | <details; needs orchestrator approval>
NEXT: <which agent should act next and on what>
RISKS / OPEN QUESTIONS: <list or none>
```
Keep it short and factual. The orchestrator forwards the relevant parts to the next agent.
