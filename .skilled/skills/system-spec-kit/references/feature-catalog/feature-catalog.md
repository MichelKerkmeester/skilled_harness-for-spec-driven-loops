---
title: "Spec Kit: Feature Catalog"
description: "Unified reference combining the complete current feature inventory for the system-spec-kit engine after the memory server was removed."
last_updated: "2026-11-15"
version: 2.1.65.0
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

## Overview

Spec Kit scaffolds spec packets, validates their documents, saves session continuity and provides the retrieval, doctor and hook services of this repository. Agents and operators use it when they plan, implement, save, resume or archive spec work.

| Category | Features | Details |
|---|---|---|
| [Tooling and scripts](#tooling-and-scripts) | 56 | [features--validation.md](features--validation.md), [features--code-guards.md](features--code-guards.md), [features--folders-and-tracks.md](features--folders-and-tracks.md), [features--runtime-services.md](features--runtime-services.md), [features--lifecycle-and-decisions.md](features--lifecycle-and-decisions.md), [features--repair-and-upgrade.md](features--repair-and-upgrade.md), [features--templates-and-frontmatter.md](features--templates-and-frontmatter.md), [features--session-input.md](features--session-input.md), [features--session-capture.md](features--session-capture.md) |
| [Spec-doc quality and metadata](#spec-doc-quality-and-metadata) | 3 | [features--memory-lifecycle-and-maintenance.md](features--memory-lifecycle-and-maintenance.md) |
| [Governance](#governance) | 1 | [features--doctor-flags-and-governance.md](features--doctor-flags-and-governance.md) |
| [Doctor commands](#doctor-commands) | 1 | [features--doctor-flags-and-governance.md](features--doctor-flags-and-governance.md) |
| [Maintenance](#maintenance) | 1 | [features--memory-lifecycle-and-maintenance.md](features--memory-lifecycle-and-maintenance.md) |
| [Lifecycle](#lifecycle) | 1 | [features--memory-lifecycle-and-maintenance.md](features--memory-lifecycle-and-maintenance.md) |
| [Retrieval](#retrieval) | 5 | [features--context-and-retrieval.md](features--context-and-retrieval.md) |
| [Context preservation](#context-preservation) | 3 | [features--session-handover.md](features--session-handover.md), [features--context-and-retrieval.md](features--context-and-retrieval.md) |
| [Configuration contracts](#configuration-contracts) | 2 | [features--doctor-flags-and-governance.md](features--doctor-flags-and-governance.md) |
| [UX hooks](#ux-hooks) | 5 | [features--ux-hooks.md](features--ux-hooks.md) |

---

## Tooling and scripts

| Feature | What it does |
|---|---|
| [Anchor integrity and nesting check](features--validation.md#anchor-integrity-and-nesting-check) | Fails a spec document whose anchors nest, close early or outnumber their openers, or that misses a template-required anchor when stamped v2.3 or later. |
| [Architecture boundary enforcement](features--code-guards.md#architecture-boundary-enforcement) | Fails npm run check when shared/ imports runtime/ code or when runtime/scripts/ holds a file that is not a thin wrapper. |
| [Canonical-first spec-root resolution](features--folders-and-tracks.md#canonical-first-spec-root-resolution) | Resolves a bare packet name to one canonical folder, keeps explicit paths, reads legacy-only packets and blocks divergent duplicate-root writes. |
| [CLI hook fallbacks and plugin bridges](features--runtime-services.md#cli-hook-fallbacks-and-plugin-bridges) | Prompt-time hooks call a fallback CLI that starts the advisor daemon, and the hook fails open without blocking the prompt when the daemon is down. |
| [Code standards alignment](features--code-guards.md#code-standards-alignment) | Shows which sk-code OPENCODE style rules the package source follows for comments, headers, import order and constant naming. |
| [Completion-verdict freshness validation](features--validation.md#completion-verdict-freshness-validation) | Recomputes the packet continuity fingerprint after edits and warns when an earlier completion claim has gone stale. |
| [Completion verification workflow](features--validation.md#completion-verification-workflow) | Checks the tasks.md checklist by priority, requires evidence on finished P0 and P1 items and blocks an unfinished packet. |
| [Core workflow infrastructure](features--lifecycle-and-decisions.md#core-workflow-infrastructure) | Shared modules beneath every save: config loading, title building, quality scoring, evidence gates and continuity persistence, plus helpers no save uses. |
| [Debug-delegation scaffold generator](features--runtime-services.md#debug-delegation-scaffold-generator) | Writes a structured debug handoff document from a failure trail, versions the file name on collision and never dispatches the debug agent itself. |
| [Derived packet repair](features--repair-and-upgrade.md#derived-packet-repair) | Repairs packet facts the repository can recompute and refuses the ones that record work a person did. |
| [Dist-freshness enforcement](features--code-guards.md#dist-freshness-enforcement) | Tells you when a compiled dist output is stale against its TypeScript source, so a caller can refuse or warn instead of running an old build. |
| [Draft auto-repair](features--repair-and-upgrade.md#draft-auto-repair) | Runs the derived-metadata repair once during a strict validate of a Draft packet whose errors are all recomputable. |
| [Example drift guard](features--templates-and-frontmatter.md#example-drift-guard) | Checks every hand-written example packet against its template and fails when an anchor or the description drifts. |
| [Graph metadata write guard](features--repair-and-upgrade.md#graph-metadata-write-guard) | Decides where graph-metadata.json may be written and refuses destinations outside the specs roots of the destination's workspace and the process's workspace. |
| [Heal spec docs anchor repair](features--repair-and-upgrade.md#heal-spec-docs-anchor-repair) | Repairs duplicate anchor pairs and moves a nested questions anchor back above its heading in spec.md. |
| [Heal spec docs lane modes](features--repair-and-upgrade.md#heal-spec-docs-lane-modes) | Runs five document repairs over each packet in order and refuses the defects it cannot derive. |
| [JSON mode structured summary hardening](features--session-input.md#json-mode-structured-summary-hardening) | Accept structured JSON session data in generate-context, keep file-backed JSON authoritative and harden the counts, confidence and titles it carries. |
| [JSON-primary deprecation posture](features--session-input.md#json-primary-deprecation-posture) | Routine saves prefer --json or --stdin structured input while positional JSON file input keeps working on the same structured path. |
| [Lane residue gate and cleanup](features--runtime-services.md#lane-residue-gate-and-cleanup) | Reports whether the retired embedding route left residue in the repo or on this machine, and its apply mode removes what this checkout owns. |
| [Markdown link integrity guard](features--code-guards.md#markdown-link-integrity-guard) | Fails a pull request when a relative markdown link in the skills, commands or agents doc trees points at a file that no longer exists. |
| [Measured behavior block](features--validation.md#measured-behavior-block) | Warns when a spec.md stamped v2.4 or later leaves its measured-behavior block empty or missing, and never fails a run. |
| [Decision carried by rule](features--lifecycle-and-decisions.md#decision-carried-by-rule) | Warns when a decision's Carried by cell is unlinked, names nothing checkable or names a task, requirement or doc that does not exist. |
| [Decision worklist](features--lifecycle-and-decisions.md#decision-worklist) | Lists every open operator decision across a specs tree, unlinked first, with its packet, and writes nothing. |
| [Heavy-run queue](features--runtime-services.md#heavy-run-queue) | Queues heavy commands so one test suite, build, benchmark or render runs at a time on a machine, in arrival order across sessions. |
| [Orphan MCP sweeper and LaunchAgent template](features--runtime-services.md#orphan-mcp-sweeper-and-launchagent-template) | Dry-run-first scripts that reap stale MCP helpers, temp artifacts, temp-path orphans and Swift test helpers, plus a LaunchAgent template. |
| [Orphan sweep stop-hook activation](features--runtime-services.md#orphan-sweep-stop-hook-activation) | Opt-in Stop-hook sweep that reaps ownerless reparented processes when the session pid is unknown, off by default with dry-run and live modes. |
| [Phase-system knowledge node](features--lifecycle-and-decisions.md#phase-system-knowledge-node) | Reference node for splitting complex work into parent-child phase folders, with scoring thresholds and the commands that run it. |
| [Progressive validation for spec documents](features--validation.md#progressive-validation-for-spec-documents) | Checks spec documents in four steps, auto-fixes the easy problems and suggests fixes for the rest. |
| [Repository era report](features--repair-and-upgrade.md#repository-era-report) | Classifies a repository as a v3 or v4 spec layout and counts its packets and metadata without changing any file. |
| [Research metadata backfill](features--repair-and-upgrade.md#research-metadata-backfill) | Creates missing description.json and graph-metadata.json files under research iteration folders without rewriting complete folders. |
| [Session capturing pipeline quality](features--session-capture.md#session-capturing-pipeline-quality) | Saves session context into a spec packet through `generate-context.js` with quality gates and sufficiency enforcement. |
| [Session extraction and enrichment](features--session-capture.md#session-extraction-and-enrichment) | Turns raw session telemetry into file, diagram and activity-signal structures for the save pipeline, exposed through one extractor barrel. |
| [Setup, native module health and prerequisite validation](features--runtime-services.md#setup-native-module-health-and-prerequisite-validation) | Validates spec-folder prerequisites, probes native module health, rebuilds ABI-sensitive packages and records the Node ABI marker. |
| [Shared frontmatter value list](features--templates-and-frontmatter.md#shared-frontmatter-value-list) | One JSON file holds the legal contextType and importance_tier values, and a rule warns when a packet doc carries a value outside the list. |
| [sk-git numbered worktree convention](features--code-guards.md#sk-git-numbered-worktree-convention) | Gives each feature worktree a numbered wt/NNNN-name branch and .worktrees/NNNN-name directory, allocated by counter, never by hand. |
| [Daemon-backed skill-advisor CLI surface](features--runtime-services.md#daemon-backed-skill-advisor-cli-surface) | CLI front door over the skill-advisor daemon with manifest-backed commands, warm-only fallback and trusted mutation gating. |
| [Source-dist alignment enforcement](features--code-guards.md#source-dist-alignment-enforcement) | Finds compiled .js files under dist/lib/ whose .ts source file is gone, so orphaned build output cannot hide after a source deletion. |
| [Source tag resolution](features--session-input.md#source-tag-resolution) | Resolve each path:line citation inside a packet's [SOURCE: ...] tags and warn when the file is gone, moved, too short or matched only by name. |
| [Spec authoring card](features--templates-and-frontmatter.md#spec-authoring-card) | A short authoring card that five intents load instead of the long template guide, kept in sync by a guard script. |
| [Spec-folder detection and description metadata](features--folders-and-tracks.md#spec-folder-detection-and-description-metadata) | Decides which spec folder a session belongs to, validates it against the conversation, sets up the directory and writes description metadata. |
| [Spec folder literal naming: AI-derived slugs](features--folders-and-tracks.md#spec-folder-literal-naming-ai-derived-slugs) | Requires workflow YAMLs and the SKILL.md naming rule to make agents propose phase and remediation slugs that carry a specific subject token. |
| [Spec folder literal naming: create.sh fallback](features--folders-and-tracks.md#spec-folder-literal-naming-createsh-fallback) | create.sh leaves PROVIDE-DESCRIPTIVE-SLUG placeholders and one stderr warning per child when --phase-names is omitted instead of blocking scaffolding. |
| [Spec lifecycle automation](features--lifecycle-and-decisions.md#spec-lifecycle-automation) | Shell scripts that recommend spec depth, create folders and phases, upgrade level, measure completion and archive finished work. |
| [Spec packet relocation](features--folders-and-tracks.md#spec-packet-relocation) | Moves, renumbers and re-parents spec packets and rewrites every store that records the packet path, as a dry run unless --apply is passed. |
| [Spec validation rule engine](features--validation.md#spec-validation-rule-engine) | Runs the validation rules through one orchestrator behind validate.sh, with level detection and recursive phases. |
| [Strict validation add-ons: continuity freshness and evidence markers](features--validation.md#strict-validation-add-ons-continuity-freshness-and-evidence-markers) | Adds four strict-only rules for continuity freshness, evidence state and generated metadata, plus a standalone marker audit that runs by hand. |
| [Sub-track proposal](features--lifecycle-and-decisions.md#sub-track-proposal) | Proposes a sub-track grouping for a flat track or names the declared sub-track a new packet fits, and writes nothing. |
| [Template compliance contract enforcement](features--templates-and-frontmatter.md#template-compliance-contract-enforcement) | A three-layer contract that makes agent-written spec documents pass structural validation on the first write. |
| [Template composition system](features--templates-and-frontmatter.md#template-composition-system) | Generates packet documents from one level contract, with inline gates that render only the parts a level needs. |
| [Template phrase lint commit gate](features--templates-and-frontmatter.md#template-phrase-lint-commit-gate) | Blocks a commit that adds a trigger phrase copied from a template default or an editor fallback. |
| [Template section fill guidance](features--templates-and-frontmatter.md#template-section-fill-guidance) | Puts one fill instruction below every template content section heading, with a good and a weak example where the section needs both. |
| [Track-root children lists](features--folders-and-tracks.md#track-root-children-lists) | Keeps each track root's children_ids list equal to the packets the track holds and blocks a push whose list disagrees. |
| [Tree thinning for spec folder consolidation](features--session-input.md#tree-thinning-for-spec-folder-consolidation) | Reduce tokens before spec-folder consolidation by classifying files and merging small ones into parent-level summaries. |
| [Upgrade-legacy reversibility manifest and refusals](features--repair-and-upgrade.md#upgrade-legacy-reversibility-manifest-and-refusals) | Records a reversibility manifest before a dirty tree is repaired and refuses an apply that cannot be undone. |
| [Upgrade-legacy Downgrades and grouped detail](features--repair-and-upgrade.md#upgrade-legacy-downgrades-and-grouped-detail) | Prints the findings a repaired packet keeps as warnings, the failing rules grouped by packet and the lane-mode refusals recorded in the baseline. |
| [Versioned placeholder gate](features--templates-and-frontmatter.md#versioned-placeholder-gate) | Warns on unfilled tokens while a v2.3-or-later packet is Draft and fails them at any other status. |

---

## Spec-doc quality and metadata

| Feature | What it does |
|---|---|
| [Spec-doc structure validator](features--memory-lifecycle-and-maintenance.md#spec-doc-structure-validator) | Fail-closes a spec doc with a malformed continuity block, an illegal merge, too little content, contamination or fingerprint drift before a save accepts it. |
| [Spec folder description discovery](features--memory-lifecycle-and-maintenance.md#spec-folder-description-discovery) | Generates a per-folder description.json identity card for every packet that tools read directly, with schema validation, atomic writes and stale-file repair. |
| [Post-save quality review](features--memory-lifecycle-and-maintenance.md#post-save-quality-review) | After a continuity write, checks the saved frontmatter against the original JSON payload and reports severity-graded findings for dropped or degraded fields. |

---

## Governance

| Feature | What it does |
|---|---|
| [Feature flag governance](features--doctor-flags-and-governance.md#feature-flag-governance) | Keeps the active flag surface small with sunset windows and periodic audits and owns the `SPECKIT_COMPILED_ROUTING` tri-state gate for compiled routing. |

---

## Doctor commands

| Feature | What it does |
|---|---|
| [Doctor commands overview](features--doctor-flags-and-governance.md#doctor-commands-overview) | Eighteen doctor routers split checks by subsystem and dispatch to their routes, from spec-kit retrieval to setup, install and overlay. |

---

## Maintenance

| Feature | What it does |
|---|---|
| [Doctor router and manifest-driven dispatch](features--memory-lifecycle-and-maintenance.md#doctor-router-and-manifest-driven-dispatch) | Dispatches doctor routes through eight routers and 17 YAML workflows declared in the _routes.yaml manifest, with per-target flags and mutation classes. |

---

## Lifecycle

| Feature | What it does |
|---|---|
| [Speckit autopilot lifecycle](features--memory-lifecycle-and-maintenance.md#speckit-autopilot-lifecycle) | Runs plan, implement and complete unattended through the autopilot envelope, with a machine-readable terminal result and a preserved branch on failure. |

---

## Retrieval

| Feature | What it does |
|---|---|
| [Session recovery via /speckit:resume](features--context-and-retrieval.md#session-recovery-via-speckitresume) | Rebuilds the previous state of an interrupted session from the packet's own files and routes the operator to one next step. |
| [Trigger lookup total candidates](features--context-and-retrieval.md#trigger-lookup-total-candidates) | Reports how many documents matched a prompt before the result limit and flags when the list was truncated. |
| [Stale index fallback](features--context-and-retrieval.md#stale-index-fallback) | Searches newly written packet docs when the trigger index has no scored candidate, so a new packet stays findable. |
| [Ripgrep one row per file](features--context-and-retrieval.md#ripgrep-one-row-per-file) | Keeps the highest-ranked ripgrep match per file and counts the matches that the file limit hid. |
| [Ripgrep archive search](features--context-and-retrieval.md#ripgrep-archive-search) | Searches archived packets on request, labels each archived hit and lists the archived metadata files that carry the phrase. |

---

## Context preservation

| Feature | What it does |
|---|---|
| [Session handover loop](features--session-handover.md#session-handover-loop) | Hands a session near its context limit to a fresh one through a structured handoff note and the skilled-loop wrapper, across five runtimes. |
| [Handoff history lookup](features--context-and-retrieval.md#handoff-history-lookup) | Lets a session that claims a handoff note read the sending session's earlier turns through one bounded, read-only lookup. |
| [Packet purpose carry](features--context-and-retrieval.md#packet-purpose-carry) | Carries one sentence of why a packet exists across every hop, from the resume brief to the continuity save. |

---

## Configuration contracts

| Feature | What it does |
|---|---|
| [Runtime config contract](features--doctor-flags-and-governance.md#runtime-config-contract) | `config/config.jsonc` feeds the script runtime loader: active top-level keys merge into `WorkflowConfig`, the rest is documentation only. |
| [Filter config contract](features--doctor-flags-and-governance.md#filter-config-contract) | `config/filters.jsonc` controls the content-filter pipeline: whether it runs, the stage order and the noise, dedupe and quality thresholds. |

---

## UX hooks

| Feature | What it does |
|---|---|
| [Ask-surface guard](features--ux-hooks.md#ask-surface-guard) | Sends a turn that ends in a typed option menu back once to ask through the runtime's question tool. |
| [Cross-runtime directive-lifecycle dedup](features--ux-hooks.md#cross-runtime-directive-lifecycle-dedup) | Sends the full advisor brief on the first proven turn and only the route line on repeats, failing open to full delivery. |
| [Goal OpenCode plugin](features--ux-hooks.md#goal-opencode-plugin) | Binds an OpenCode session to a packet goal.md or a text goal and injects the objective as active-goal context on each turn. |
| [Operator decision capture](features--ux-hooks.md#operator-decision-capture) | Queues each operator answer to an AI question and lets a full-auto /speckit:save write it into the bound packet's decision-record.md. |
| [Spec mutation gate](features--ux-hooks.md#spec-mutation-gate) | Asks which spec folder a session's file changes belong to before the first change and remembers the answer for the rest of the session. |

---

## Notes

- The memory MCP server was removed: its 41 tools, daemon, launcher, plugin, hooks, database, embeddings, vector and BM25 search, causal graph, checkpoints, retention, ingestion, query intelligence, evaluation dashboards and ablations are gone.
- The retired `memory_match_triggers` prompt-to-phrase matching now lives in the generated trigger index.
- The retired `memory_search`, `memory_quick_search` and `memory_context` now live in the ripgrep recipes of [the retrieval conventions](../retrieval/retrieval-conventions.md).
- The retired `memory_save` continuity writes now go to the packet-local continuity writer.
- Semantic paraphrase, vector and BM25 fusion, decay, access tracking and session dedup are a declared loss, not a relocated capability.
- Check the one remaining daemon with `node .skilled/bin/skill-advisor.cjs advisor_status --workspace-root "$PWD" --format json`.
