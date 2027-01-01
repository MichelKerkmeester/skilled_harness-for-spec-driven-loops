---
title: "Spec Kit: Tooling and scripts, code guards"
description: "Feature catalog for the tooling and scripts category of the system-spec-kit skill."
version: 1.6.6.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "architecture boundary enforcement"
  - "check-architecture-boundaries"
  - "shared neutrality"
  - "import restriction"
  - "thin wrapper validation"
  - "code standards alignment"
  - "MODULE COMPONENT headers"
  - "import ordering"
  - "constant naming convention"
  - "sk-code standards compliance"
  - "dist freshness enforcement"
  - "dist-freshness.cjs"
  - "checkPackageFreshness"
  - "compiled validation orchestrator is stale"
  - "STALE DIST WARNING"
  - "markdown link integrity"
  - "check-markdown-links"
  - "broken markdown links"
  - "link integrity guard"
  - "dead doc link detection"
  - "sk-git worktree convention"
  - "wt/{NNNN}-{name} numbered worktree"
  - ".worktrees directory naming"
  - "numbered worktree branch convention"
  - "git worktree counter max plus one"
  - "source-dist alignment enforcement"
  - "check-source-dist-alignment"
  - "orphaned build artifact detection"
  - "dist lib source mapping"
  - "build artifact cleanup"
---

# Spec Kit: Tooling and scripts, code guards

[All features](feature-catalog.md) · [Architecture boundary enforcement](#architecture-boundary-enforcement) · [Code standards alignment](#code-standards-alignment) · [Dist-freshness enforcement](#dist-freshness-enforcement) · [Markdown link integrity guard](#markdown-link-integrity-guard) · [sk-git numbered worktree convention](#sk-git-numbered-worktree-convention) · [Source-dist alignment enforcement](#source-dist-alignment-enforcement)

---

## Architecture boundary enforcement

Use this guard to keep the package sections from importing across their boundaries. The checker runs over the surviving package tree as part of `npm run check` and fails the run when a rule is broken.

**Example:** `cd .skilled/skills/system-spec-kit/runtime/cli && npm run check`

### How it works

`check-architecture-boundaries.ts` enforces two rules from `ARCHITECTURE.md` that were previously documentation-only with no automated enforcement:

1. `shared/` must not import from `runtime/` or `runtime/cli/`. GAP A walks all `.ts` files in `shared/` and extracts module specifiers, skipping block and line comments. It flags any import that matches a relative path to `runtime/` or `runtime/cli/` at any depth, or a package-form import like `@spec-kit/runtime/` or `@spec-kit/cli/`.
2. `runtime/scripts/` must contain only thin compatibility wrappers that delegate to canonical `runtime/cli/dist/` implementations. GAP B scans the top-level `.ts` files in `runtime/scripts/` (non-recursive) and verifies three conditions per file: at most 50 substantive lines (non-blank, non-comment), a `child_process` import and a reference to `runtime/cli/dist/` somewhere in its content. Failure on any condition flags the file as not a valid wrapper.

### Limits

- The import ban in GAP A is an absolute prohibition with no allowlist.

### Source

| File | Type | Role |
|---|---|---|
| `runtime/cli/evals/check-architecture-boundaries.ts` | Code | Enforces both rules (GAP A shared neutrality, GAP B wrapper-only scripts) |
| `runtime/cli/tests/architecture-boundary-enforcement.vitest.ts` | Test | Violation tests: T39 (GAP A multi-syntax imports), T40-T43 (GAP B wrapper failures and bypass patterns), T44 (valid wrapper pass), T45 (no false positives for allowed cross-module imports) |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/no-symlinks-in-lib-tree.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/architecture-boundary-enforcement.md` | Playbook | Scenario that names this feature |

---

## Code standards alignment

Use this to check the style conventions the package source follows and to see where each rule is written down. It records a cleanup pass that fixed 45 places where comments, file headers, naming patterns or import ordering did not match the agreed rules.

**Example:** `cd .skilled/skills/system-spec-kit/runtime && npm run check`

### How it works

All modified files were reviewed against sk-code OPENCODE route standards. The standards apply to the surviving package source. The checklists live in sk-code. At HEAD the live codebase uses MODULE/COMPONENT headers plus purposeful inline comments where explanation adds value.

#### Purposeful comments and retired AI-intent prefixes

- `sk-code/references/opencode/shared/universal_patterns.md` documents the purposeful-comment rule used at HEAD.
- `sk-code/assets/opencode/checklists/typescript-checklist.md` keeps file headers as a compliance check.
- Legacy AI-intent prefixes (`AI-WHY`, `AI-TRACE`, `AI-GUARD`) are no longer part of the active convention. `rg "AI-(WHY|TRACE|GUARD):" .skilled/skills/system-spec-kit/runtime` returns no matches at HEAD.
- The live alignment posture uses standardized `// MODULE:` and `// COMPONENT:` headers plus targeted explanatory comments rather than AI-intent marker prefixes.

#### MODULE/COMPONENT headers

- Rule mapping: `sk-code/assets/opencode/checklists/typescript-checklist.md` (required file header format by language) and `sk-code/references/opencode/typescript/quality-standards.md` (file header and module boundary standards).

File-level evidence at HEAD covers 10 files with 1 header each:

- `runtime/handlers/memory-save.ts` (removed with the memory server) had `1`.
- `runtime/lib/search/folder-discovery.ts` has `1`.
- `runtime/lib/search/folder-discovery.ts` has `1`.
- `runtime/lib/search/rsf-fusion.ts` (deleted) had `1`.
- `runtime/lib/search/graph-search-fn.ts` (removed with the memory server) had `1`.
- `runtime/lib/scoring/composite-scoring.ts` (removed with the memory server) had `1`.
- `runtime/lib/parsing/trigger-matcher.ts` (removed with the memory server) had `1`.
- `runtime/lib/cognitive/co-activation.ts` (removed with the memory server) had `1`.
- `runtime/lib/search/query-classifier.ts` (removed with the memory server) had `1`.
- `runtime/lib/search/channel-representation.ts` (removed with the memory server) had `1`.
- Verification method: `rg "^//\\s*(MODULE|COMPONENT):" <file>` returns one marker per file in the list above.

#### Import ordering and grouping

- Rule mapping: `sk-code/references/opencode/typescript/style-guide.md` (import order).
- `runtime/handlers/memory-save.ts:6-21` (removed with the memory server) had grouped import blocks: `Node built-ins`, then `Shared packages`, then `Internal modules`.
- `runtime/lib/search/folder-discovery.ts` separates runtime imports and `type` imports.
- `runtime/lib/search/graph-search-fn.ts:6-10` (removed with the memory server) kept runtime imports before `import type`.

#### Constant naming

- Rule mapping: `sk-code/references/opencode/typescript/style-guide.md` (TypeScript constants use UPPER_SNAKE). The rename went from `specFolderLocks` to `SPEC_FOLDER_LOCKS`.
- `runtime/handlers/save/spec-folder-mutex.ts` (removed, because only its own test imported it) defined `const SPEC_FOLDER_LOCKS = ...`.
- `runtime/cli/continuity/generate-context.ts`, which holds the live save lock, names its constants the same way: `CANONICAL_SAVE_LOCK_DIR` and `CANONICAL_SAVE_STALE_MS`.
- `rg "\\bspecFolderLocks\\b" runtime --glob "*.ts"` returns no matches.

#### Verification commands

- Lint (MCP server scope): `cd .skilled/skills/system-spec-kit/runtime && npm run lint`
- Lint + type-check bundle: `cd .skilled/skills/system-spec-kit/runtime && npm run check`
- Workspace type-check: `cd .skilled/skills/system-spec-kit && npm run typecheck`

#### Expected compliant output

- `npm run lint` exits `0` and reports `0` warnings and `0` errors.
- `npm run check` exits `0` (lint clean + `npx tsc --noEmit` clean).
- `npm run typecheck` exits `0` across `shared`, `mcp_server` and `scripts`.

#### Configuration links

- ESLint rules: `runtime/eslint.config.mjs`, which includes `@typescript-eslint/no-unused-vars` (error severity).
- TypeScript configs: `tsconfig.json` (workspace references), `runtime/tsconfig.json` and `runtime/cli/tsconfig.json`.
- Script entry points: `runtime/package.json` (`lint`, `check`) and `package.json` at `system-spec-kit` root (`typecheck`).

### Source

| File | Type | Role |
|---|---|---|
| `runtime/cli/continuity/generate-context.ts` | Code | Owns the per-spec-folder save lock and the lock constants named in the evidence above |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/module-header-compliance-via-verify-alignment-drift-py.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/code-standards-alignment.md` | Playbook | Scenario that names this feature |

No test.

---

## Dist-freshness enforcement

Use this before you trust a locally compiled TypeScript build. One shared module, `.skilled/skills/system-spec-kit/runtime/cli/lib/dist-freshness.cjs`, compares a package's watched source files against its compiled dist entry and reports whether the dist output is stale. Every consumer asks that module the same question against the same `DIST_PACKAGES` registry, so there is one place that defines what stale means. Each consumer decides its own response. Some fail closed, some only warn. None of them rebuilds.

### How it works

#### Staleness detection

- `checkPackageFreshness(packageId, options)` resolves a package's watched source files, filtered by extension and per-package exclusions such as `tests/`, `node_modules/` and `dist/`.
- It computes a SHA256 content hash over the same watched source files and checks the per-entry hash cache before falling back to the mtime comparison.
- If the cached hash matches the recomputed hash, the result is `fresh` even when source mtimes are newer than dist mtimes, because the source content is unchanged.
- If no matching cache exists, the checker compares `newestSourceMtime > distMtime`. Stale results still carry the package's `rebuildCommand`.
- The mcp_server build finalizer pre-warms the hash cache after a successful build using the checker's own source enumeration. Lazy cache writes after an mtime-fresh check remain as a fallback.

#### The four consumers

The module has four independent classes of caller, one of which fans out to the surviving CLI shim:

1. **Daemon-backed CLI shims.** `.skilled/bin/skill-advisor.cjs` applies the same guard for the `skill-advisor-cli` entry.
2. **`validate.sh`'s compiled-orchestrator backstop.** `resolve_orchestrator()` in `.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh` calls the module scoped to `system-spec-kit/runtime`'s `validation-orchestrator` entry before delegating a validation run to the compiled Node orchestrator. A stale result prints `ERROR: validate.sh compiled validation orchestrator is stale.` plus the rebuild command and exits 3.
3. **Claude Code PostToolUse hook.** `.skilled/skills/sk-code/sk-code-quality/scripts/check-dist-staleness.sh` (a Python script despite the `.sh` extension) is wired into `.skilled/skills/sk-code/sk-code-quality/scripts/hooks/claude-posttooluse.sh`, which fires on every `Write` and `Edit`. It calls the module's `check-file` command against the edited file. If the file falls under a watched source tree and that package is stale, it prints a `STALE DIST WARNING: <package> -- run: <rebuild command>` banner. It always exits 0.
4. **OpenCode plugin.** `.opencode/plugins/system-dist-freshness-guard.js` hooks `tool.execute.before` and warns by appending to its `dist-freshness-guard.log` and injecting a bounded system-context note before a Bash call matching `opencode run` or `validate\.sh` when any of the 7 watched packages is stale. It never throws and never writes to stdout or stderr. It warns once per session on the `session.created` event (deduped by session ID).

#### Fail-closed and warn-only

- `validate.sh`'s backstop is the one hard, fail-closed consumer (exit 3, no fallback to the possibly-stale compiled orchestrator), because a stale validation orchestrator could silently grade a spec folder with outdated rules.
- The CLI shim is similarly fail-closed because it is the sole entrypoint to a daemon call and there is no safe degraded path.
- The hook and the plugin are deliberately warn-only, because they observe general editing activity across the whole repo, not a single validation gate. The hook exits 0 and the plugin only logs and injects context, never blocking. Blocking every edit under a watched source tree on staleness would be far too disruptive for routine iterative development.

### Limits

- None of the four consumer classes auto-rebuilds on detecting staleness. This was a deliberate design decision, not an oversight.
- A `validate.sh` call or a hook firing on an edit frequently runs concurrently with other active editing sessions writing into the same shared, gitignored `dist/` output. An automatic rebuild triggered by one session's freshness check risks compiling another concurrent session's unrelated, uncommitted source changes into that shared dist artifact, contaminating one session's build with another's in-flight edits.
- This exact failure mode occurred once already in this repository's history. That is why every consumer fails closed or warns instead of rebuilding. Each one always asks the operator to run the rebuild command explicitly.

### Source

| File | Type | Role |
|---|---|---|
| `runtime/cli/lib/dist-freshness.cjs` | Code | `checkPackageFreshness()`, `checkFileFreshness()`, `checkAllFreshness()`, the `DIST_PACKAGES` registry and the module's own CLI (`check`, `check-file`, `check-all`, `list`) |
| `.skilled/bin/skill-advisor.cjs` | Code | Same guard for the `skill-advisor-cli` entry |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh` | Code | `resolve_orchestrator()` hard backstop, exit 3 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/check-dist-staleness.sh` | Code | PostToolUse warn-only checker (Python, `.sh` extension) |
| `.skilled/skills/sk-code/sk-code-quality/scripts/hooks/claude-posttooluse.sh` | Code | Dispatches the dist-staleness checker on every `Write`/`Edit` |
| `.opencode/plugins/system-dist-freshness-guard.js` | Code | OpenCode plugin: `tool.execute.before` and `session.created` warnings |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/test-dist-freshness.sh` | Test | Asserts `validate.sh` exits 3 on a stale compiled orchestrator and passes through once fresh |
| `manual-testing-playbook/tooling-and-scripts/cli-dist-freshness-guard.md` | Playbook | CLI-shim guard trip, override and restore (playbook ID 429) |
| `manual-testing-playbook/tooling-and-scripts/validate-sh-dist-freshness-backstop.md` | Playbook | `validate.sh` hard backstop trip and restore (playbook ID 455) |

### Related

- [Source-dist alignment enforcement](#source-dist-alignment-enforcement). A related but distinct concern: it detects orphaned dist artifacts with no source, not source-newer-than-dist staleness.

---

## Markdown link integrity guard

Use this guard to catch documentation links that point at files that no longer exist. It exists because feature removal, migration and deprecation edits deleted snippet files or moved targets without updating the hand-maintained catalog and playbook roots that link to them. Nothing else caught that breakage, so it accumulated silently. `check-markdown-links.cjs` fails a pull request when any relative markdown link or `[id]:` reference definition points at a missing target.

**Example:** `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs`

### How it works

- The guard scans the whole tree rather than changed files only, because a deleted target breaks links in files that did not themselves change.
- It walks a fixed set of documentation roots (`.skilled/skills`, `.skilled/commands`, `.skilled/agents`, plus the `.claude` and `.skilled` agent and command trees).
- For each markdown file it strips fenced and inline code spans first (code is not link surface), then extracts markdown links and reference definitions.
- Each target is resolved against two bases: the source file's own directory and the repository root. It counts as valid if either resolves.
- Archived, generated, changelog and test-fixture paths are excluded by path segment. A small explicit `(file, ref)` allowlist covers intentional template fill-in placeholders plus one illustrative example.
- The inline strip matches equal-length backtick runs and treats a backslash-escaped backtick as literal. It blanks rather than deletes spans so reference definitions are not promoted from stripped lines.
- A `--self-test` mode asserts the inline-code handling against synthetic inputs without walking the filesystem, including the cases that must never be hidden: a real link on the same line as inline code and a link behind escaped backticks.
- The guard is wired into CI through `.github/workflows/markdown-link-integrity.yml`, which runs it on pull requests that touch the documentation trees. Exit code 0 means clean. Exit code 1 lists each broken link.
- It complements the wikilink checker (`check-links.sh`), which validates `[[...]]` links.

#### Check commands

- Whole-tree scan: `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs`
- Inline-code self-test: `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs --self-test`

#### Expected clean output

- The whole-tree scan exits `0` and prints a single `... 0 broken` summary line.
- The self-test exits `0` and prints `self-test: all cases passed`.

### Limits

- The `(file, ref)` allowlist is the only set of waivers. Adding a genuinely new broken link still fails.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` | Code | Repo-wide markdown-link resolver with fenced and inline code stripping, exclusion segments, allowlist and `--self-test` |
| `.github/workflows/markdown-link-integrity.yml` | Config | Runs the guard on pull requests touching the documentation trees |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/markdown-link-integrity-guard.md` | Playbook | Scenario that names this feature |

No test.

### Related

- [Spec validation rule engine](features--validation.md#spec-validation-rule-engine). The wikilink rule lives here.

---

## sk-git numbered worktree convention

Use this when you set up an isolated Git worktree for feature work. Spec-folder work and CLI-dispatched code work often run inside a Git worktree so the live tree is never edited directly. The `sk-git` skill owns all git and version-control intent, including the full create, restructure and finish mechanics. This entry records the naming rule so it is discoverable from the feature inventory.

### How it works

- A feature worktree uses a branch named `wt/{NNNN}-{name}` checked out into a directory named `.worktrees/{NNNN}-{name}`.
- `{NNNN}` is a 4-digit zero-padded global counter computed as `max(existing NNNN under .worktrees/) + 1`. The first worktree is `0001`.
- `{name}` is a short kebab-case description, for example `wt/0001-add-oauth` or `wt/0002-login-bug`.
- The `wt/` branch prefix groups every feature-worktree branch under one folder in Git UIs.
- This numbered convention is distinct from the launch wrapper's ephemeral per-session worktrees, which use `work/{runtime}/{slug}` plus `.worktrees/{runtime}-{slug}`. Those are auto-managed, auto-reaped and intentionally not numbered. The numbered `wt/{NNNN}-{name}` namespace is for deliberate feature worktrees.
- `sk-git` owns worktree create, restructure, branch, conventional commits, PR, merge, rebase and finish-work flows. The full mechanics (counter computation, restructure of legacy worktrees, node_modules symlink gotchas for the MCP server worktrees) live in the skill, not duplicated here, so this catalog entry stays a stable cross-reference rather than a fork that can drift.
- The convention is referenced by the orchestrator dispatch contracts, for example the checkpoint-v2 packet's per-phase cli-opencode dispatch ran inside a fresh worktree.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/SKILL.md` | Document | Owns the numbered worktree convention (`wt/{NNNN}-{name}` branch, `.worktrees/{NNNN}-{name}` dir, 4-digit global max+1 counter) and all git-workflow mechanics. Verified by the skill's own routing and checklist sections rather than a code test in this server |
| `.skilled/skills/sk-git/references/worktree-workflows.md` | Document | Worktree create flow and the branch and directory naming convention |
| `.skilled/skills/sk-git/references/finish-workflows.md` | Document | Finish-work flow for a feature worktree |

No test.

---

## Source-dist alignment enforcement

Use this after deleting or refactoring source files, to find compiled output that no longer has a source behind it. Orphaned `.js` files under `dist/lib/` look functional at runtime but have no maintainable `.ts` source. A large source deletion is exactly when this check earns its place, because a prune leaves orphaned dist output behind.

### How it works

- `check-source-dist-alignment.ts` maps each `.js` file under `dist/lib/` to its expected `.ts` source under `lib/`, reports mismatches and exits non-zero on violations.
- Every `.js` file in `runtime/dist/lib/` must have a corresponding `.ts` source file in `runtime/lib/`. Source files can be silently lost (deleted, renamed or merged into other modules) while their compiled `dist/` output persists indefinitely, which creates phantom modules that appear functional at runtime but have no maintainable source. The script catches that drift automatically.
- It supports a typed allowlist for intentional exceptions, with file, reason, owner and date fields.
- It was added as part of Phase 15 (Internal Module Boundary Remediation) after discovering two orphaned dist artifacts: `dist/lib/utils/retry.js` (source deleted 2026-03-07) and `dist/lib/eval/hydra-baseline.js` (source deleted 2026-03-13, logic moved to `memory-state-baseline.ts`).
- The corresponding policy is documented in `ARCHITECTURE.md` under "Source-Dist Alignment Enforcement".

### Source

| File | Type | Role |
|---|---|---|
| `runtime/cli/evals/check-source-dist-alignment.ts` | Code | Scans dist/lib/*.js, maps each to lib/*.ts and reports orphans |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/source-dist-alignment-validation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/runtime-lineage-naming-parity.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/runtime-family-count-census.md` | Playbook | Scenario that names this feature |

No test. The script is self-verifying (exit code 0 = pass, 1 = violations, 2 = missing dist root).
