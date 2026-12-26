# skills

Standalone agent skills by **dazzbuilds** — practical playbooks and zero-dependency helper scripts for AI coding agents (Claude Code, Codex, Gemini CLI, and any tool that reads `SKILL.md`).

> Looking for the 3D/code-craft skills (**claycore**, **sandcore**, **threadcore**)? Those each live in their own repo under [github.com/dazzbuilds](https://github.com/dazzbuilds).

## Skills

| Skill | Folder | What it does |
|---|---|---|
| **animated-short** | [`animation/`](animation/) | Fixed-quality production brief and workflow for creating a ~20-second 3D animated short from scratch (Blender Python, Cycles, sound, ffmpeg) with shot-by-shot review and render-budget tracking. |
| **repo-quality-uplift** | [`repo-quality-uplift/`](repo-quality-uplift/) | Zero-dependency static repository auditor (`scripts/audit.mjs`) plus remediation playbook for fresh-clone builds, CI gates, dependency audits, secret hygiene, env docs, and releases. |

## Install

Copy any skill folder into your agent's skills directory:

```bash
# Clone once
git clone https://github.com/dazzbuilds/skills.git

# Example: install repo-quality-uplift for Claude Code
cp -r skills/repo-quality-uplift ~/.claude/skills/

# Example: install animated-short for Claude Code
cp -r skills/animation ~/.claude/skills/animated-short
```

Or run the `repo-quality-uplift` static auditor directly:

```bash
node skills/repo-quality-uplift/scripts/audit.mjs /path/to/repo
```

## Licence

MIT — see [LICENSE](LICENSE).
