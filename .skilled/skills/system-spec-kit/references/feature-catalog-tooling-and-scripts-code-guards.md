---
title: "Spec Kit: TOOLING AND SCRIPTS"
description: "Feature catalog for the TOOLING AND SCRIPTS category of the system-spec-kit skill."
version: 1.6.1.0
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

# Spec Kit: TOOLING AND SCRIPTS

## Architecture boundary enforcement

Automates two import rules: `shared/` must not import from `runtime/` or `runtime/cli/`, and `runtime/scripts/` must contain only thin wrappers.

Architecture boundary enforcement automates two rules: `shared/` must not import from `runtime/` or `runtime/cli/`, and `runtime/scripts/` must contain only thin wrappers.

The codebase has clear boundaries between its major sections, and this tool automatically checks that nobody accidentally crosses them. It is like having walls between departments in an office building: you can communicate through proper channels, but you cannot just reach through the wall and grab something from another department's desk.

### How It Works

Two architecture rules in `ARCHITECTURE.md` were previously documentation-only with no automated enforcement: (1) `shared/` must not import from `runtime/` or `runtime/cli/`, and (2) `runtime/scripts/` must contain only thin compatibility wrappers delegating to canonical `runtime/cli/dist/` implementations.

`check-architecture-boundaries.ts` enforces both rules as part of `npm run check`. GAP A walks all `.ts` files in `shared/`, extracts module specifiers (skipping block and line comments), and flags any import matching relative paths to `runtime/` or `runtime/cli/` at any depth, or package-form `@spec-kit/runtime/` or `@spec-kit/cli/`. This is an absolute prohibition with no allowlist.

GAP B scans top-level `.ts` files in `runtime/scripts/` (non-recursive) and verifies each passes three conditions: at most 50 substantive lines (non-blank, non-comment), contains a `child_process` import and references `runtime/cli/dist/` somewhere in its content. Failure on any condition flags the file as not a valid wrapper.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `runtime/cli/evals/check-architecture-boundaries.ts` | Script (evals) | Architecture boundary enforcement (GAP A: shared neutrality, GAP B: wrapper-only) |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/cli/tests/architecture-boundary-enforcement.vitest.ts` | Automated test | Architecture boundary violation tests: T39 (GAP A multi-syntax imports), T40-T43 (GAP B wrapper failures and bypass patterns), T44 (valid wrapper pass), T45 (no false positives for allowed cross-module imports) |

### Related

- [Tree thinning for spec folder consolidation](feature-catalog-tooling-and-scripts-session-input.md#tree-thinning-for-spec-folder-consolidation)
- [Progressive validation for spec documents](feature-catalog-tooling-and-scripts-validation.md#progressive-validation-for-spec-documents)

## Code standards alignment

Brings comments, MODULE/COMPONENT headers, import ordering and constant naming into line with the sk-code OPENCODE route standards.

Code standards alignment brought comments, MODULE/COMPONENT headers, import ordering, and constant naming into line with sk-code OPENCODE route standards.

This was a cleanup pass that made the code follow a consistent style across the project. It fixed 45 places where comments, file headers, naming patterns or import ordering did not match the agreed-upon rules. Think of it like an editor going through a document to make sure every chapter uses the same formatting and citation style.

### How It Works

All modified files were reviewed against sk-code OPENCODE route standards. At HEAD, the live codebase uses MODULE/COMPONENT headers plus purposeful inline comments where explanation adds value. Legacy AI-intent prefixes (`AI-WHY`, `AI-TRACE`, `AI-GUARD`) are no longer part of the active convention, and `rg "AI-(WHY|TRACE|GUARD):" .skilled/skills/system-spec-kit/runtime` returns no matches.

### Implementation

### SOURCE EVIDENCE

### 1) Purposeful comments and retired AI-intent prefixes

- **Rule mapping**
  - `sk-code/references/opencode/shared/universal_patterns.md` documents the purposeful-comment rule used at HEAD.
  - `sk-code/assets/opencode/checklists/typescript-checklist.md` keeps file headers as a compliance check.
- **HEAD evidence**
  - `rg "AI-(WHY|TRACE|GUARD):" .skilled/skills/system-spec-kit/runtime` returns no matches at HEAD.
  - The live alignment posture uses standardized `// MODULE:` / `// COMPONENT:` headers and targeted explanatory comments rather than AI-intent marker prefixes.

### 2) MODULE/COMPONENT headers

- **Rule mapping**
  - `sk-code/assets/opencode/checklists/typescript-checklist.md` (required file header format by language)
  - `sk-code/references/opencode/typescript/quality-standards.md` (file header and module boundary standards)
- **File-level evidence (10 files, 1 header each at HEAD)**
  - `runtime/handlers/memory-save.ts` (removed with the memory server) → was `1`
  - `runtime/lib/search/folder-discovery.ts` → `1`
  - `runtime/lib/search/folder-discovery.ts` → `1`
  - `runtime/lib/search/rsf-fusion.ts` (deleted) → was `1`
  - `runtime/lib/search/graph-search-fn.ts` (removed with the memory server) → was `1`
  - `runtime/lib/scoring/composite-scoring.ts` (removed with the memory server) → was `1`
  - `runtime/lib/parsing/trigger-matcher.ts` (removed with the memory server) → was `1`
  - `runtime/lib/cognitive/co-activation.ts` (removed with the memory server) → was `1`
  - `runtime/lib/search/query-classifier.ts` (removed with the memory server) → was `1`
  - `runtime/lib/search/channel-representation.ts` (removed with the memory server) → was `1`
- **Verification method**
  - `rg "^//\\s*(MODULE|COMPONENT):" <file>` returns one marker per file in the list above.

### 3) Import ordering and grouping

- **Rule mapping**
  - `sk-code/references/opencode/typescript/style-guide.md` (import order)
- **File-level evidence**
  - `runtime/handlers/memory-save.ts:6-21` (removed with the memory server) had grouped import blocks:
    - `Node built-ins` → `Shared packages` → `Internal modules`
  - `runtime/lib/search/folder-discovery.ts` separates runtime imports and `type` imports.
  - `runtime/lib/search/graph-search-fn.ts:6-10` (removed with the memory server) kept runtime imports before `import type`.

### 4) Constant naming (`specFolderLocks` → `SPEC_FOLDER_LOCKS`)

- **Rule mapping**
  - `sk-code/references/opencode/typescript/style-guide.md` (TypeScript constants use UPPER_SNAKE)
- **File-level evidence**
  - `runtime/handlers/save/spec-folder-mutex.ts` (removed, because only its own test imported it) defined `const SPEC_FOLDER_LOCKS = ...`.
  - `runtime/cli/continuity/generate-context.ts`, which holds the live save lock, names its constants the same way: `CANONICAL_SAVE_LOCK_DIR` and `CANONICAL_SAVE_STALE_MS`.
  - `rg "\\bspecFolderLocks\\b" runtime --glob "*.ts"` returns no matches.

---

### VERIFICATION TRACEABILITY

### Lint/check commands

- Lint (MCP server scope):
  - `cd .skilled/skills/system-spec-kit/runtime && npm run lint`
- Lint + type-check bundle:
  - `cd .skilled/skills/system-spec-kit/runtime && npm run check`
- Workspace type-check:
  - `cd .skilled/skills/system-spec-kit && npm run typecheck`

### Expected compliant output

- `npm run lint` exits `0` and reports `0` warnings / `0` errors.
- `npm run check` exits `0` (lint clean + `npx tsc --noEmit` clean).
- `npm run typecheck` exits `0` across `shared`, `mcp_server` and `scripts`.

### Configuration links (rules and enforcement points)

- ESLint rules:
  - `runtime/eslint.config.mjs`
  - Includes `@typescript-eslint/no-unused-vars` (error severity).
- TypeScript configs:
  - `tsconfig.json` (workspace references)
  - `runtime/tsconfig.json`
  - `runtime/cli/tsconfig.json`
- Script entry points:
  - `runtime/package.json` (`lint`, `check`)
  - `package.json` at `system-spec-kit` root (`typecheck`)

### Related

### SOURCE FILES
### Representative implementation
| File | Layer | Role |
|------|-------|------|
| `runtime/cli/continuity/generate-context.ts` | CLI/continuity | Owns the per-spec-folder save lock and the lock constants named in the evidence above |
---
### SOURCE METADATA

## Dist-freshness enforcement

Shared source-vs-dist staleness detection for local TypeScript build outputs.

Dist-freshness enforcement is a shared source-vs-dist staleness check for local TypeScript build outputs: it compares the newest mtime among a package's watched source files against its compiled dist entry and reports whether the dist output is stale, without ever attempting to rebuild it itself.

The check lives in one module, `.skilled/skills/system-spec-kit/runtime/cli/lib/dist-freshness.cjs`, and is consumed by four independent classes of caller across the repo: the daemon-backed CLI shims, a hard validation backstop, a Claude Code hook, and an OpenCode plugin. Each consumer decides its own response to staleness — some fail closed, some only warn — but every consumer asks the same shared module the same question against the same `DIST_PACKAGES` registry, so there is one place that defines what "stale" means.

### How It Works

#### Staleness Detection

`checkPackageFreshness(packageId, options)` resolves a package's watched source files (filtered by extension and per-package exclusions such as `tests/`, `node_modules/`, `dist/`), computes a SHA256 content hash over the same watched source files, and checks the per-entry hash cache before falling back to the mtime comparison. If the cached hash matches the recomputed hash, the result is `fresh` even when source mtimes are newer than dist mtimes because the source content is unchanged. If no matching cache exists, the checker compares `newestSourceMtime > distMtime`; stale results still carry the package's `rebuildCommand`. The mcp_server build finalizer now pre-warms the hash cache after a successful build using the checker's own source enumeration, while lazy cache writes after an mtime-fresh check remain as a fallback.

#### Four Consumer Classes

The module has four independent classes of caller, one of which fans out to the surviving CLI shim:

2. **`validate.sh`'s compiled-orchestrator backstop**: `resolve_orchestrator()` in `.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh` calls the module scoped to `system-spec-kit/runtime`'s `validation-orchestrator` entry before delegating a validation run to the compiled Node orchestrator. A stale result prints `ERROR: validate.sh compiled validation orchestrator is stale.` plus the rebuild command and exits **3** — a hard, fail-closed backstop with no auto-rebuild.
3. **Claude Code PostToolUse hook**: `.skilled/skills/sk-code/sk-code-quality/scripts/check-dist-staleness.sh` (a Python script despite the `.sh` extension) is wired into `.skilled/skills/sk-code/sk-code-quality/scripts/hooks/claude-posttooluse.sh`, which fires on every `Write`/`Edit`. It calls the module's `check-file` command against the edited file and, if the file falls under a watched source tree and that package is stale, prints a `STALE DIST WARNING: <package> -- run: <rebuild command>` banner. It always exits 0 — warn-only, never blocking the edit.
4. **OpenCode plugin**: `.opencode/plugins/system-dist-freshness-guard.js` hooks `tool.execute.before` and warns by appending to its `dist-freshness-guard.log` and injecting a bounded system-context note (never throws, and never writes to stdout or stderr) before a Bash call matching `opencode run` or `validate\.sh` when any of the 7 watched packages is stale, and warns once per session on the `session.created` event (deduped by session ID).

#### Fail-Closed Vs Warn-Only Asymmetry

The four consumer classes deliberately split into two response tiers. `validate.sh`'s backstop is the one hard, fail-closed consumer (exit 3, no fallback to the possibly-stale compiled orchestrator) because a stale validation orchestrator could silently grade a spec folder with outdated rules. The CLI shim is similarly fail-closed because it is the sole entrypoint to a daemon call and there is no safe degraded path. The hook and the plugin are deliberately warn-only (the hook exits 0 and the plugin only logs and injects context, never blocking) because they observe general editing activity across the whole repo, not a single validation gate — blocking every edit under a watched source tree on staleness would be far too disruptive for routine iterative development.

None of the four consumer classes auto-rebuilds on detecting staleness. This was a deliberate design decision, not an oversight: a `validate.sh` call (or a hook firing on an edit) is frequently running concurrently with other active editing sessions writing into the same shared, gitignored `dist/` output. An automatic rebuild triggered by one session's freshness check risks compiling in another concurrent session's unrelated, uncommitted source changes into that shared dist artifact — contaminating one session's build with another's in-flight edits. This exact failure mode occurred once already in this repository's history, which is why every consumer fails closed or warns instead of rebuilding, and always asks the operator to run the rebuild command explicitly.

### Implementation

| File | Layer | Role |
|---|---|---|
| `runtime/cli/lib/dist-freshness.cjs` | Shared | `checkPackageFreshness()`, `checkFileFreshness()`, `checkAllFreshness()`, the `DIST_PACKAGES` registry, and the module's own CLI (`check`, `check-file`, `check-all`, `list`) |
| `.skilled/bin/skill-advisor.cjs` | Script | Same guard for the `skill-advisor-cli` entry |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh` | Script | `resolve_orchestrator()` hard backstop, exit 3 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/check-dist-staleness.sh` | Handler | PostToolUse warn-only checker (Python, `.sh` extension) |
| `.skilled/skills/sk-code/sk-code-quality/scripts/hooks/claude-posttooluse.sh` | Handler | Dispatches the dist-staleness checker on every `Write`/`Edit` |
| `.opencode/plugins/system-dist-freshness-guard.js` | Handler | OpenCode plugin: `tool.execute.before` and `session.created` warnings |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/test-dist-freshness.sh` | Automated test | Asserts `validate.sh` exits 3 on a stale compiled orchestrator and passes through once fresh |
| `tooling-and-scripts/cli-dist-freshness-guard.md` | Manual playbook | CLI-shim guard trip, override, and restore (playbook ID 429) |
| `tooling-and-scripts/validate-sh-dist-freshness-backstop.md` | Manual playbook | `validate.sh` hard backstop trip and restore (playbook ID 455) |

### Related

> **Playbook:** [429](../manual-testing-playbook/tooling-and-scripts/cli-dist-freshness-guard.md), [455](../manual-testing-playbook/tooling-and-scripts/validate-sh-dist-freshness-backstop.md)
- [Source-dist alignment enforcement](#source-dist-alignment-enforcement) — Related but distinct concern: detects orphaned dist artifacts with no source, not source-newer-than-dist staleness

## Markdown link integrity guard

`check-markdown-links.cjs` resolves every relative markdown link across the skills, commands and agents doc trees and fails when a target no longer exists.

`check-markdown-links.cjs` is a repo-wide guard that verifies every relative markdown link and `[id]:` reference definition across the active skills, commands, and agents documentation resolves to a file on disk. It fails a pull request when any link points at a missing target.

It exists because feature removal, migration, and deprecation edits have deleted snippet files or moved targets without updating the hand-maintained catalog and playbook roots that link to them. Nothing else caught that breakage, so it accumulated silently. The guard scans the whole tree rather than changed files only, because a deleted target breaks links in files that did not themselves change. It complements the wikilink checker (`check-links.sh`), which validates `[[...]]` links.

### How It Works

The guard walks a fixed set of documentation roots (`.skilled/skills`, `.skilled/commands`, `.skilled/agents`, plus the `.claude` and `.skilled` agent and command trees). For each markdown file it strips fenced and inline code spans first (code is not link surface), then extracts markdown links and reference definitions. Each target is resolved against two bases — the source file's own directory and the repository root — and counts as valid if either resolves.

Archived, generated, changelog, and test-fixture paths are excluded by path segment, and a small explicit `(file, ref)` allowlist covers intentional template fill-in placeholders plus one illustrative example. Adding a genuinely new broken link still fails; the allowlist is the only set of waivers. A `--self-test` mode asserts the inline-code handling against synthetic inputs without walking the filesystem, including the cases that must never be hidden: a real link on the same line as inline code, and a link behind escaped backticks.

The guard is wired into CI through `.github/workflows/markdown-link-integrity.yml`, which runs it on pull requests that touch the documentation trees. Exit code 0 means clean; exit code 1 lists each broken link.

### Implementation

### SOURCE EVIDENCE

### 1) Whole-tree link resolution

- **Implementation**
  - `.skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` walks the documentation roots, extracts links and reference definitions, and resolves each against the file directory or repository root.
- **HEAD evidence**
  - `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` prints a single `... 0 broken` summary line and exits `0` on the current tree.

### 2) Code spans are not link surface

- **Implementation**
  - The resolver strips fenced code blocks and inline code spans before extraction. The inline strip matches equal-length backtick runs, treats a backslash-escaped backtick as literal, and blanks (rather than deletes) spans so reference definitions are not promoted from stripped lines.
- **HEAD evidence**
  - `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs --self-test` reports all cases passing, including the same-line and escaped-backtick cases that must stay caught.

### 3) CI enforcement

- **Implementation**
  - `.github/workflows/markdown-link-integrity.yml` runs the guard on pull requests touching the doc trees and fails the run on a broken link.

---

### VERIFICATION TRACEABILITY

### Check commands

- Whole-tree scan:
  - `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs`
- Inline-code self-test:
  - `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs --self-test`

### Expected clean output

- The whole-tree scan exits `0` and prints a single `... 0 broken` summary line.
- The self-test exits `0` and prints `self-test: all cases passed`.

### Configuration links (enforcement points)

- Guard script: `.skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs`
- CI workflow: `.github/workflows/markdown-link-integrity.yml`

### Related

### SOURCE FILES
### Representative implementation
| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` | Script/guard | Repo-wide markdown-link resolver with fenced + inline code stripping, exclusion segments, allowlist, and `--self-test` |
| `.github/workflows/markdown-link-integrity.yml` | CI workflow | Runs the guard on pull requests touching the documentation trees |
- [Code standards alignment](#code-standards-alignment)
- [Spec validation rule engine](feature-catalog-tooling-and-scripts-validation.md#spec-validation-rule-engine) — Spec validation rule engine (the wikilink rule lives here)

## sk-git numbered worktree convention

**sk-git numbered worktree convention (wt/{NNNN}-{name})**

Feature worktrees use a `wt/{NNNN}-{name}` branch under a `.worktrees/{NNNN}-{name}` directory, where `{NNNN}` is allocated, never hand-counted.

Spec-folder work and CLI-dispatched code work often run inside a Git worktree so the live tree is never edited directly. The `sk-git` skill owns all git/version-control intent, including the naming convention for those worktrees. This catalog entry records the convention so it is discoverable from the feature inventory and cross-references the `sk-git` skill, which owns the full create/restructure mechanics. The convention is referenced by the orchestrator dispatch contracts (for example, the checkpoint-v2 packet's per-phase cli-opencode dispatch ran inside a fresh worktree).

### How It Works

#### Branch and directory naming

A feature worktree uses a branch named `wt/{NNNN}-{name}` checked out into a directory named `.worktrees/{NNNN}-{name}`:

- `{NNNN}` is a 4-digit zero-padded global counter computed as `max(existing NNNN under .worktrees/) + 1`; the first worktree is `0001`.
- `{name}` is a short kebab-case description (for example `wt/0001-add-oauth`, `wt/0002-login-bug`).
- The `wt/` branch prefix groups every feature-worktree branch under one folder in Git UIs.

#### Relationship to ephemeral launch-wrapper worktrees

This numbered convention is distinct from the launch wrapper's ephemeral per-session worktrees, which use `work/{runtime}/{slug}` plus `.worktrees/{runtime}-{slug}`. Those are auto-managed, auto-reaped, and intentionally not numbered. The numbered `wt/{NNNN}-{name}` namespace is for deliberate feature worktrees.

#### Ownership

`sk-git` owns worktree create, restructure, branch, conventional commits, PR, merge, rebase, and finish-work flows. The full mechanics (counter computation, restructure of legacy worktrees, node_modules symlink gotchas for the MCP server worktrees) live in the skill, not duplicated here, so this catalog entry stays a stable cross-reference rather than a fork that can drift.

### Implementation

| File | Role |
|------|------|
| `.skilled/skills/sk-git/SKILL.md` | Owns the numbered worktree convention (`wt/{NNNN}-{name}` branch, `.worktrees/{NNNN}-{name}` dir, 4-digit global max+1 counter) and all git-workflow mechanics |
| `.skilled/skills/sk-git/references/` | Per-flow worktree create / restructure / finish references |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/SKILL.md` | Reference | Convention is verified by the skill's own routing and checklist sections rather than a code test in this server |

### Related

- [Orphan MCP sweeper and LaunchAgent template](feature-catalog-tooling-and-scripts-runtime-services.md#orphan-mcp-sweeper-and-launchagent-template)

## Source-dist alignment enforcement

Validates that every `.js` file under a compiled `dist/lib/` has a corresponding `.ts` source file, detecting orphaned build artifacts.

Source-dist alignment enforcement validates that every `.js` file in `runtime/dist/lib/` has a corresponding `.ts` source file in `runtime/lib/`, detecting orphaned build artifacts that persist after source files are deleted or refactored.

Source files can be silently lost (deleted, renamed, or merged into other modules) while their compiled `dist/` output persists indefinitely. This creates phantom modules that appear functional at runtime but have no maintainable source. The alignment script catches this drift automatically.

### How It Works

`check-source-dist-alignment.ts` maps each `.js` file under `dist/lib/` to its expected `.ts` source under `lib/`, reports mismatches, and exits non-zero on violations. It supports a typed allowlist for intentional exceptions (with file, reason, owner, date fields).

Added as part of Phase 15 (Internal Module Boundary Remediation) after discovering two orphaned dist artifacts: `dist/lib/utils/retry.js` (source deleted 2026-03-07) and `dist/lib/eval/hydra-baseline.js` (source deleted 2026-03-13, logic moved to `memory-state-baseline.ts`).

The corresponding policy is documented in `ARCHITECTURE.md` under "Source-Dist Alignment Enforcement".

### Implementation

| File | Layer | Role |
|------|-------|------|
| `runtime/cli/evals/check-source-dist-alignment.ts` | Script (evals) | Source-dist alignment enforcement: scans dist/lib/*.js, maps to lib/*.ts, reports orphans |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| _None yet_ | Automated test | Script is self-verifying (exit code 0 = pass, 1 = violations, 2 = missing dist root) |
