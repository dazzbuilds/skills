# Fix playbook, by dimension

Each section: the right fix, then the traps that make the fix wrong.

## 1. Fresh clone installs, builds, tests

- Pin the runtime the repo already requires: `.nvmrc` / `.node-version` matching
  `engines.node`, `.python-version`, `rust-toolchain.toml`, `go` directive. A newcomer whose
  default Node is older gets `command not found` or a cryptic syntax error without it.
- Commit the lockfile; CI installs with `--frozen-lockfile` / `npm ci` / `uv sync --locked`.
- `test`, `lint`, `typecheck`, `build` exist as standard scripts (or Makefile targets) and
  succeed on a clean machine. If a test needs a service, compose provides it (§2) or the test
  skips with a clear reason when the service is absent.
- Build every workspace package, including docs sites. Framework self-checks (Next.js
  refuses to build a version with a known advisory) break builds with no code change.
- Trap: running the check in the working tree hides missing files. Always use a clone.
- Trap: tests that write to the real home directory. Set `HOME` and app data-dir env to scratch.

## 2. One-command bring-up

- `docker compose up` starts the app plus its databases/queues, with healthchecks and
  `depends_on: condition: service_healthy`. Seed/migrate in an init service.
- Trap: a compose file that needs an external managed DB or a private image. Provide a local
  substitute (postgres/redis/minio containers) for evaluation.

## 3. CI gates

- CI runs install, lint, typecheck, tests, and build on every PR.
- If CI uses a custom lane runner, it's fine for scorers to miss it. Don't add duplicate
  steps just to be detected. Do make sure the standard script names are what the runner calls.
- Read the latest runs on the default branch, not just the workflow file:
  `gh run list -R <owner>/<repo> --workflow CI --limit 5`, then
  `gh run view <id> --json jobs` for the first failing step. A step that has been red for
  days stops every gate after it, so "CI runs tests" is false in practice. Fixing that one
  step is often the highest-value change in the whole audit. In a fork, `gh` may default
  to the upstream repo; always pass `-R`.
- After unblocking, expect the later steps to surface failures nobody has seen. Run the
  static job's steps locally first, then watch the full run.
- Before every push, run the CI job's exact early steps locally (copy the `run:` lines),
  even for a one-line test fix: a repo's own policy tests (old-names, docs references,
  workflow structure) catch things typecheck and lint don't, and a red first step hides
  every later result for the whole run.
- Tests that read files a fork removed (an enterprise layer, a private package) should
  `skipIf` that file is absent, not be deleted, so they still run where it exists.
- Once unblocked, triage the backlog by cause, not by file: download each shard's log
  (`gh api repos/<o>/<r>/actions/jobs/<id>/logs`), extract the "Failed Tests" sections, and
  group. In one repo, 29 red files came down to five causes: a runner image upgrade (GitHub's
  `ubuntu-latest` moved to 26.04, where bubblewrap works, so a sandbox turned on in fixtures
  written for "no sandbox"); stale expectations after intentional product changes (cite the
  commit); date-dependent tests (pin the clock); Windows paths, modes and signals; and a few
  real product bugs the red CI had hidden.
- Compare every "failure" against a clean clone of the pre-change commit before blaming the
  current change, and record the pre-existing ones so the next full run isn't triaged from scratch.
- Trap: `continue-on-error: true` or `|| true` on a gate is theatre. A gate blocks or it isn't one.
- Projects often have tests that assert on workflow structure (e.g. `ci-workflow.test.ts`);
  run them after editing workflows.

## 4. Dependencies

- Audit gate in CI at `high`: `pnpm audit --prod --audit-level=high`, `npm audit --omit=dev
  --audit-level=high`, `pip-audit`, `cargo audit`, `govulncheck ./...`. Fix the current highs
  first or the new gate fails on day one.
- Fix with same-major patch bumps; for transitive deps use `overrides` (pnpm: in
  `pnpm-workspace.yaml` on pnpm 10+, the `pnpm` field in package.json is ignored), npm
  `overrides`, yarn `resolutions`. Scope a range override: `"undici@>=6.0.0 <7.0.0": 6.29.1`.
- Verify the patched version exists (`pnpm view pkg@x.y.z version`), reinstall, then run the
  tests for every importer of the bumped package.
- Add `.github/dependabot.yml` (or Renovate): one entry per lockfile directory plus
  `github-actions` and `docker`; group minor+patch so it doesn't open 40 PRs a week; cap
  `open-pull-requests-limit`.
- Trap: an audit gate can go red on unrelated PRs when a new advisory lands. That is the
  point; say so to the user so it isn't a surprise.

## 5. Secret hygiene

- Real secret in history → stop, tell the user, it needs rotation (a permission-level action).
- Test-fixture credentials: where the test doesn't need a fixed value, generate one at
  runtime (`randomBytes(4).toString("hex")`, `randomUUID()`, `secrets.token_hex()`). Where a
  fixed value is asserted, keep it and make the name say fixture.
- Respect length limits (VNC/DES passwords are 8 chars, etc.) when generating.
- Add a secret scanner in CI if none exists. Two options:
  - gitleaks (or trufflehog `--only-verified`) with an allowlist for fixture paths, if you
    can run it locally first;
  - with no new tool: a repo test that scans `git ls-files` for provider-prefixed key formats
    (AKIA…, ghp_…, xox…, sk-ant-…/sk-proj-…, AIza…) and full PEM private-key bodies, and fails
    only when the random part doesn't look made up (an ascending run like `abcde`/`01234`, a
    repeated-character run, or words like test/fixture/example). Redaction tests keep their
    obvious fakes. Prove it by planting a realistic key in a temporary tracked file and
    watching it fail, and build the test's own realistic sample at run time, or it flags
    itself once committed. Run it as its own early CI step.
- Trap: obfuscating a literal (`"sec" + "ret"`) to dodge a scanner. Never.
- Common false positives: PEM headers inside a regex, local-server placeholder keys
  (`apiKey: "ollama"`), `CHANGE_ME` defaults. Report them as such.

## 6. Configuration / env documentation

- First find out how env reaches the app: does the server load `.env`? Does compose use
  `env_file:` or map named variables only? Adding a variable to `.env.example` that compose
  never passes through misleads users. Mapping it as `${VAR:-}` can set an empty string that
  overrides a config-file value.
- `.env.example` lists exactly the variables the documented run path consumes, each with a
  one-line comment.
- Operator-facing variables the app reads directly go in a reference table in the
  self-hosting or config doc, next to the behaviour they change. Add a small test that
  extracts the names from the loader and asserts the doc table matches, so it stays complete.
- Internal/test/CI knobs (hundreds in big repos) don't belong in either. Don't dump them.

## 7. God files

- Find seams: route groups by URL prefix, handler families, pure helpers, state reducers,
  per-provider drivers. Use the existing test file's `describe` blocks as a map.
- Extract one seam per change: move code, import it back, run that area's tests plus
  typecheck, then the next. Keep behaviour identical. No refactors in the same change.
- Split the matching giant test file along the same seams.
- Add or tighten a size ratchet test so files don't regrow (allowlist current offenders at
  their current size; fail if they grow or a new file crosses the limit).
- Good first cuts: pure helpers with their own tests (filename sanitising, argument parsing,
  schema checks), a contract interface separated from its implementation, a cluster of
  route handlers or IPC handlers with their state. Update every importer to the new home.
- Script the move (cut the exact block from the source, write it out, diff it against the
  original to prove it's byte-identical), then let the compiler's unused-import errors tell
  you what to prune. Beware lines holding two import statements: never delete a whole line
  blind.
- `check`-style syntax passes don't catch a leftover reference to moved state in plain JS;
  grep the old file for every moved name.
- Parallel agents in separate git worktrees work well for independent files; review each
  diff before applying it (`git -C <wt> add -N <new files>; git -C <wt> diff | git apply --3way`).
- Trap: a mechanical cut into `part1.ts`/`part2.ts`, or barrel files that re-export
  everything, adds files without reducing coupling.

## 8. Docs & onboarding

- README has, as headings: what it is, Install / Requirements, Run, Test, Configuration,
  Contributing, License. Short and accurate beats long.
- CONTRIBUTING, SECURITY (how to report), LICENSE, issue/PR templates, CODE_OF_CONDUCT.
- CHANGELOG or GitHub release notes generated from tags.

## 9. History & releases

- Tags that exist locally but not on the remote: `git ls-remote --tags origin | wc -l` vs
  `git tag | wc -l`. Pushing them (`git push origin --tags`) is outward-facing, so ask first.
- Semver tags (`vX.Y.Z`) per release; a release workflow that builds from the tag.
