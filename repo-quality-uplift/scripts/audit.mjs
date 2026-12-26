#!/usr/bin/env node
// Static repository quality audit. Zero dependencies; Node >= 18.
// Usage: node audit.mjs [repo-dir] [--json] [--top N]
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";

const args = process.argv.slice(2);
const root = args.find(a => !a.startsWith("--")) ?? process.cwd();
const asJson = args.includes("--json");
const topN = Number(args[args.indexOf("--top") + 1]) || 15;

const sh = (cmd, cmdArgs) => {
  try { return execFileSync(cmd, cmdArgs, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }).trim(); }
  catch { return ""; }
};
const read = rel => { try { return readFileSync(join(root, rel), "utf8"); } catch { return ""; } };
const has = rel => existsSync(join(root, rel));

const files = sh("git", ["ls-files"]).split("\n").filter(Boolean);
if (files.length === 0) { console.error(`No tracked files under ${root} (not a git repo?)`); process.exit(2); }

const SOURCE_EXT = new Set([".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".py", ".go", ".rs", ".java", ".kt", ".swift", ".rb", ".php", ".cs", ".cpp", ".cc", ".c", ".h", ".hpp", ".scala", ".dart", ".vue", ".svelte"]);
const GENERATED = /(^|\/)\.(grok|claude|codex|cursor|windsurf|agents)\/|(^|\/)(node_modules|dist[^/]*|build|out|vendor|third_party|\.next|coverage|__generated__|generated)\/|\.min\.|\.d\.ts$|(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock|go\.sum|poetry\.lock)$/;
const TEST = /(^|\/)(tests?|__tests__|spec|e2e)\/|[._-](test|spec|node-test|e2e)\.[a-z]+$|_test\.(go|py)$|(^|\/)test_[^/]+\.py$/i;

const source = files.filter(f => SOURCE_EXT.has(extname(f)) && !GENERATED.test(f));
const tests = source.filter(f => TEST.test(f));
const prod = source.filter(f => !TEST.test(f));

const loc = f => { try { const s = statSync(join(root, f)); if (s.size > 4e6) return 0; return read(f).split("\n").length; } catch { return 0; } };
const sized = prod.map(f => ({ file: f, loc: loc(f) })).sort((a, b) => b.loc - a.loc);
const sizedTests = tests.map(f => ({ file: f, loc: loc(f) })).sort((a, b) => b.loc - a.loc);
const totalLoc = sized.reduce((n, x) => n + x.loc, 0) + sizedTests.reduce((n, x) => n + x.loc, 0);

// --- stack and toolchain -------------------------------------------------
const pkg = (() => { try { return JSON.parse(read("package.json")); } catch { return null; } })();
const scripts = pkg?.scripts ?? {};
const stack = [pkg && "node", has("pyproject.toml") || has("requirements.txt") ? "python" : null, has("go.mod") && "go", has("Cargo.toml") && "rust", has("pom.xml") || has("build.gradle") || has("build.gradle.kts") ? "jvm" : null].filter(Boolean);
const runtimePin = [".nvmrc", ".node-version", ".tool-versions", ".python-version", "rust-toolchain.toml", "rust-toolchain", ".mise.toml", "mise.toml"].filter(has);
const lockfiles = ["pnpm-lock.yaml", "package-lock.json", "yarn.lock", "bun.lockb", "bun.lock", "poetry.lock", "uv.lock", "Pipfile.lock", "go.sum", "Cargo.lock"].filter(f => files.includes(f));
const lintConfigs = files.filter(f => /(^|\/)(\.?eslintrc(\.[a-z]+)?|eslint\.config\.[cm]?[jt]s|\.?oxlintrc(\.json)?|oxlint\.json|biome\.jsonc?|\.prettierrc(\.[a-z]+)?|prettier\.config\.[cm]?js|\.editorconfig|ruff\.toml|\.ruff\.toml|\.flake8|\.pylintrc|\.golangci\.ya?ml|rustfmt\.toml|clippy\.toml|\.rubocop\.yml)$/.test(f) && !GENERATED.test(f));
const pyproject = read("pyproject.toml");
if (/\[tool\.(ruff|black|flake8|pylint|isort)/.test(pyproject)) lintConfigs.push("pyproject.toml [tool.*]");
const testConfigs = files.filter(f => /(^|\/)(vitest\.config|jest\.config|playwright\.config|cypress\.config|karma\.conf|pytest\.ini|tox\.ini|noxfile\.py|conftest\.py|\.mocharc)/.test(f) && !GENERATED.test(f));
if (/\[tool\.pytest/.test(pyproject)) testConfigs.push("pyproject.toml [tool.pytest]");
const viteTest = files.filter(f => /(^|\/)vite\.config\.[cm]?[jt]s$/.test(f) && /\btest\s*:/.test(read(f)));
const typecheck = files.filter(f => /(^|\/)(tsconfig[^/]*\.json|mypy\.ini|pyrightconfig\.json)$/.test(f) && !GENERATED.test(f)).length > 0 || /\[tool\.(mypy|pyright)/.test(pyproject);

// --- CI --------------------------------------------------------------------
const workflows = files.filter(f => /^\.github\/workflows\/.+\.ya?ml$/.test(f) || /^(\.gitlab-ci\.yml|\.circleci\/config\.yml|azure-pipelines\.yml|Jenkinsfile|\.buildkite\/)/.test(f));
const ciText = workflows.map(read).join("\n");
const ciRunsScript = name => new RegExp(`\\b(npm|pnpm|yarn|bun)\\s+(run\\s+)?${name}\\b`).test(ciText);
const ci = {
  workflows,
  tests: /\b(vitest|jest|pytest|go test|cargo test|mocha|playwright test|node --test|tox|nox|gradle(w)? test|mvn .*test)\b/.test(ciText) || ciRunsScript("test"),
  lint: /\b(eslint|oxlint|biome (check|lint|ci)|ruff|flake8|pylint|golangci-lint|cargo clippy|rubocop)\b/.test(ciText) || ciRunsScript("lint"),
  typecheck: /\b(tsc|mypy|pyright|cargo check|go vet)\b/.test(ciText) || ciRunsScript("typecheck") || ciRunsScript("type-check"),
  depAudit: /\b(npm audit|pnpm audit|yarn (npm )?audit|pip-audit|safety check|cargo audit|govulncheck|osv-scanner|dependency-review-action|trivy|snyk|socket\.dev|socketsecurity)\b/.test(ciText),
  secretScan: /\b(gitleaks|trufflehog|detect-secrets|secret-scanning)\b/.test(ciText) || /name:[^\n]*\b(secret|credential)s?\b[^\n]*\bscan|name:[^\n]*\bscan[^\n]*\b(secret|credential)s?\b/i.test(ciText),
  deploy: /\b(deploy|release|publish|docker\/build-push-action|electron-builder)\b/i.test(ciText),
};
const depUpdate = [".github/dependabot.yml", ".github/dependabot.yaml", "renovate.json", "renovate.json5", ".github/renovate.json", ".renovaterc", ".renovaterc.json"].filter(f => files.includes(f));

// --- docs and reproducibility ---------------------------------------------
const readme = read(files.find(f => /^readme(\.md|\.rst|\.txt)?$/i.test(f)) ?? "README.md");
const readmeSections = ["install", "usage|run|getting started|quick ?start", "test", "contribut", "licen[cs]e", "config|environment"].map(k => ({ k, ok: new RegExp(`^#+ .*(${k})`, "im").test(readme) }));
const docs = {
  readmeLines: readme ? readme.split("\n").length : 0,
  readmeMissing: readmeSections.filter(s => !s.ok).map(s => s.k),
  contributing: files.some(f => /(^|\/)CONTRIBUTING\.md$/i.test(f)),
  license: files.some(f => /^(LICEN[CS]E|COPYING)(\.|$)/i.test(f)),
  security: files.some(f => /(^|\/)SECURITY\.md$/i.test(f)),
  changelog: files.some(f => /^CHANGELOG/i.test(f)),
  envExample: files.filter(f => /(^|\/)(\.env\.example|\.env\.sample|\.env\.template|\.dev\.vars\.example|example\.env)$/.test(f)),
  dockerfile: files.some(f => /(^|\/)Dockerfile[^/]*$/.test(f)),
  compose: files.filter(f => /(^|\/)(docker-)?compose[^/]*\.ya?ml$/.test(f)),
  devcontainer: files.some(f => f.startsWith(".devcontainer/")),
};

// --- env vars used vs documented ------------------------------------------
const ENV_RE = [/process\.env(?:\.|\[["'])([A-Z][A-Z0-9_]{2,})/g, /import\.meta\.env\.([A-Z][A-Z0-9_]{2,})/g, /os\.(?:environ(?:\.get)?\(?\[?|getenv\()["']([A-Z][A-Z0-9_]{2,})/g, /os\.Getenv\("([A-Z][A-Z0-9_]{2,})"/g, /env::var\("([A-Z][A-Z0-9_]{2,})"/g, /Deno\.env\.get\("([A-Z][A-Z0-9_]{2,})"/g];
const IGNORE_ENV = /^(NODE_ENV|HOME|PATH|USER|USERPROFILE|APPDATA|LOCALAPPDATA|TMP|TEMP|TMPDIR|SHELL|CI|GITHUB_[A-Z_]+|RUNNER_[A-Z_]+|PWD|LANG|LC_[A-Z]+|TERM|XDG_[A-Z_]+|DISPLAY|WAYLAND_DISPLAY|DEBUG|VITEST[A-Z_]*|JEST_[A-Z_]+|npm_[a-z_]+|SystemRoot|ComSpec|PROGRAMFILES|ProgramFiles|PROCESSOR_ARCHITECTURE|PORT)$/;
const usedEnv = new Map();
for (const f of prod) {
  const text = read(f);
  for (const re of ENV_RE) for (const m of text.matchAll(re)) if (!IGNORE_ENV.test(m[1])) { if (!usedEnv.has(m[1])) usedEnv.set(m[1], []); usedEnv.get(m[1]).push(f); }
}
const documentedEnv = new Set();
for (const f of [...docs.envExample, ...files.filter(f => /\.(md|mdx)$/i.test(f) && !GENERATED.test(f))]) for (const m of read(f).matchAll(/\b([A-Z][A-Z0-9_]{2,})\b/g)) documentedEnv.add(m[1]);
const SECRETISH_NAME = /(SECRET|TOKEN|PASSWORD|PASSWD|API_?KEY|PRIVATE_KEY|CLIENT_ID|DSN|DATABASE_URL|_KEY$)/;
const missingEnv = [...usedEnv.keys()].filter(k => !documentedEnv.has(k)).sort();
const missingSecretEnv = missingEnv.filter(k => SECRETISH_NAME.test(k));

// --- secret-like literals ---------------------------------------------------
const SECRET_PATTERNS = [
  ["private key", /-----BEGIN (RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----(\\n|\s)*[A-Za-z0-9+/]{40}/],
  ["aws key", /\bAKIA[0-9A-Z]{16}\b/],
  ["github token", /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ["slack token", /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ["openai/anthropic key", /\bsk-(ant-|proj-)?[A-Za-z0-9_-]{32,}\b/],
  ["google api key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["assigned literal", /\b(password|passwd|pwd|secret|api_?key|access_?token|auth_?token|client_secret)\s*[:=]\s*["'`][^"'`\s$]{6,}["'`]/i],
];
const FIXTURE_HINT = /(fixture|fake|dummy|example|placeholder|synthetic|test|mock|canary|not[-_ ]a[-_ ]real|redacted|change[-_]?me|xxx|\*\*\*|\.\.\.|<[^>]+>|\$\{)/i;
const secretHits = [];
for (const f of [...prod, ...tests, ...files.filter(f => /\.(ya?ml|json|toml|ini|env|sh|ps1|properties)$/.test(f) && !GENERATED.test(f) && !/lock/.test(f))]) {
  const lines = read(f).split("\n");
  lines.forEach((line, i) => {
    if (line.length > 2000) return;
    if (/BEGIN [A-Z ]*PRIVATE KEY-----\s*$/.test(line)) line += lines[i + 1] ?? "";
    for (const [kind, re] of SECRET_PATTERNS) {
      const m = line.match(re);
      if (!m) continue;
      secretHits.push({ file: f, line: i + 1, kind, inTest: TEST.test(f), looksLikeFixture: FIXTURE_HINT.test(m[0]) });
      break;
    }
  });
}
const committedEnvFiles = files.filter(f => /(^|\/)\.env(\.[a-z]+)?$/.test(f) && !/\.(example|sample|template)$/.test(f));

// --- history ----------------------------------------------------------------
const commits = Number(sh("git", ["rev-list", "--count", "HEAD"])) || 0;
const authors = sh("git", ["shortlog", "-sne", "HEAD"]).split("\n").filter(Boolean).length;
const lastCommit = sh("git", ["log", "-1", "--format=%cI"]);
const localTags = sh("git", ["tag"]).split("\n").filter(Boolean);
const semverTags = localTags.filter(t => /^v?\d+\.\d+\.\d+/.test(t));
const remote = sh("git", ["remote"]).split("\n")[0];
const remoteTagCount = remote ? sh("git", ["ls-remote", "--tags", remote]).split("\n").filter(l => l && !l.endsWith("^{}")).length : null;

// --- report -----------------------------------------------------------------
const over500 = sized.filter(x => x.loc > 500), over1000 = sized.filter(x => x.loc > 1000);
const report = {
  root, stack, files: files.length, sourceFiles: source.length, testFiles: tests.length, totalLoc,
  testRatio: prod.length ? +(tests.length / prod.length).toFixed(2) : 0,
  toolchain: { runtimePin, engines: pkg?.engines ?? null, packageManager: pkg?.packageManager ?? null, lockfiles, lintConfigs, testConfigs: [...testConfigs, ...viteTest.map(f => `${f} (test block)`)], typecheck, scripts: Object.keys(scripts).filter(k => /^(test|lint|typecheck|type-check|build|format|check|dev|start)$/.test(k)) },
  ci: { ...ci, depUpdate },
  docs,
  env: { used: usedEnv.size, documented: documentedEnv.size, missing: missingEnv.length, missingSecretLike: missingSecretEnv },
  secrets: { committedEnvFiles, hits: secretHits.length, nonFixtureHits: secretHits.filter(h => !h.looksLikeFixture), fixtureHits: secretHits.filter(h => h.looksLikeFixture).length },
  size: { over500: over500.length, over1000: over1000.length, largest: sized.slice(0, topN), largestTests: sizedTests.slice(0, 5) },
  history: { commits, authors, lastCommit, localTags: localTags.length, semverTags: semverTags.length, remoteTags: remoteTagCount },
};

if (asJson) { console.log(JSON.stringify(report, null, 2)); process.exit(0); }

const ok = b => (b ? "yes" : "**NO**");
const list = (xs, n = 8) => (xs.length ? xs.slice(0, n).join(", ") + (xs.length > n ? ` (+${xs.length - n})` : "") : "none");
const out = [];
out.push(`# Repo quality audit: ${basename(root)}`, "");
out.push(`Stack: ${list(stack)} · ${report.files} tracked files · ${report.sourceFiles} source files · ${report.totalLoc.toLocaleString()} LOC · ${report.testFiles} test files (ratio ${report.testRatio})`, "");
out.push("## 1. Fresh clone → install → build → test");
out.push(`- Runtime pinned (.nvmrc/.tool-versions/...): ${ok(runtimePin.length)} ${runtimePin.length ? `(${list(runtimePin)})` : ""}${pkg?.engines ? ` · engines ${JSON.stringify(pkg.engines)}` : ""}`);
out.push(`- Lockfile committed: ${ok(lockfiles.length)} (${list(lockfiles)})${pkg?.packageManager ? ` · packageManager ${pkg.packageManager}` : ""}`);
out.push(`- Standard scripts: ${list(report.toolchain.scripts)}`);
out.push(`- Test config: ${list(report.toolchain.testConfigs)}`);
out.push(`- **Run it for real** — this audit is static. Clone into a scratch dir and run install/lint/typecheck/test (see SKILL.md step 2).`, "");
out.push("## 2. CI");
out.push(`- Workflows: ${list(workflows)}`);
out.push(`- Runs tests: ${ok(ci.tests)} · lint: ${ok(ci.lint)} · typecheck: ${ok(ci.typecheck)} · dep audit: ${ok(ci.depAudit)} · secret scan: ${ok(ci.secretScan)} · deploy/release: ${ok(ci.deploy)}`);
out.push(`- Dependency update bot: ${ok(depUpdate.length)} ${depUpdate.length ? `(${list(depUpdate)})` : ""}`, "");
out.push("## 3. Lint / format");
out.push(`- Config files: ${list(lintConfigs)}`, "");
out.push("## 4. Docs & onboarding");
out.push(`- README: ${docs.readmeLines} lines; sections missing: ${list(docs.readmeMissing)}`);
out.push(`- CONTRIBUTING ${ok(docs.contributing)} · LICENSE ${ok(docs.license)} · SECURITY ${ok(docs.security)} · CHANGELOG ${ok(docs.changelog)}`);
out.push(`- Env example: ${list(docs.envExample)} · Dockerfile ${ok(docs.dockerfile)} · compose: ${list(docs.compose)} · devcontainer ${ok(docs.devcontainer)}`);
out.push(`- Env vars read in code: ${usedEnv.size}; not documented anywhere: ${missingEnv.length}; secret-like and undocumented: ${list(missingSecretEnv, 20)}`, "");
out.push("## 5. Security hygiene");
out.push(`- Committed .env files: ${list(committedEnvFiles)}`);
out.push(`- Secret-like literals: ${secretHits.length} (${report.secrets.fixtureHits} look like fixtures). Not obviously fixtures:`);
for (const h of report.secrets.nonFixtureHits.slice(0, 25)) out.push(`  - ${h.file}:${h.line} — ${h.kind}${h.inTest ? " (test file)" : ""}`);
out.push("");
out.push("## 6. Code size");
out.push(`- Production files > 500 LOC: ${over500.length} · > 1000 LOC: ${over1000.length}`);
for (const x of sized.slice(0, topN)) out.push(`  - ${x.loc.toString().padStart(6)}  ${x.file}`);
out.push(`- Largest tests: ${sizedTests.slice(0, 5).map(x => `${x.file} (${x.loc})`).join(", ") || "none"}`, "");
out.push("## 7. History");
out.push(`- ${commits} commits · ${authors} authors · last ${lastCommit}`);
out.push(`- Tags: ${localTags.length} local (${semverTags.length} semver) · ${remoteTagCount ?? "?"} on remote${remoteTagCount === 0 && localTags.length ? "  ← tags never pushed" : ""}`);
console.log(out.join("\n"));
