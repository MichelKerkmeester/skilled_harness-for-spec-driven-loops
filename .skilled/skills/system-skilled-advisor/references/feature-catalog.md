---
title: "Skill Advisor: Feature Catalog"
description: "Current feature inventory for the native-first skill advisor, covering daemon freshness, auto-indexing, lifecycle routing, scorer lane fusion, command surface, runtime hooks, the OpenCode plugin and Python compatibility."
version: 0.8.13.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "skill advisor catalog"
  - "advisor feature catalog"
  - "native advisor features"
  - "skill advisor inventory"
---

# Skill Advisor: Feature Catalog

This catalog is the current inventory for the skill advisor. The package source of truth is `.skilled/skills/system-skilled-advisor/runtime/`, with adjacent OpenCode plugin docs included where the same hook/plugin ownership model applies. Each group links to a category file whose headings cite the real implementation and test anchors.

## OVERVIEW

The catalog covers 40 features across 7 groups. Group 01 owns daemon correctness. Groups 02-03 own the index and lifecycle surface that feeds the scorer. Group 04 owns scoring. Group 06 owns the command surface: the nine CLI commands, the stable compat entrypoint and legacy name compatibility. Groups 07-08 cover runtime integrations, OpenCode plugins and Python compatibility.

> **Numbering note (gap-05).** The directory layout skips slot `05--*` between `scorer-fusion` and `cli-surface`. This is an intentional historical reservation from initial scaffold design that marked the boundary between the core scoring pipeline (groups 01-04) and the integration layer (groups 06-08). The gap is preserved to keep spec-folder cross-reference stability across packets. Do not renumber.

| Group | Count | Scope |
| --- | --- | --- |
| [daemon-and-freshness](feature-catalog-daemon-and-freshness.md) | 7 | Watcher, lease, lifecycle, generation, trust state, rebuild-from-source, cache invalidation |
| [auto-indexing](feature-catalog-auto-indexing.md) | 4 | Metadata and label sanitizers, trust lanes and edge provenance, doc-frontmatter harvest, private skill containment |
| [lifecycle-routing](feature-catalog-lifecycle-routing.md) | 2 | Age haircut, archive handling |
| [scorer-fusion](feature-catalog-scorer-fusion.md) | 8 | Lane fusion, projection, ambiguity, attribution, weights config, doctor command routing, executor delegation, pasted-reply stripping |
| [cli-surface](feature-catalog-cli-surface.md) | 11 | `advisor_recommend`, `advisor_rebuild`, `advisor_status`, `advisor_validate`, stable compat entrypoint, legacy name compatibility, `skill_graph_scan`, `skill_graph_query`, `skill_graph_status`, `skill_graph_validate`, daemon-backed `skill-advisor` CLI |
| [hooks-and-plugin](feature-catalog-hooks-and-plugin.md) | 5 | The Claude hook, the OpenCode plugin, the `/goal` plugin, the Pi prompt advisor and the weak follow-up route-receipt guard |
| [python-compat](feature-catalog-python-compat.md) | 3 | Python CLI shim, regression suite, bench runner |

Baseline numbers (remediation SHA `97a318d83`):

| Metric | Value |
| --- | --- |
| Full-corpus top-1 accuracy | 80.5% |
| Holdout top-1 accuracy | 77.5% |
| UNKNOWN count | <= 10 |
| Python regression suite | regression suite coverage |
| Advisor vitest tests | 167 across 23 files |
| Watcher idle envelope | 0.031% CPU, 5.516 MB RSS |
| Cache-hit p95 | ~6.989 ms |
| Uncached p95 | ~11.45 ms |

## DAEMON AND FRESHNESS

| Feature | File |
| --- | --- |
| Chokidar narrow-scope watcher | [Chokidar Narrow-Scope Watcher](feature-catalog-daemon-and-freshness.md#chokidar-narrow-scope-watcher) |
| Workspace single-writer lease | [Workspace Single-Writer Lease](feature-catalog-daemon-and-freshness.md#workspace-single-writer-lease) |
| Daemon lifecycle and health | [Daemon Lifecycle and Health Reporting](feature-catalog-daemon-and-freshness.md#daemon-lifecycle-and-health-reporting) |
| Generation-tagged snapshot publication | [Generation-Tagged Snapshot Publication](feature-catalog-daemon-and-freshness.md#generation-tagged-snapshot-publication) |
| Live / stale / absent / unavailable trust state | [Live / Stale / Absent / Unavailable Trust State](feature-catalog-daemon-and-freshness.md#live--stale--absent--unavailable-trust-state) |
| Rebuild from source on corrupt SQLite | [Rebuild From Source on Corrupt SQLite](feature-catalog-daemon-and-freshness.md#rebuild-from-source-on-corrupt-sqlite) |
| Generation-tied cache invalidation | [Generation-Tied Cache Invalidation](feature-catalog-daemon-and-freshness.md#generation-tied-cache-invalidation) |

### Chokidar Narrow-Scope Watcher

Narrow-scope Chokidar watcher that subscribes only to ../SKILL.md, ../ROUTER.md, graph-metadata.json and dynamic derived.key_files paths.

See [feature-catalog-daemon-and-freshness.md](feature-catalog-daemon-and-freshness.md#chokidar-narrow-scope-watcher)

### Workspace Single-Writer Lease

SQLite-backed workspace lease with heartbeat and stale-lease reclaim that guarantees a single daemon writer per workspace.

See [feature-catalog-daemon-and-freshness.md](feature-catalog-daemon-and-freshness.md#workspace-single-writer-lease)

### Daemon Lifecycle and Health Reporting

Daemon boot, shutdown, SIGTERM handling and health reporting that make daemon state observable without coupling readers to writer state.

See [feature-catalog-daemon-and-freshness.md](feature-catalog-daemon-and-freshness.md#daemon-lifecycle-and-health-reporting)

### Generation-Tagged Snapshot Publication

Generation counter plus post-commit publication that make reindex transitions atomic and visible to readers without partial-write leakage.

See [feature-catalog-daemon-and-freshness.md](feature-catalog-daemon-and-freshness.md#generation-tagged-snapshot-publication)

### Live / Stale / Absent / Unavailable Trust State

Fail-open trust state vocabulary that lets readers interpret freshness without blocking on the daemon.

See [feature-catalog-daemon-and-freshness.md](feature-catalog-daemon-and-freshness.md#live--stale--absent--unavailable-trust-state)

### Rebuild From Source on Corrupt SQLite

Recovery path that rebuilds the advisor graph from the graph-metadata.json sources when the SQLite database is corrupt or missing.

See [feature-catalog-daemon-and-freshness.md](feature-catalog-daemon-and-freshness.md#rebuild-from-source-on-corrupt-sqlite)

### Generation-Tied Cache Invalidation

Targeted cache invalidation that ties prompt-cache and attribution-cache entries to generation so stale reads are impossible after a reindex.

See [feature-catalog-daemon-and-freshness.md](feature-catalog-daemon-and-freshness.md#generation-tied-cache-invalidation)

## AUTO-INDEXING

| Feature | File |
| --- | --- |
| Metadata and label sanitizers | [Metadata and Label Sanitizers](feature-catalog-auto-indexing.md#metadata-and-label-sanitizers) |
| Trust lanes and edge provenance | [Trust Lanes and Edge Provenance](feature-catalog-auto-indexing.md#trust-lanes-and-edge-provenance) |
| Doc-frontmatter trigger harvest (flag-gated) | [Doc-Frontmatter Trigger Harvest](feature-catalog-auto-indexing.md#doc-frontmatter-trigger-harvest) |
| Private skill containment | [Private Skill Containment](feature-catalog-auto-indexing.md#private-skill-containment) |

### Metadata and Label Sanitizers

Two sanitizers keep unsafe text out of routing: one cleans skill metadata before it is stored or scored, the other cleans the labels in responses and briefs.

See [feature-catalog-auto-indexing.md](feature-catalog-auto-indexing.md#metadata-and-label-sanitizers)

### Trust Lanes and Edge Provenance

The trust lane that decides which scores age, and the source_kind stamp that records who wrote a skill-graph edge.

See [feature-catalog-auto-indexing.md](feature-catalog-auto-indexing.md#trust-lanes-and-edge-provenance)

### Doc-Frontmatter Trigger Harvest

Flag-gated harvest of reference/asset doc frontmatter into the skill_docs table, scored in the derived lane and surfaced as matchedDocs pointers.

See [feature-catalog-auto-indexing.md](feature-catalog-auto-indexing.md#doc-frontmatter-trigger-harvest)

### Private Skill Containment

Local advisor scans follow a top-level local-* skill link only when its real path resolves inside the skills root or a root named in SPECKIT_PRIVATE_SKILL_ROOTS, while tracked-output writers skip it by name.

See [feature-catalog-auto-indexing.md](feature-catalog-auto-indexing.md#private-skill-containment)

## LIFECYCLE ROUTING

| Feature | File |
| --- | --- |
| Derived-lane-only age haircut | [Derived-Lane-Only Age Haircut](feature-catalog-lifecycle-routing.md#derived-lane-only-age-haircut) |
| Archive and future skills indexed but not routed | [Archive and Future Skills Indexed But Not Routed](feature-catalog-lifecycle-routing.md#archive-and-future-skills-indexed-but-not-routed) |

### Derived-Lane-Only Age Haircut

Age-based decay applied strictly to the derived lane so aging evidence does not dominate fresh explicit or lexical signals.

See [feature-catalog-lifecycle-routing.md](feature-catalog-lifecycle-routing.md#derived-lane-only-age-haircut)

### Archive and Future Skills Indexed But Not Routed

z_archive/ and z-future/ skills are visible to inspection tools but excluded from live routing.

See [feature-catalog-lifecycle-routing.md](feature-catalog-lifecycle-routing.md#archive-and-future-skills-indexed-but-not-routed)

## SCORER FUSION

| Feature | File |
| --- | --- |
| Analytical lane fusion | [Analytical Lane Fusion](feature-catalog-scorer-fusion.md#analytical-lane-fusion) |
| Registry projection drift guard and workflowMode publication | [Registry Projection Drift Guard and workflowMode Publication](feature-catalog-scorer-fusion.md#registry-projection-drift-guard-and-workflowmode-publication) |
| Top-2 ambiguity window | [Top-2 Ambiguity Window](feature-catalog-scorer-fusion.md#top-2-ambiguity-window) |
| Lane contribution attribution | [Lane Contribution Attribution](feature-catalog-scorer-fusion.md#lane-contribution-attribution) |
| Lane weights configuration | [Lane Weights Configuration](feature-catalog-scorer-fusion.md#lane-weights-configuration) |
| Doctor command routing | [Doctor Command Routing](feature-catalog-scorer-fusion.md#doctor-command-routing) |
| Executor delegation and workflow-owner guard | [Executor Delegation and Workflow-Owner Guard](feature-catalog-scorer-fusion.md#executor-delegation-and-workflow-owner-guard) |
| Pasted reply stripping | [Pasted Reply Stripping](feature-catalog-scorer-fusion.md#pasted-reply-stripping) |

### Analytical Lane Fusion

Analytical fusion of the scorer's lanes (explicit_author 0.42, lexical 0.28, graph_causal 0.13, derived_generated 0.12) that produces the live routing score.

See [feature-catalog-scorer-fusion.md](feature-catalog-scorer-fusion.md#analytical-lane-fusion)

### Registry Projection Drift Guard and workflowMode Publication

Generated deep-loop routing projection, freshness hash guard and advisor_recommend workflowMode publication.

See [feature-catalog-scorer-fusion.md](feature-catalog-scorer-fusion.md#registry-projection-drift-guard-and-workflowmode-publication)

### Top-2 Ambiguity Window

Ambiguity detection that returns an ambiguous brief when the top two candidates are within 0.05 on EITHER score or confidence.

See [feature-catalog-scorer-fusion.md](feature-catalog-scorer-fusion.md#top-2-ambiguity-window)

### Lane Contribution Attribution

Attribution metadata that returns per-lane contribution fields plus a prompt-safe why_recommended summary without leaking prompt text.

See [feature-catalog-scorer-fusion.md](feature-catalog-scorer-fusion.md#lane-contribution-attribution)

### Lane Weights Configuration

Centralized weight configuration that exposes canonical lane weights as a single source of truth for fusion.

See [feature-catalog-scorer-fusion.md](feature-catalog-scorer-fusion.md#lane-weights-configuration)

### Doctor Command Routing

Doctor routes from the doctor route manifest become advisor command bridges, so setup and health prompts surface a runnable /doctor:x line.

See [feature-catalog-scorer-fusion.md](feature-catalog-scorer-fusion.md#doctor-command-routing)

### Executor Delegation and Workflow-Owner Guard

A prompt that hands work to a CLI executor lifts the CLI hub to the route, unless it also names a deep-loop or spec-kit workflow, which then stays first with the hub directly beneath it; a request that opens by asking to improve a prompt routes to sk-prompt even when it targets an executor.

See [feature-catalog-scorer-fusion.md](feature-catalog-scorer-fusion.md#executor-delegation-and-workflow-owner-guard)

### Pasted Reply Stripping

Removes a recognized pasted reply before lane scoring so the earlier text cannot steer the task's route.

See [feature-catalog-scorer-fusion.md](feature-catalog-scorer-fusion.md#pasted-reply-stripping)

## COMMAND SURFACE

| Feature | File |
| --- | --- |
| `advisor_recommend` command | [advisor_recommend Command](feature-catalog-cli-surface-advisor-recommend.md#advisor_recommend-command) |
| `advisor_rebuild` command | [advisor_rebuild Command](feature-catalog-cli-surface-advisor-rebuild.md#advisor_rebuild-command) |
| `advisor_status` command | [advisor_status Command](feature-catalog-cli-surface-advisor-status.md#advisor_status-command) |
| `advisor_validate` command | [advisor_validate Command](feature-catalog-cli-surface-advisor-validate.md#advisor_validate-command) |
| Stable `compat/index.ts` entrypoint | [Stable compat/index.ts Entrypoint](feature-catalog-cli-surface.md#stable-compatindexts-entrypoint) |
| Legacy name compatibility | [Legacy Name Compatibility](feature-catalog-cli-surface.md#legacy-name-compatibility) |
| `skill_graph_scan` command | [Skill graph scan](feature-catalog-cli-surface.md#skill-graph-scan) |
| `skill_graph_query` command | [Skill graph query](feature-catalog-cli-surface.md#skill-graph-query) |
| `skill_graph_status` command | [Skill graph status](feature-catalog-cli-surface.md#skill-graph-status) |
| `skill_graph_validate` command | [Skill graph validate](feature-catalog-cli-surface.md#skill-graph-validate) |
| Daemon-backed `skill-advisor` CLI (9 commands, client-side trusted-mutation gate) | [Daemon-backed skill-advisor CLI](feature-catalog-cli-surface-skill-advisor-cli.md#daemon-backed-skill-advisor-cli) |

### advisor_recommend Command

Native command that returns prompt-safe skill recommendations with lane attribution, lifecycle metadata, fail-open freshness semantics and an optional compiled-routing enrichment.

See [feature-catalog-cli-surface-advisor-recommend.md](feature-catalog-cli-surface-advisor-recommend.md#advisor_recommend-command)

### advisor_rebuild Command

Explicit operator command that rebuilds the native advisor skill graph from checked-in skill metadata when advisor_status reports stale, absent or unavailable state.

See [feature-catalog-cli-surface-advisor-rebuild.md](feature-catalog-cli-surface-advisor-rebuild.md#advisor_rebuild-command)

### advisor_status Command

Diagnostic-only native command that reports advisor freshness, generation, trust state, skillCount, lastScanAt and lane weights without rebuilding stale state.

See [feature-catalog-cli-surface-advisor-status.md](feature-catalog-cli-surface-advisor-status.md#advisor_status-command)

### advisor_validate Command

Native command that returns release-gate slices plus explicit threshold semantics and prompt-safe telemetry/outcome rollups.

See [feature-catalog-cli-surface-advisor-validate.md](feature-catalog-cli-surface-advisor-validate.md#advisor_validate-command)

### Stable compat/index.ts Entrypoint

Stable public entrypoint used by compiled consumers and the Python shim, replacing private-dist pinning to handler files.

See [feature-catalog-cli-surface.md](feature-catalog-cli-surface.md#stable-compatindexts-entrypoint)

### Legacy Name Compatibility

The old advisor names that stay accepted after the rename, and the kill switch that keeps its own name and gains three aliases.

See [feature-catalog-cli-surface.md](feature-catalog-cli-surface.md#legacy-name-compatibility)

### Skill graph scan

Indexes skill graph metadata into the SQLite-backed skill graph.

See [feature-catalog-cli-surface.md](feature-catalog-cli-surface.md#skill-graph-scan)

### Skill graph query

Runs relationship traversals over the SQLite-backed skill graph.

See [feature-catalog-cli-surface.md](feature-catalog-cli-surface.md#skill-graph-query)

### Skill graph status

Reports skill graph health, staleness, families, categories, schema versions and DB status.

See [feature-catalog-cli-surface.md](feature-catalog-cli-surface.md#skill-graph-status)

### Skill graph validate

Validates skill graph schema versions, broken edges, relation weights, symmetry, dependency cycles and derived-freshness warnings.

See [feature-catalog-cli-surface.md](feature-catalog-cli-surface.md#skill-graph-validate)

### Daemon-backed skill-advisor CLI

CLI fallback over the advisor daemon with 9 commands. Its schemas match TOOL_DEFINITIONS byte for byte. It has a client-side trusted-mutation gate, a daemon trust default set by the launcher, warm-only no-spawn probing, a dist-freshness guard, and exit codes 0, 1, 64, 69, and 75.

See [feature-catalog-cli-surface-skill-advisor-cli.md](feature-catalog-cli-surface-skill-advisor-cli.md#daemon-backed-skill-advisor-cli)

## HOOKS AND PLUGIN

| Feature | File |
| --- | --- |
| Claude Code `user-prompt-submit` hook | [Claude Code user-prompt-submit Hook](feature-catalog-hooks-and-plugin.md#claude-code-user-prompt-submit-hook) |
| Pi prompt advisor extension | [Pi Prompt Advisor Extension](feature-catalog-hooks-and-plugin.md#pi-prompt-advisor-extension) |
| OpenCode plugin | [OpenCode Plugin](feature-catalog-hooks-and-plugin.md#opencode-plugin) |
| Goal OpenCode plugin (`/goal`, `opencode_goal`, `opencode_goal_status`) | [Goal OpenCode Plugin](feature-catalog-hooks-and-plugin.md#goal-opencode-plugin) |
| Weak follow-up route-receipt guard | [Weak Follow-Up Route-Receipt Guard](feature-catalog-hooks-and-plugin.md#weak-follow-up-route-receipt-guard) |

### Claude Code user-prompt-submit Hook

Claude Code adapter that emits hookSpecificOutput.additionalContext from the native advisor at prompt time.

See [feature-catalog-hooks-and-plugin.md](feature-catalog-hooks-and-plugin.md#claude-code-user-prompt-submit-hook)

### Pi Prompt Advisor Extension

Pi extension that calls the compiled Claude user-prompt-submit hook in-process and appends the advisor context to each user prompt under a deadline.

See [feature-catalog-hooks-and-plugin.md](feature-catalog-hooks-and-plugin.md#pi-prompt-advisor-extension)

### OpenCode Plugin

OpenCode plugin that wires the advisor into OpenCode by spawning the advisor CLI.

See [feature-catalog-hooks-and-plugin.md](feature-catalog-hooks-and-plugin.md#opencode-plugin)

### Goal OpenCode Plugin

OpenCode plugin and /goal command for passive session-goal injection, per-session state, supervisor verification and guarded continuation.

See [feature-catalog-hooks-and-plugin.md](feature-catalog-hooks-and-plugin.md#goal-opencode-plugin)

### Weak Follow-Up Route-Receipt Guard

Suppresses a confidence-floored route on a weak follow-up when it conflicts with a current session route receipt.

See [feature-catalog-hooks-and-plugin.md](feature-catalog-hooks-and-plugin.md#weak-follow-up-route-receipt-guard)

## PYTHON COMPAT

| Feature | File |
| --- | --- |
| Python CLI shim (`skill_advisor.py`) | [Python CLI Shim (skill_advisor.py)](feature-catalog-python-compat.md#python-cli-shim-skill_advisorpy) |
| Python regression dataset | [Python Regression Dataset](feature-catalog-python-compat.md#python-regression-dataset) |
| Python bench runner (`skill_advisor_bench.py`) | [Python Bench Runner (skill_advisor_bench.py)](feature-catalog-python-compat.md#python-bench-runner-skill_advisor_benchpy) |

### Python CLI Shim (skill_advisor.py)

Native-first Python CLI shim that delegates to the native advisor, falls back to the local scorer and exposes --stdin, --force-native, --force-local, --threshold controls.

See [feature-catalog-python-compat.md](feature-catalog-python-compat.md#python-cli-shim-skill_advisorpy)

### Python Regression Dataset

skill_advisor_regression.py harness that runs the P0 regression dataset and reports pass/fail totals.

See [feature-catalog-python-compat.md](feature-catalog-python-compat.md#python-regression-dataset)

### Python Bench Runner (skill_advisor_bench.py)

Performance bench runner that measures shim and native latency against the documented envelope (cache-hit p95 <= 50 ms, uncached p95 <= 60 ms).

See [feature-catalog-python-compat.md](feature-catalog-python-compat.md#python-bench-runner-skill_advisor_benchpy)
