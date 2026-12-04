#!/usr/bin/env python3
"""Validate the agent team in .claude/ against docs/expert-roster.md.

Checks:
- every agent and skill file has YAML frontmatter on line 1, with a valid `name` and `description`;
- each skill's folder name matches its `name`;
- every `skills:` entry points to an existing skill (at most 32 per agent);
- no team skill sets `disable-model-invocation` (that would stop it being preloaded);
- only the orchestrator has the Agent tool (experts hand off through it);
- each agent's skills match its **Skills:** line in docs/expert-roster.md.

Usage: python3 scripts/validate_agents.py   (needs PyYAML: pip install pyyaml)
"""
import pathlib, re, sys

try:
    import yaml
except ImportError:
    sys.exit("PyYAML is missing: run `pip install pyyaml`")

ROOT = pathlib.Path(__file__).resolve().parent.parent
AGENTS = ROOT / ".claude" / "agents"
SKILLS = ROOT / ".claude" / "skills"
ROSTER = ROOT / "docs" / "expert-roster.md"
NAME_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
errors = []


def frontmatter(path):
    text = path.read_text(encoding="utf-8")
    if not text.startswith("---\n"):
        errors.append(f"{path}: frontmatter must start on line 1")
        return {}
    try:
        _, fm, _ = text.split("---\n", 2)
        data = yaml.safe_load(fm) or {}
    except Exception as e:  # noqa: BLE001
        errors.append(f"{path}: invalid YAML ({e})")
        return {}
    for key in ("name", "description"):
        if not data.get(key):
            errors.append(f"{path}: missing `{key}`")
    if data.get("name") and not NAME_RE.match(str(data["name"])):
        errors.append(f"{path}: name `{data['name']}` must be lowercase letters, digits and hyphens")
    return data


# Skills
skill_by_id = {}
skill_names = set()
for f in sorted(SKILLS.glob("*/SKILL.md")):
    d = frontmatter(f)
    if d.get("name") != f.parent.name:
        errors.append(f"{f}: name `{d.get('name')}` must match folder `{f.parent.name}`")
    if d.get("disable-model-invocation"):
        errors.append(f"{f}: disable-model-invocation blocks preloading via skills:")
    if len(f.read_text(encoding="utf-8").splitlines()) > 500:
        errors.append(f"{f}: over 500 lines")
    skill_names.add(f.parent.name)
    rid = (d.get("metadata") or {}).get("roster-id")
    if rid:
        skill_by_id[str(rid)] = f.parent.name

# Roster: "### N. `agent`" followed by "**Skills:** S1, S2, ..."
roster = {}
current = None
for line in ROSTER.read_text(encoding="utf-8").splitlines():
    m = re.match(r"^### \d+\. `([a-z0-9-]+)`", line)
    if m:
        current = m.group(1)
    m = re.match(r"^\*\*Skills:\*\*\s*(.+)$", line)
    if m and current:
        roster[current] = [s.strip() for s in m.group(1).split(",")]
        current = None

# docs/agent-brains.md: | `agent` | **Name** | `model` | ...
brains = {}
BRAINS_DOC = ROOT / "docs" / "agent-brains.md"
if BRAINS_DOC.exists():
    for line in BRAINS_DOC.read_text(encoding="utf-8").splitlines():
        m = re.match(r"^\| `([a-z0-9-]+)` \| \*\*([^*]+)\*\* \| `([a-z]+)` \|", line)
        if m:
            brains[m.group(1)] = {"name": m.group(2), "model": m.group(3)}
else:
    errors.append("docs/agent-brains.md is missing")

# Agents
seen = set()
for f in sorted(AGENTS.glob("*.md")):
    d = frontmatter(f)
    name = d.get("name")
    seen.add(name)
    skills = d.get("skills") or []
    if len(skills) > 32:
        errors.append(f"{f}: {len(skills)} skills (max 32)")
    for s in skills:
        if s not in skill_names:
            errors.append(f"{f}: unknown skill `{s}`")
    tools = str(d.get("tools", ""))
    has_agent = re.search(r"\bAgent\b", tools) is not None
    if name == "orchestrator" and not has_agent:
        errors.append(f"{f}: orchestrator needs the Agent tool")
    if name != "orchestrator" and has_agent:
        errors.append(f"{f}: experts must not have the Agent tool (hand off via the orchestrator)")
    if name in roster:
        want = [skill_by_id.get(i, f"<missing {i}>") for i in roster[name]]
        if sorted(want) != sorted(skills):
            errors.append(f"{f}: skills differ from roster. missing={sorted(set(want)-set(skills))} extra={sorted(set(skills)-set(want))}")
    else:
        errors.append(f"{f}: agent `{name}` is not in docs/expert-roster.md")

    # Knowledge folder: every agent reads knowledge/<name>/ first (docs/ + examples/).
    body = f.read_text(encoding="utf-8")
    if "## Before you answer" not in body or f"knowledge/{name}/" not in body:
        errors.append(f"{f}: needs a `## Before you answer` section pointing at knowledge/{name}/")
    kdir = ROOT / "knowledge" / str(name)
    for sub in ("docs", "examples"):
        if not (kdir / sub).is_dir() or not any((kdir / sub).iterdir()):
            errors.append(f"{f}: knowledge/{name}/{sub}/ is missing or empty")
    docs_dir = kdir / "docs"
    if docs_dir.is_dir():
        for note in sorted(docs_dir.glob("*.md")):
            if "http" not in note.read_text(encoding="utf-8"):
                errors.append(f"{note}: reference note has no source link")

    # Brain and personality: model: field, a "Who you are" section, and a matching row in docs/agent-brains.md.
    model = d.get("model")
    if model not in ("opus", "sonnet", "haiku"):
        errors.append(f"{f}: model must be opus, sonnet or haiku (got {model!r})")
    if "## Who you are" not in body:
        errors.append(f"{f}: needs a `## Who you are` section (name and personality)")
    row = brains.get(name)
    if not row:
        errors.append(f"{f}: no row for `{name}` in docs/agent-brains.md")
    else:
        if row["model"] != model:
            errors.append(f"{f}: model `{model}` differs from docs/agent-brains.md (`{row['model']}`)")
        if f"Your name is **{row['name']}**" not in body:
            errors.append(f"{f}: name in docs/agent-brains.md is {row['name']}, not found in the file")

for missing in sorted(set(roster) - seen):
    errors.append(f"roster agent `{missing}` has no file in .claude/agents/")
unused = skill_names - {s for f in AGENTS.glob('*.md') for s in (frontmatter(f).get('skills') or [])}
for s in sorted(unused):
    errors.append(f"skill `{s}` is not used by any agent")

if errors:
    print("\n".join("ERROR " + e for e in errors))
    sys.exit(1)
print(f"OK: {len(seen)} agents, {len(skill_names)} skills, all wired and matching docs/expert-roster.md and docs/agent-brains.md")
