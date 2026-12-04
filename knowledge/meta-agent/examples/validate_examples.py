#!/usr/bin/env python3
"""Checks the meta-agent examples the same way real team files are checked:
YAML frontmatter on line 1, required fields, naming rules, skills that exist, no Agent tool for experts,
then (if the claude CLI is installed) `claude plugin validate` on a temporary .claude/ copy."""
import pathlib, re, shutil, subprocess, sys, tempfile
import yaml

HERE = pathlib.Path(__file__).resolve().parent
REPO_SKILLS = HERE.parents[2] / ".claude" / "skills"
NAME = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")

def fm(p):
    t = p.read_text()
    assert t.startswith("---\n"), f"{p}: frontmatter must start on line 1"
    return yaml.safe_load(t.split("---\n", 2)[1])

agent = fm(HERE / "01-subagent-example.md")
assert NAME.match(agent["name"]) and agent["description"], "agent name/description"
assert "Agent" not in agent["tools"], "experts must not have the Agent tool"
for s in agent["skills"]:
    assert (REPO_SKILLS / s / "SKILL.md").exists(), f"unknown skill {s}"
skill = fm(HERE / "02-skill-example" / "SKILL.md")
assert NAME.match(skill["name"]) and skill["description"], "skill name/description"
assert not skill.get("disable-model-invocation"), "would block preloading"

tmp = pathlib.Path(tempfile.mkdtemp())
(tmp / ".claude/agents").mkdir(parents=True)
(tmp / ".claude/skills" / skill["name"]).mkdir(parents=True)
shutil.copy(HERE / "01-subagent-example.md", tmp / ".claude/agents" / f"{agent['name']}.md")
shutil.copy(HERE / "02-skill-example" / "SKILL.md", tmp / ".claude/skills" / skill["name"] / "SKILL.md")
if shutil.which("claude"):
    for d in ("agents", "skills"):
        r = subprocess.run(["claude", "plugin", "validate", str(tmp / ".claude" / d)], capture_output=True, text=True)
        assert r.returncode == 0 and "passed" in r.stdout.lower(), r.stdout + r.stderr
    print("claude plugin validate: passed (agents, skills)")
else:
    print("claude CLI not found: skipped `claude plugin validate`")
shutil.rmtree(tmp)
print("PASS meta-agent examples")
