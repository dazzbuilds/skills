---
name: repo-quality-uplift
description: Audit a repository the way code-quality scorers and code-licensing buyers (Aribase and similar) do, then make the genuine engineering fixes that move the score - fresh-clone install/build/test, CI gates, dependency audit and update bots, secret hygiene, env documentation, god-file breakup, docs, releases. Use when asked to "improve repo quality", "raise our code score", "make this repo licensable", "fix what the quality report flagged", "repo health check", or when the user pastes a repository quality assessment. Works on any language; the audit script is zero-dependency Node.
---

# Repo quality uplift

Scorers read a repo statically and a buyer then tries to run it. Both reward the same
things: it installs and its tests run from a fresh clone, CI enforces lint/typecheck/tests,
dependencies are audited and updated, no secret-shaped literals, configuration is
documented, files are a reviewable size, and the history has releases.

| Path | What |
|---|---|
| `scripts/audit.mjs` | Static audit of every signal above. `node audit.mjs <repo> [--json] [--top N]`. ~2 s on 1M LOC. |
| `references/playbook.md` | How to fix each dimension properly, with the traps that make a fix wrong. |

## Ground rules

1. **Real improvements only.** Every change must be one a senior engineer would make with no
   scorer watching. Never: empty or assert-nothing tests, config files nothing reads, CI
   steps with `continue-on-error`, renaming variables so a secret scanner stops matching,
   splitting a file into re-export shims, padding the README. Licensing buyers run the code
   and read the diff, and some platforms (Aribase among them) say outright "please don't change
   your code to raise the score". Tell the user that, and present the work as fixes that stand
   on their own.
2. **Project rules win.** Read `AGENTS.md` / `CLAUDE.md` / `CONTRIBUTING.md` first and follow
   their comment, test, branch and verification rules. If the project says "verify against an
   isolated fixture", run every test with a scratch `HOME` and data directory.
3. **Don't commit, push, push tags, open PRs or change GitHub settings** unless the user asks.
   Pushing existing release tags is usually the single cheapest history fix. Offer it, don't do it.
4. **Never read `.env` or credential files.** Check they are gitignored; that is all.

## Workflow

1. **Baseline.** `node scripts/audit.mjs <repo> > <scratch>/audit-before.md`.
   If the user pasted a scorer's report, map each of its findings to an audit line. Scorers
   are often wrong: e.g. "CI doesn't run tests" when a custom lane runner does, or "secret
   missing from .env.example" when it lives in a sub-package's example file. Say which
   findings are false positives instead of "fixing" them.
2. **Fresh-clone proof (highest impact).** `git clone <repo> <scratch>/fresh`, use the
   runtime the repo pins (or discovers it doesn't pin one), then install with the frozen
   lockfile, lint, typecheck, build, and run tests. For a multi-hour suite run a
   representative slice (shared libs plus one app), in the background, with an isolated
   `HOME`. Every failure here outranks everything else on the list. Also build every
   workspace package (docs sites break silently).
   Then check the default branch's latest CI runs and find the first failing step
   (playbook §3). A gate that never runs is worth nothing, whatever the workflow file says.
3. **Dependency audit.** Run the ecosystem's audit (`pnpm/npm audit --prod`, `pip-audit`,
   `cargo audit`, `govulncheck`). Fix high/critical with same-major patch bumps or the
   package manager's override mechanism, then run the tests of every module that imports the
   bumped package.
4. **Fix in impact order** using `references/playbook.md`:
   fresh clone → one-command compose → CI gates → dep audit + update bot → secrets →
   env docs → god files → docs → releases.
   Keep each fix small and verified: run the tests that cover what you touched, plus lint
   and typecheck, and any repo test that checks CI workflow structure.
5. **God files** are the biggest job. Don't start a large split unasked: report the
   largest files with a concrete seam-by-seam plan (playbook §7) and let the user choose.
6. **Re-audit and report.** Rerun the audit into `audit-after.md`. Report before → after per
   dimension, what was verified and how, the scorer findings that were false positives, and
   the decisions left to the user (pushing tags, the god-file split, enabling Dependabot alerts
   in repo settings).

## Report shape

- One line per fix: what changed and how it was verified (command + result).
- Findings rejected as false positives, with the evidence.
- Pre-existing breakage found along the way (fresh-clone failures are the headline).
- Open items needing a decision, cheapest first.
