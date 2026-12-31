---
title: "Spec Kit: Feature Catalog"
description: "Unified reference combining the complete current feature inventory for the system-spec-kit engine after the memory server was removed."
last_updated: "2026-11-15"
version: 2.1.61.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "spec kit feature catalog"
  - "spec kit features"
  - "spec kit feature inventory"
  - "what does spec kit do"
  - "spec kit capability inventory"
---

# Spec Kit: Feature Catalog

This document is the current feature inventory for the `system-spec-kit` engine. It describes the validation rules, templates and level contracts, spec-folder scaffolding and discovery, the continuity writer, generated metadata, phase decomposition, the doctor routes, and the workflow scripts that ship with the package.

## OVERVIEW

Use this catalog as the canonical inventory for the live `system-spec-kit` feature surface. The numbered sections below group the engine by capability area so readers can move from a top-level summary into category files without losing implementation or validation context. Each section maps onto the `feature-catalog-<category>.md` files of the same name, and a section without such a file stands here in full.

### What This Catalog No Longer Covers

The memory MCP server was removed: its 41 tools, daemon, launcher, plugin, hooks, database, embeddings, vector and BM25 search, causal graph, checkpoints, retention, ingestion, query intelligence, evaluation dashboards and ablations are gone, and so are their catalog entries. Nothing in this document describes those tools as available.

| Retired surface | Where the capability lives now |
|---|---|
| `memory_match_triggers` prompt-to-phrase matching | The generated trigger index, read by `node .skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs "<prompt>"` |
| `memory_search`, `memory_quick_search`, `memory_context` | The ripgrep recipes in [`references/retrieval/retrieval-conventions.md`](retrieval/retrieval-conventions.md) §2, ranked caller-side per §5 |
| `memory_save` continuity writes | The packet-local continuity writer and `runtime/cli/continuity/generate-context.ts` |
| Session resume and context assembly | `/speckit:resume` over the handover document -> `_memory.continuity` -> spec-doc ladder |
| Daemon health checks | `node .skilled/bin/skill-advisor.cjs advisor_status --workspace-root "$PWD" --format json` for the one daemon that remains |

Semantic paraphrase, vector and BM25 fusion, decay, access tracking and session dedup are a declared loss, not a relocated capability. `references/retrieval/retrieval-conventions.md` §1 carries the full boundary table.

## TOOLING AND SCRIPTS

### Anchor integrity and nesting check

Fails a spec document whose anchors nest, close before they open or close more times than they open, or, in a v2.3-or-later document, leave out an anchor its template requires, and ignores anchor markers quoted in inline code.
The rule runs inside the native validation orchestrator with the other anchor checks. Nesting findings are errors, an adr-NNN anchor may hold adr-NNN-* anchors, and a v2.3-or-later document fails for each template-required anchor it lacks.

See [feature-catalog-tooling-and-scripts-validation.md](feature-catalog-tooling-and-scripts-validation.md#anchor-integrity-and-nesting-check)

### Architecture boundary enforcement

Automates two import rules: `shared/` must not import from `runtime/` or `runtime/cli/`, and `runtime/scripts/` must contain only thin wrappers.
The checker runs over the surviving package tree and fails on a crossed boundary.

See [feature-catalog-tooling-and-scripts-code-guards.md](feature-catalog-tooling-and-scripts-code-guards.md#architecture-boundary-enforcement)

### Canonical-first spec-root resolution

Gives unqualified packet names a stable canonical winner, preserves explicit paths, retains a legacy-only read fallback, and blocks unsafe duplicate-root writes.
The resolver, collision classifier and write guard ship in `runtime/cli/core/`; the real-data migration and alias retirement remain deployment-gated.

See [feature-catalog-tooling-and-scripts-folders-and-tracks.md](feature-catalog-tooling-and-scripts-folders-and-tracks.md#canonical-first-spec-root-resolution)

### CLI hook fallbacks and plugin bridges

The Claude prompt hook gates casual prompts first, the CLI it calls owns daemon startup with a bounded cold start and a degraded local answer and the hook fails open without blocking the prompt.
The skill-advisor is the only daemon left behind this contract; the spec-memory and code-index fallbacks were removed with their servers.

See [feature-catalog-tooling-and-scripts-runtime-services.md](feature-catalog-tooling-and-scripts-runtime-services.md#cli-hook-fallbacks-and-plugin-bridges)

### Code standards alignment

Brings comments, MODULE/COMPONENT headers, import ordering and constant naming into line with the sk-code OPENCODE route standards.
The standards apply to the surviving package source; the checklists live in sk-code.

See [feature-catalog-tooling-and-scripts-code-guards.md](feature-catalog-tooling-and-scripts-code-guards.md#code-standards-alignment)

### Completion-verdict freshness validation

Default-off strict validation rule that recomputes packet continuity fingerprints and flags stale completion claims after in-scope edits.
`SPECKIT_COMPLETION_FRESHNESS` gates the rule; `SPECKIT_COMPLETION_FRESHNESS_ENFORCE` escalates a stale warning to a blocking error.

See [feature-catalog-tooling-and-scripts-validation.md](feature-catalog-tooling-and-scripts-validation.md#completion-verdict-freshness-validation)

### Completion verification workflow

Checklist completion verifier that enforces P0/P1 completion, evidence markers and priority tagging, with JSON or human-readable status output.
`runtime/cli/spec/check-completion.sh` reads `checklist.md` from the packet under test.

See [feature-catalog-tooling-and-scripts-validation.md](feature-catalog-tooling-and-scripts-validation.md#completion-verification-workflow)

### Core workflow infrastructure

Shared workflow modules that load configuration, build titles, score quality, stop thin saves and persist packet continuity, plus the helpers no save uses any more.
`runtime/cli/core/workflow.ts` and its siblings own the save path; the indexing and lease behavior that used to reach into the MCP server is now source-owned.

See [feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md](feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md#core-workflow-infrastructure)

### Debug-delegation scaffold generator

`scaffold-debug-delegation.sh` generates a structured `debug-delegation.md` from a failure trail, versions filenames on collision, and never auto-dispatches `@debug`.
Escalation stays under explicit operator control; the script only writes the scaffold.

See [feature-catalog-tooling-and-scripts-runtime-services.md](feature-catalog-tooling-and-scripts-runtime-services.md#debug-delegation-scaffold-generator)

### Derived packet repair

Repairs the packet facts recomputable from repository state and refuses the ones that record work a person did, reporting those by rule instead.
`runtime/cli/spec/repair-derived.cjs` ships with its own README and vitest coverage.

See [feature-catalog-tooling-and-scripts-repair-and-upgrade.md](feature-catalog-tooling-and-scripts-repair-and-upgrade.md#derived-packet-repair)

### Dist-freshness enforcement

Shared source-vs-dist staleness detection for local TypeScript build outputs.
`runtime/cli/lib/dist-freshness.cjs` backs `validate.sh`'s hard exit-3 backstop, a Claude Code hook, an OpenCode plugin, and the surviving `skill-advisor.cjs` shim.

See [feature-catalog-tooling-and-scripts-code-guards.md](feature-catalog-tooling-and-scripts-code-guards.md#dist-freshness-enforcement)

### Draft auto-repair

Runs the derived-metadata repair once during a strict validate of a Draft packet whose every error is recomputable, names each file it rewrote and validates again.
`validate.sh --strict` on a Draft packet applies `repair-derived.cjs --apply` once when every error is a derived-metadata one, prints `Draft auto-repair:` with each rewritten file, then validates again. A set `CI`, a `SPECKIT_RULES` subset or `SPECKIT_DRAFT_AUTO_REPAIR` at `0`, `false` or `off` skips it.

See [feature-catalog-tooling-and-scripts-repair-and-upgrade.md](feature-catalog-tooling-and-scripts-repair-and-upgrade.md#draft-auto-repair)

### Example drift guard

Compares every hand-written example with its template and fails when an anchor or a description drifts.
`runtime/cli/spec/check-example-drift.sh` prints `EXAMPLE_DRIFT_OK` on the tree and one failure line per drifted example.

See [feature-catalog-tooling-and-scripts-templates-and-frontmatter.md](feature-catalog-tooling-and-scripts-templates-and-frontmatter.md#example-drift-guard)

### Graph metadata write guard

Admits graph-metadata writes for a packet reached through a specs folder that links into another workspace, and refuses any destination outside the specs roots of both workspaces.
The guard compares real locations as well as spelled paths and counts the roots of the process's own workspace, so a save run from a linked project is admitted. A refresh authorizes against the folder the caller named and still writes the canonical path.

See [feature-catalog-tooling-and-scripts-repair-and-upgrade.md](feature-catalog-tooling-and-scripts-repair-and-upgrade.md#graph-metadata-write-guard)

### Heal spec docs anchor repair

Repairs duplicate anchor pairs and moves a nested questions anchor back above its heading in spec.md, and reports each change it would make and each change it refuses.
Only spec.md is edited. A dry run writes nothing, and a second apply finds nothing left to change.

See [feature-catalog-tooling-and-scripts-repair-and-upgrade.md](feature-catalog-tooling-and-scripts-repair-and-upgrade.md#heal-spec-docs-anchor-repair)

### Heal spec docs lane modes

Runs five document repairs over each packet in order: anchor-wrap, link-repoint, continuity-placeholders, level-from-spec and header-add. The flags are --folder, --roots and --apply.
Each mode reads the text the mode before it returned. A mode records a refusal only for a defect it cannot derive, and header-add stamps the template-source header only when the anchors match the level's render exactly.

See [feature-catalog-tooling-and-scripts-repair-and-upgrade.md](feature-catalog-tooling-and-scripts-repair-and-upgrade.md#heal-spec-docs-lane-modes)

### JSON mode structured summary hardening

Structured JSON summary support for `generate-context`, including `toolCalls`/`exchanges` fields and file-backed JSON authority.
Decision confidence, truncated titles, `git_changed_file_count` stability and template count preservation are all hardened on the structured path.

See [feature-catalog-tooling-and-scripts-session-input.md](feature-catalog-tooling-and-scripts-session-input.md#json-mode-structured-summary-hardening)

### JSON-primary deprecation posture

Routine saves prefer `--json` or `--stdin` structured input, while positional JSON file input remains supported on the same structured path.
Operator guidance documents JSON-first save workflows without claiming positional input was removed.

See [feature-catalog-tooling-and-scripts-session-input.md](feature-catalog-tooling-and-scripts-session-input.md#json-primary-deprecation-posture)

### Lane residue gate and cleanup

`sweep-lane-residue.mjs` answers with an exit code whether anything of the skill advisor's retired embedding route is left, in the tracked repository or on this machine, and its apply mode removes what this checkout owns.
Repo mode is the blocking `lane-residue` CI job, with exact-path allowlist rows and the trigger index outputs judged entry by entry. Machine and apply modes are the lane cleanup step of `/doctor:update apply`, which deletes only what this checkout owns and asks before deleting the pulled shared model.

See [feature-catalog-tooling-and-scripts-runtime-services.md](feature-catalog-tooling-and-scripts-runtime-services.md#lane-residue-gate-and-cleanup)

### Markdown link integrity guard

`check-markdown-links.cjs` resolves every relative markdown link across the skills, commands and agents doc trees and fails when a target no longer exists.
It catches breakage from deleted or moved files that survives in an unchanged referrer, which is exactly the failure mode a large deletion produces.

See [feature-catalog-tooling-and-scripts-code-guards.md](feature-catalog-tooling-and-scripts-code-guards.md#markdown-link-integrity-guard)

### Measured behavior block

Warns when a spec.md stamped v2.4 or later leaves its measured-behavior block without command output or a reasoned N/A, and never fails a strict run.
`MEASURED_BEHAVIOR` warns when the `measured-behavior` anchor is missing or holds neither a non-empty fenced line nor an `N/A:` line with a reason. It is a warning, so strict JSON still reports `passed: true`.

See [feature-catalog-tooling-and-scripts-validation.md](feature-catalog-tooling-and-scripts-validation.md#measured-behavior-block)

### Decision carried by rule

Warns when an operator decision's Carried by cell is unlinked, names nothing it can check, or names a task, requirement or doc that does not exist, and never fails a strict run.
`DECISION_CARRIED_BY` reads the `operator-decisions` table of `decision-record.md` and resolves each Carried by cell: a task id in `tasks.md`, a requirement id in its home doc, a doc path under the packet, a direct phase child or the repository root or naming exactly one tracked file, `PR #N` for a local merge commit, or a commit hash the repository has. In a phase parent, an id the parent docs lack also resolves in a direct phase child. An unlinked, empty or missing referent warns with one line per row, up to 10. It is a warning, so strict JSON still reports `passed: true`.

See [feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md](feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md#decision-carried-by-rule)

### Decision worklist

Lists every operator decision across a specs tree whose Carried by cell is unlinked, names something missing or names nothing checkable, unlinked first, and writes nothing.
`decision-worklist.mjs` lists the tracked and not-ignored decision records under a folder, `specs` by default, runs the `DECISION_CARRIED_BY` helper check in-process on each record that holds the `operator-decisions` anchor and prints one tab-separated `ROW` line per open decision with its packet. Per-verdict `COUNT` lines, a `CHECKED` line and a `NOTE` naming `match-decision-table.js --scan-orphans --list` follow. It exits 0 with or without rows.

See [feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md](feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md#decision-worklist)

### Heavy-run queue

Runs one test suite, build, benchmark or render at a time on a machine, in order of arrival across every session and repository.
`.skilled/bin/heavy-run run -- <command>` waits for the one slot, runs the command at low CPU priority and returns the command's own exit code. A run stops after 45 minutes unless `--limit` or `--never-stop` says otherwise. `status`, `pause` and `resume` show and hold the queue. It needs macOS or Linux. The optional `heavy-run-guard` hook refuses a suite or build that starts outside the queue and is off by default.

See [feature-catalog-tooling-and-scripts-runtime-services.md](feature-catalog-tooling-and-scripts-runtime-services.md#heavy-run-queue)

### Orphan MCP sweeper and LaunchAgent template

Dry-run-first operator runbook and scripts for stale MCP helper cleanup, temporary dispatch artifact cleanup, temporary-path orphan reaping, Swift test helper sweeping and session cleanup.
The sweeper serves the skill-advisor and code-mode launchers, and its memory-daemon branches came out with the server. It also reaps a temp-path orphan class: a process reparented to pid 1, owned by the current user, not a zombie, older than `ORPHAN_TEMP_PROCESS_AGE_HOURS` (default 6), whose command line points into the user temp dir, `/tmp/claude-<uid>/` or `~/worktrees/*/.scratch-*`. The shape is re-checked right before each signal, and a TCP listener does not preserve such a process. A fourth class is the Swift test helper orphan: Xcode's `swiftpm-testing-helper` with parent pid 1, owned by the current user and at least `ORPHAN_TEST_HELPER_AGE_MIN` minutes old (default 30). The skill-advisor launcher is always preserved because it retires itself on its own idle timeout, and its advisor server survives while that launcher is its parent.

See [feature-catalog-tooling-and-scripts-runtime-services.md](feature-catalog-tooling-and-scripts-runtime-services.md#orphan-mcp-sweeper-and-launchagent-template)

### Orphan sweep stop-hook activation

The Stop hook's session-cleanup script no-ops without `CLAUDE_SESSION_PID`, because guessing from PPID is refused as a cross-session-kill risk.
When enabled, the no-session-pid branch delegates to the orphan-only sweeper, which reaps ownerless reparented daemons, temp-path orphans and Swift test helper orphans. Default off, with dry-run and live modes.

See [feature-catalog-tooling-and-scripts-runtime-services.md](feature-catalog-tooling-and-scripts-runtime-services.md#orphan-sweep-stop-hook-activation)

### Phase-system knowledge node

Knowledge node and supporting command/script surface for decomposing complex work into parent-child phase folders with scoring, lifecycle guidance and recursive validation.
`references/structure/phase-system.md` and `phase-definitions.md` carry both phase-qualification thresholds.

See [feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md](feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md#phase-system-knowledge-node)

### Progressive validation for spec documents

A 4-level pipeline — detect, auto-fix, suggest, report — layered on top of `validate.sh`.
`runtime/cli/spec/progressive-validate.sh` drives it; the authoritative verdict still comes from `validate.sh`.

See [feature-catalog-tooling-and-scripts-validation.md](feature-catalog-tooling-and-scripts-validation.md#progressive-validation-for-spec-documents)

### Repository era report

Classifies a repository as a v3 or v4 spec layout and counts its packets, documents, frontmatter, template markers, generated metadata and level declarations, without changing any file.
The report reads the tree and writes nothing. Packets count only under a track folder, and a v3 checkout whose specs path is a symlink reads as v4.

See [feature-catalog-tooling-and-scripts-repair-and-upgrade.md](feature-catalog-tooling-and-scripts-repair-and-upgrade.md#repository-era-report)

### Research metadata backfill

Creates missing `description.json` and `graph-metadata.json` files under research iteration folders without rewriting complete folders.
`runtime/cli/continuity/backfill-research-metadata.ts` runs from `runtime/cli/core/workflow.ts` and has vitest coverage.

See [feature-catalog-tooling-and-scripts-repair-and-upgrade.md](feature-catalog-tooling-and-scripts-repair-and-upgrade.md#research-metadata-backfill)

### Session capturing pipeline quality

The shipped JSON-primary save path for `generate-context`, its quality gates, sufficiency enforcement and template-contract validation.
Positional JSON file input still resolves onto the same structured path.

See [feature-catalog-tooling-and-scripts-session-capture.md](feature-catalog-tooling-and-scripts-session-capture.md#session-capturing-pipeline-quality)

### Session extraction and enrichment

Extractor-layer session enrichment for files, diagrams and activity signals, plus the barrel exports that expose those helpers.
`runtime/cli/extractors/` feeds the continuity writer, not a memory index.

See [feature-catalog-tooling-and-scripts-session-capture.md](feature-catalog-tooling-and-scripts-session-capture.md#session-extraction-and-enrichment)

### Setup, native module health and prerequisite validation

Spec-folder prerequisite validation, native module diagnostics and rebuild, and Node ABI marker recording.
The prerequisite and native-module halves survive; the memory-server bootstrap and MCP registration steps were removed with the server.

See [feature-catalog-tooling-and-scripts-runtime-services.md](feature-catalog-tooling-and-scripts-runtime-services.md#setup-native-module-health-and-prerequisite-validation)

### Shared frontmatter value list

One JSON list holds the legal contextType and importance_tier values, the save CLI reads its sets from it, and the FRONTMATTER_VALUES rule warns when a packet doc carries a value outside it.
sk-create-frontmatter's `assets/frontmatter-values.json` feeds `shared/context-types.ts`, which the save CLI and the frontmatter migration import; the warn-severity `FRONTMATTER_VALUES` rule never fails a run, `--strict` included.

See [feature-catalog-tooling-and-scripts-templates-and-frontmatter.md](feature-catalog-tooling-and-scripts-templates-and-frontmatter.md#shared-frontmatter-value-list)

### sk-git numbered worktree convention

Feature worktrees use a `wt/{NNNN}-{name}` branch under a `.worktrees/{NNNN}-{name}` directory, where `{NNNN}` is allocated, never hand-counted.
sk-git owns the full mechanics; this entry is a cross-reference.

See [feature-catalog-tooling-and-scripts-code-guards.md](feature-catalog-tooling-and-scripts-code-guards.md#sk-git-numbered-worktree-convention)

### Daemon-backed skill-advisor CLI surface

Dual-stack CLI front door over the `system-skilled-advisor` daemon, with manifest-backed commands, warm-only fallback and trusted mutation gating.
This is the only daemon-backed CLI surface left in the repository, and it powers Gate 2 routing.

See [feature-catalog-tooling-and-scripts-runtime-services.md](feature-catalog-tooling-and-scripts-runtime-services.md#daemon-backed-skill-advisor-cli-surface)

### Source-dist alignment enforcement

Validates that every `.js` file under a compiled `dist/lib/` has a corresponding `.ts` source file, detecting orphaned build artifacts.
The check matters more after a large source deletion, because orphaned dist output is exactly what a prune leaves behind.

See [feature-catalog-tooling-and-scripts-code-guards.md](feature-catalog-tooling-and-scripts-code-guards.md#source-dist-alignment-enforcement)

### Source tag resolution

The SOURCE_TAGS rule resolves each path:line citation inside a [SOURCE: ...] tag in a packet's research and review artifacts and warns when the file is gone, has moved, is shorter than the cited line or matches only by file name.
`check-source-tags-helper.mjs` resolves through sk-doc's `resolveCitation`, skips packets created on or before `SPECKIT_SOURCE_TAG_CUTOFF`, and a pass means only that the path and line exist.

See [feature-catalog-tooling-and-scripts-session-input.md](feature-catalog-tooling-and-scripts-session-input.md#source-tag-resolution)

### Spec authoring card

One short card that the five authoring intents load instead of the long template guide, held in sync with the router and the checklist.
`references/workflows/spec-authoring-card.md` is the default load for the `PLAN`, `IMPLEMENT`, `INTAKE`, `TEMPLATE_AUTHORING` and `WRITE` intents, and `runtime/cli/spec/check-card-sync.sh` holds its four surfaces together.

See [feature-catalog-tooling-and-scripts-templates-and-frontmatter.md](feature-catalog-tooling-and-scripts-templates-and-frontmatter.md#spec-authoring-card)

### Spec-folder detection and description metadata

Spec-folder detection, alignment validation, directory setup and description-metadata generation for the save workflow.
`runtime/cli/spec-folder/` owns detection and `generate-description.ts` owns the generated `description.json`.

See [feature-catalog-tooling-and-scripts-folders-and-tracks.md](feature-catalog-tooling-and-scripts-folders-and-tracks.md#spec-folder-detection-and-description-metadata)

### Spec folder literal naming: AI-derived slugs

Workflow YAMLs and the SKILL.md naming rule require agents to propose phase and remediation slugs carrying a specific subject token.
AI-derived spec folders never default to a generic placeholder.

See [feature-catalog-tooling-and-scripts-folders-and-tracks.md](feature-catalog-tooling-and-scripts-folders-and-tracks.md#spec-folder-literal-naming-ai-derived-slugs)

### Spec folder literal naming: create.sh fallback

`create.sh` emits `PROVIDE-DESCRIPTIVE-SLUG` placeholders and one stderr warning per child when `--phase-names` is omitted.
Generic `phase-N` names never reach the spec tree.

See [feature-catalog-tooling-and-scripts-folders-and-tracks.md](feature-catalog-tooling-and-scripts-folders-and-tracks.md#spec-folder-literal-naming-createsh-fallback)

### Spec lifecycle automation

Coordinated shell lifecycle for recommending spec depth, creating spec folders and phases, upgrading level, measuring completion and archiving finished work.
`create.sh`, `recommend-level.sh`, `upgrade-level.sh`, `calculate-completeness.sh`, `check-completion.sh` and `archive.sh` are the entry points. `create.sh` counts archived numbers when it numbers a packet and, with `--track`, prints at most one advisory sub-track line from `suggest-subtracks.mjs`. `archive.sh` archives into the `z_archive/` beside the packet, a declared sub-track's own included, refreshes the description cache after a move and restores a packet whose number is taken onto the next free number through `relocate.mjs`. A restore whose relocation exits 3 is reported as restored with a warning, and a restore into a track that holds sub-tracks is refused.

See [feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md](feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md#spec-lifecycle-automation)

### Spec packet relocation

Moves, renumbers and re-parents spec packets and rewrites every store that records the packet path, as a dry run unless --apply is passed.
`relocate.mjs` takes one mode: `--map`, `--from` with `--to`, `--renumber` or `--declare-subtrack`. It prints the plan and exits 1 when a dry run finds work, and `--apply` writes. Every refusal happens before the first write. An applied run moves the folders, rewrites references under `specs/`, re-derives the packets' recorded paths, refreshes the track roots, the relocation ledger, the redirect table and the trigger index, then closes with the track-root sweep and strict validation of each moved packet. It exits 3 when every step landed and only a moved packet's own validation printed `RESULT: FAILED`, and a rerun finishes a run that stopped on a failed step. Code and CI files are never rewritten: a moved path named there refuses the run.

See [feature-catalog-tooling-and-scripts-folders-and-tracks.md](feature-catalog-tooling-and-scripts-folders-and-tracks.md#spec-packet-relocation)

### Spec validation rule engine

Validation orchestrator that detects spec level, loads configured or alphabetical rule scripts, applies severity policy, supports recursive phase validation, and emits human-readable or JSON results.
`validate.sh` is the authoritative completion gate; a stale compiled orchestrator makes it exit 3 with no rule output rather than pass silently. `--recursive --include-archive` also validates the packets in the `z_archive/` of the folder given and, for a track root, of each declared sub-track.

See [feature-catalog-tooling-and-scripts-validation.md](feature-catalog-tooling-and-scripts-validation.md#spec-validation-rule-engine)

### Strict validation add-ons: continuity freshness and evidence markers

Extends `validate.sh --strict` with strict-only checks for continuity freshness, evidence state and generated metadata, next to a standalone evidence-marker audit.
`--strict` selects which rules run; a warning is advice and does not fail the run.

See [feature-catalog-tooling-and-scripts-validation.md](feature-catalog-tooling-and-scripts-validation.md#strict-validation-add-ons-continuity-freshness-and-evidence-markers)

### Sub-track proposal

Proposes a sub-track grouping for a whole flat track, or names the declared sub-track a new packet fits, and writes nothing.
`suggest-subtracks.mjs --track <name>` prints a JSON map of every live packet in a flat track to a proposed sub-track, in the shape `relocate.mjs --map` takes, or says why there is no map. With `--describe` it prints the best-fitting declared sub-track or says that none fits. It reads packet metadata only and exits 0 for a proposal and for an explained non-answer.

See [feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md](feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md#sub-track-proposal)

### Template compliance contract enforcement

Three-layer defense ensuring agent-generated spec documents pass structural validation on first write: injected anchor-to-H2 contracts, post-write validation, and content minimum rules.
The contract lives in `references/validation/template-compliance-contract.md` and binds every agent that writes authored spec docs.

See [feature-catalog-tooling-and-scripts-templates-and-frontmatter.md](feature-catalog-tooling-and-scripts-templates-and-frontmatter.md#template-compliance-contract-enforcement)

### Template composition system

Level contract and inline rendering pipeline that generates packet documents from the current template source.
The level-contract resolver and the inline gate renderer decide which documents a level requires.

See [feature-catalog-tooling-and-scripts-templates-and-frontmatter.md](feature-catalog-tooling-and-scripts-templates-and-frontmatter.md#template-composition-system)

### Template phrase lint commit gate

Blocks a commit that stages a trigger phrase copied from a template default or a frontmatter editor fallback, and names the bypass in the refusal.
The pre-commit hook runs the lint only in a toolchain repository and judges only the phrases a commit adds. SPECKIT_SKIP_PHRASE_LINT=1, or a speckit.hooks.templatePhraseLint off setting in git config, skips it.

See [feature-catalog-tooling-and-scripts-templates-and-frontmatter.md](feature-catalog-tooling-and-scripts-templates-and-frontmatter.md#template-phrase-lint-commit-gate)

### Template section fill guidance

Places one imperative fill instruction below every template section heading, with a good and a weak example, and holds the rendered result with a golden test.
Every content section of the four core templates and the seven add-on templates carries one `<!-- FILL: ... -->` line, and the fill guidance test fails when a section lacks that line.

See [feature-catalog-tooling-and-scripts-templates-and-frontmatter.md](feature-catalog-tooling-and-scripts-templates-and-frontmatter.md#template-section-fill-guidance)

### Track-root children lists

Keeps each track root's `children_ids` equal to the packets the track holds, and blocks a push whose list disagrees.
`create.sh --track` lists each new packet, `refresh-track-roots.mjs --apply` rewrites a list from disk, and the pre-push hook sweeps each pushed commit. The writer also seeds `z_archive/.gitkeep` in a declared sub-track that has no archive, and the working-tree sweep prints one advisory line for a declared sub-track without `z_archive/`.

See [feature-catalog-tooling-and-scripts-folders-and-tracks.md](feature-catalog-tooling-and-scripts-folders-and-tracks.md#track-root-children-lists)

### Tree thinning for spec folder consolidation

Reduces token counts before spec-folder consolidation by classifying files and merging small ones into parent-level summaries.
`runtime/cli/core/tree-thinning.ts` runs from the workflow module and has vitest coverage.

See [feature-catalog-tooling-and-scripts-session-input.md](feature-catalog-tooling-and-scripts-session-input.md#tree-thinning-for-spec-folder-consolidation)

### Upgrade-legacy reversibility manifest and refusals

Records a reversibility manifest before a dirty tree is repaired, and refuses an apply that has no git repository, an unfinished manifest or a manifest that no longer matches the repository.
The manifest sits in the git directory and holds the before images of uncommitted packet files. An apply without git, with an unfinished manifest, with a manifest whose HEAD or packet hashes no longer match the repository, or with packets still under the legacy .opencode spec root is refused.

See [feature-catalog-tooling-and-scripts-repair-and-upgrade.md](feature-catalog-tooling-and-scripts-repair-and-upgrade.md#upgrade-legacy-reversibility-manifest-and-refusals)

### Upgrade-legacy Downgrades and grouped detail

Prints the findings a repaired packet keeps as warnings, the failing rules grouped by packet and the lane-mode refusals each run records in the packet baseline.
The dry run predicts the Downgrades in a preview copy that is removed afterward, and the apply run prints the findings it recorded.

See [feature-catalog-tooling-and-scripts-repair-and-upgrade.md](feature-catalog-tooling-and-scripts-repair-and-upgrade.md#upgrade-legacy-downgrades-and-grouped-detail)

### Versioned placeholder gate

Gates unfilled value tokens by the template stamp, warning while a v2.3-or-later packet is Draft and failing it at any other status.
`PLACEHOLDER_FILLED` warns in a v2.3-or-later packet while its status is Draft and errors at any other status, and a packet with an older stamp keeps its old verdict.

See [feature-catalog-tooling-and-scripts-templates-and-frontmatter.md](feature-catalog-tooling-and-scripts-templates-and-frontmatter.md#versioned-placeholder-gate)

## SPEC-DOC QUALITY AND METADATA

### Spec-doc structure validator

Fail-closes malformed frontmatter continuity blocks, merge legality, sufficiency, contamination and post-save fingerprint checks before a spec doc is accepted.
The validator runs from `validate.sh --strict`; its former memory-save caller is gone.

See [feature-catalog-memory-quality-and-indexing.md](feature-catalog-memory-quality-and-indexing.md#spec-doc-structure-validator)

### Spec folder description discovery

Generates per-folder `description.json` metadata for every packet.
`runtime/cli/spec-folder/generate-description.ts` is the surviving producer; the vector-search short-circuit it used to feed went with the memory engine.

See [feature-catalog-memory-quality-and-indexing.md](feature-catalog-memory-quality-and-indexing.md#spec-folder-description-discovery)

### Post-save quality review

After canonical packet continuity is written, compares saved frontmatter against the original JSON payload and emits severity-graded findings.
`runtime/cli/core/post-save-review.ts` runs at the end of the continuity write; HIGH findings must be patched by hand.

See [feature-catalog-memory-quality-and-indexing.md](feature-catalog-memory-quality-and-indexing.md#post-save-quality-review)

## GOVERNANCE

### Feature flag governance

Operational targets for keeping the active flag surface small with explicit sunset windows and periodic audits, plus the `SPECKIT_COMPILED_ROUTING` tri-state gate.
Cross-cutting rather than spec-kit-local: five other hub catalogs and the advisor's `advisor_recommend` entry link here for the compiled-routing contract. The memory engine's own flag family — retention, embedding cache and retry, launcher idle timeout, index scans and roadmap phases — was retired with that engine rather than deprecated in place.

See [feature-catalog-governance.md](feature-catalog-governance.md#feature-flag-governance)

## DOCTOR COMMANDS

### Doctor commands overview

The eighteen doctor routers split checks by subsystem, from `/doctor:speckit` and `/doctor:skill-advisor` to `/doctor:setup`, `/doctor:install` and `/doctor:overlay`, and dispatch to their subsystem routes.
The spec-kit retrieval, skill-advisor, deep-loop, runtime-mirrors, update, MCP-infrastructure, skill-format and root instruction-file routes survive. The memory and causal-graph routes were removed with the engine, and the standalone rebuild orchestrator was removed in favor of `/doctor:skill-advisor rebuild`. `/doctor:agents-md` reads the root instruction file against the shipped manifest, embeds the shipped sections plus one repository block after a plan digest, and restores the paths one recorded run wrote.

See [feature-catalog-doctor-commands.md](feature-catalog-doctor-commands.md#doctor-commands-overview)

## MAINTENANCE

### Doctor router and manifest-driven dispatch

Eight doctor routers dispatch 17 route-specific YAML workflows through the canonical `_routes.yaml` manifest. Each route names its owning command.
The manifest is the single source for which subsystems a route may reach; retired subsystems are removed from it rather than left declared.

See [feature-catalog-maintenance.md](feature-catalog-maintenance.md#doctor-router-and-manifest-driven-dispatch)

## LIFECYCLE

### Speckit autopilot lifecycle

The branch-preserved `:autopilot` / `:unattended` command envelope for `/speckit:plan`, `/speckit:implement` and `/speckit:complete`.
The envelope preserves the working branch and keeps the mandatory gates intact.

See [feature-catalog-lifecycle.md](feature-catalog-lifecycle.md#speckit-autopilot-lifecycle)

## RETRIEVAL

### Session recovery via /speckit:resume

Reconstructs interrupted session state through the spec-folder resume workflow and routes the operator to one next step.
The continuity ladder is `handover.md` -> `_memory.continuity` -> packet-first spec docs and bounded anchors. There is no session inference and no memory-tool helper surface behind it.

See [feature-catalog-retrieval.md](feature-catalog-retrieval.md#session-recovery-via-speckitresume)

### Trigger lookup total candidates

Reports the ranked trigger-index candidate total before applying `--limit` and indicates when results are truncated.
`--json` reports `totalCandidates` after the optional `--scoring-only` filter and before `--limit`. `truncated` is true only when a non-zero limit omits candidates. The human summary includes the total only when truncated, and exit codes remain unchanged. Section 9 of `retrieval-conventions.md` records that the trigger index skips `specs/**/research/**` run output except `research/research.md`, while ripgrep still searches it.

See [feature-catalog-retrieval.md](feature-catalog-retrieval.md#trigger-lookup-total-candidates)

### Stale index fallback

Searches newly written spec packet docs when the trigger index returns no scored candidate.
When the index returns no scored candidate, the lookup scans eligible, unindexed packet docs and scores their declared trigger phrases. A fallback hit adds matches to the answer and reports how many docs it read. The scan runs only in a Git work tree; `--no-stale-fallback` and an explicit `--index` keep the lookup index-only. Changed phrases in docs already listed by the index remain outside the fallback; `generate-trigger-index.mjs --check` reports that drift.

See [feature-catalog-retrieval.md](feature-catalog-retrieval.md#stale-index-fallback)

### Ripgrep one row per file

Keeps the highest-ranked ripgrep match per file and reports matches hidden by the file limit.
The structured recipe ranks matches first, then returns one highest-ranked row per file. The default limit is 20 files; --limit 0 is uncapped. JSON schema version 3 reports total matches and files, hidden files and matches, each shown row's moreInFile count, the effective limit and whether files were omitted. Human output reports the same totals and identifies additional matches in a shown file. The path-only and count recipes apply the same limit and report the files they hid.

See [feature-catalog-retrieval.md](feature-catalog-retrieval.md#ripgrep-one-row-per-file)

### Ripgrep archive search

Searches archived packets on request, labels each archived hit and lists the archived packet metadata files that carry the phrase.
Every recipe leaves `z_archive/` out by default. `rg-wrapper.mjs --include-archive` searches archived packets too. Human output marks each archived path `[archived]`, and JSON rows in `results` and `counts` carry `archived: true` or `archived: false`. The path recipe's JSON keeps `paths` as plain strings and adds `archivedPaths`. A second lane lists the `description.json` and `graph-metadata.json` files of archived packets that match, under a `json    :` section in human output and as `jsonLane` in JSON, and it is not bounded by the file limit.

See [feature-catalog-retrieval.md](feature-catalog-retrieval.md#ripgrep-archive-search)

## CONTEXT PRESERVATION

### Session handover loop

Hands a session near its context limit to a fresh one through a structured handoff note and the skilled-loop wrapper.
The loop ships on for Claude Code, Codex, OpenCode and Vibe: a runtime's own `SYSTEM_SESSION_HANDOVER_<RUNTIME>_ENABLED` decides for it when it holds a value, `SYSTEM_SESSION_HANDOVER_ENABLED` decides when it holds one, and with both empty those four are on and Pi is off. Claude Code, Pi, OpenCode, Codex and Vibe prepare handoffs through automatic adapters. `SESSION_HANDOVER_FIRST_TOKENS` and `SESSION_HANDOVER_SECOND_TOKENS` move the two requests, for every runtime or for one. A nearly full sub-agent hands over through its parent. That is on by default for OpenCode only, and `SYSTEM_SUBAGENT_HANDOVER_ENABLED=1` turns it on for Claude Code, Codex and Vibe too. Vibe can also use `/speckit:handoff`. `prepare --runtime <name>` selects the manual claim runtime outside the loop and rejects a conflicting runtime inside it. The wrapper relaunches only an armed, fresh record below `SESSION_HANDOVER_MAX_HOPS`. If a record is still pending at exit, it prints the selected runtime's manual claim command. A session can call a prepared hand-over off with `session-handover.cjs cancel`, and an operator prompt does the same on Claude, Codex, Pi, OpenCode and Vibe when the session carried on after the hand-over was deferred or armed. A withdrawn hand-over earns one more context nudge, a `withdrawn` history line, one warning from the wrapper and no manual claim command. The wrapper writes the `handed-over` line only for an open note and prints its warning, without a claim command, for a claimed, done or missing one. Inside the wrapper the automatic nudge asks for a hop, and a sourced shell shim starts each interactive runtime launch under it, including in a repository that links `.skilled`. The shim runs only a wrapper inside the sourced checkout, a linked worktree registered to it or a checkout listed in `SKILLED_LOOP_TRUSTED_CHECKOUTS`. Outside it the nudge asks only for a note the session keeps with `keep` and claims it after a compaction on Claude Code, Codex, Pi and OpenCode. Every hand-over, withdrawal, kept note, claim, finish and killer timeout adds a line to a gitignored hop history that `session-handover.cjs history` and `/doctor:setup` read along with any notes still open, and `SESSION_HANDOVER_NOTIFY_HOPS` adds an opt-in macOS notice per hand-over.

See [feature-catalog-context-preservation-session-handover.md](feature-catalog-context-preservation-session-handover.md#session-handover-loop)

### Handoff history lookup

Offers one bounded, read-only history lookup when a handoff note is claimed, so the receiving session can read the sending session's earlier turns.
`claim` mints a locator for the sending session, then prints a `## History Lookup` section after the note body that names the handle plus one runnable, read-only command. Only a Claude Code, Codex, Vibe, Pi or OpenCode sender gets one, and the section is withheld when the sender left no transcript, when the note names another runtime, when the sender ran in another checkout, when the transcript records a folder outside the receiver's checkout or when the runtime is not built. The locator is fresh for 24 hours from the claim. A compaction no longer offers the lookup on any runtime, and compaction summaries and the `/speckit:resume` pointer are unchanged.

See [feature-catalog-context-preservation-compaction-and-purpose.md](feature-catalog-context-preservation-compaction-and-purpose.md#handoff-history-lookup)

### Packet purpose carry

Carries one sentence of why a packet exists across every hop: the resume brief, the relaunch note, the context recovered after a compaction and the continuity save.
One reader takes the packet's `### Purpose`, a labelled `Purpose:` paragraph or the opening paragraph of a `## PURPOSE` or `## ROOT PURPOSE` section. Without one it takes the nearest phase parent's purpose, then the packet's `goal.md` Objective. The compaction hooks print it with the problem sentence beside it, the resume brief and the relaunch note follow the same rule in words, and each save stores it as `packet_purpose`.

See [feature-catalog-context-preservation-compaction-and-purpose.md](feature-catalog-context-preservation-compaction-and-purpose.md#packet-purpose-carry)

## CONFIGURATION CONTRACTS

### Runtime config contract

`config/config.jsonc` is the editable JSONC surface for the script-side runtime configuration loader.
Active top-level workflow keys merge into `WorkflowConfig`; the remaining sections stay in the file as documentation only.

See [feature-catalog-feature-flag-reference.md](feature-catalog-feature-flag-reference.md#runtime-config-contract)

### Filter config contract

`config/filters.jsonc` is the file-backed contract for the content-filter pipeline used by `runtime/cli/lib/content-filter.ts`.
It controls whether the pipeline runs, the ordered stage list, and the thresholds for noise rejection, deduplication and quality scoring.

See [feature-catalog-feature-flag-reference.md](feature-catalog-feature-flag-reference.md#filter-config-contract)

## UX HOOKS

### Ask-surface guard

Sends a turn that ends in a typed option menu, with no question-tool call, back once to ask through the runtime's question tool, and logs an advisory where a runtime cannot send a turn back.
Claude Code, OpenCode and Pi send the turn back once; Codex writes an advisory to stderr. Every fire is logged to `.skilled/skills/.state/ask-surface/fires.jsonl`, and `SYSTEM_ASK_SURFACE_DISABLED=1` turns the guard off.

See [feature-catalog-ux-hooks.md](feature-catalog-ux-hooks.md#ask-surface-guard)

### Cross-runtime directive-lifecycle dedup

Lifecycle-scoped advisor policy delivery with transcript high-water tracking, trusted host-boundary invalidation and hardened durable state.
The contract is owned by `system-skilled-advisor`, which survives the memory decommission and still powers Gate 2.

See [feature-catalog-ux-hooks.md](feature-catalog-ux-hooks.md#cross-runtime-directive-lifecycle-dedup)

### Goal OpenCode plugin

Local `/goal` OpenCode plugin that binds a session to a packet `goal.md`, injects the objective slice built from the file as active-goal context, and exposes `opencode_goal` tools including `bind`, `resent` and `packet`.
The packet `goal.md` is the directive; the plugin keeps a per-session record with the pointer, liveness and telemetry, and reads the packet through the goal hook's shared slice module so the frontmatter never leaves the file. It never depended on the memory database.

See [feature-catalog-ux-hooks.md](feature-catalog-ux-hooks.md#goal-opencode-plugin)

### Operator decision capture

Queues each operator answer to an AI question and lets a full-auto `/speckit:save` write it into the bound packet's `decision-record.md` as a short decision with the exact question, options and answer kept beside it.
Answers are queued live on Claude, Pi and OpenCode. At save time a runtime sweep recovers missed answers from the Claude transcript, the OpenCode store, the Codex rollout or the Pi session file. The writer keeps one `Q` id per exchange across saves, matching a hand-written row by its question and answer text, and stamps a missing level marker before it creates a record.

See [feature-catalog-ux-hooks.md](feature-catalog-ux-hooks.md#operator-decision-capture)

### Spec mutation gate

Asks which spec folder a session's file changes belong to before the first change, remembers the answer, advises by default and denies only under an opt-in, with a command-only mode that leaves the question to each spec-kit command.
One runtime-neutral core serves Claude Code, Codex, OpenCode, Pi and Mistral Vibe through thin adapters. `SYSTEM_SPEC_GATE_ENFORCE=1` turns the advisory into a deny, `SYSTEM_SPEC_GATE_DISABLED=1` makes the gate a no-op, and `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` silences the question on ordinary turns and allows every write.

See [feature-catalog-ux-hooks.md](feature-catalog-ux-hooks.md#spec-mutation-gate)
