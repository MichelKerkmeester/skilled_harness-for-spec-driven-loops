---
title: "Skill Advisor: Feature Catalog"
description: "Current feature inventory for the native-first skill advisor, covering daemon freshness, auto-indexing, lifecycle routing, scorer lane fusion, command surface, runtime hooks, the OpenCode plugin and Python compatibility."
version: 0.8.17.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "skill advisor catalog"
  - "advisor feature catalog"
  - "native advisor features"
  - "skill advisor inventory"
---

# Skill Advisor: Feature Catalog

## Overview

The skill advisor scores a prompt against the skills and commands of the repository and returns the best matches as routing recommendations. Runtimes call it at prompt time through the hooks, the OpenCode plugin or the Python shim and operators call it for status, rebuilds and validation.

| Category | Features | Details |
|---|---|---|
| [Daemon and freshness](#daemon-and-freshness) | 7 | [features--indexing-and-daemon.md](features--indexing-and-daemon.md) |
| [Auto-indexing](#auto-indexing) | 4 | [features--indexing-and-daemon.md](features--indexing-and-daemon.md) |
| [Lifecycle routing](#lifecycle-routing) | 2 | [features--hooks-lifecycle-and-python.md](features--hooks-lifecycle-and-python.md) |
| [Scorer fusion](#scorer-fusion) | 8 | [features--scorer-fusion.md](features--scorer-fusion.md) |
| [Command surface](#command-surface) | 11 | [features--advisor-recommend.md](features--advisor-recommend.md), [features--cli-surface.md](features--cli-surface.md) |
| [Hooks and plugin](#hooks-and-plugin) | 5 | [features--hooks-lifecycle-and-python.md](features--hooks-lifecycle-and-python.md) |
| [Python compat](#python-compat) | 3 | [features--hooks-lifecycle-and-python.md](features--hooks-lifecycle-and-python.md) |

---

## Daemon and freshness

| Feature | What it does |
|---|---|
| [Chokidar Narrow-Scope Watcher](features--indexing-and-daemon.md#chokidar-narrow-scope-watcher) | Watches only routing-relevant skill files and debounces write bursts into one reindex. |
| [Workspace Single-Writer Lease](features--indexing-and-daemon.md#workspace-single-writer-lease) | Gives one daemon the workspace write lease and reclaims it when the prior owner dies. |
| [Daemon Lifecycle and Health Reporting](features--indexing-and-daemon.md#daemon-lifecycle-and-health-reporting) | Boots and stops the daemon cleanly and reports health through advisor_status at all times. |
| [Generation-Tagged Snapshot Publication](features--indexing-and-daemon.md#generation-tagged-snapshot-publication) | Makes reindex transitions atomic and visible through a monotonically rising generation counter. |
| [Live / Stale / Absent / Unavailable Trust State](features--indexing-and-daemon.md#live--stale--absent--unavailable-trust-state) | Names advisor state as live, stale, absent or unavailable and never blocks the reader. |
| [Rebuild From Source on Corrupt SQLite](features--indexing-and-daemon.md#rebuild-from-source-on-corrupt-sqlite) | Rebuilds the graph from source files when the SQLite database is corrupt or outdated. |
| [Generation-Tied Cache Invalidation](features--indexing-and-daemon.md#generation-tied-cache-invalidation) | Tags cache entries with their generation so a reindex invalidates only what changed. |

---

## Auto-indexing

| Feature | What it does |
|---|---|
| [Metadata and Label Sanitizers](features--indexing-and-daemon.md#metadata-and-label-sanitizers) | Cleans skill metadata before storage and scoring, and cleans response labels, so unsafe text never reaches a caller. |
| [Trust Lanes and Edge Provenance](features--indexing-and-daemon.md#trust-lanes-and-edge-provenance) | Decides which score lanes age with time and stamps each skill-graph edge with who wrote it. |
| [Doc-Frontmatter Trigger Harvest](features--indexing-and-daemon.md#doc-frontmatter-trigger-harvest) | Harvests reference and asset doc frontmatter behind a flag and surfaces matched docs in recommendations. |
| [Private Skill Containment](features--indexing-and-daemon.md#private-skill-containment) | Lets scans follow a local-* skill link only when its real target sits inside a trusted root. |

---

## Lifecycle routing

| Feature | What it does |
|---|---|
| [Derived-Lane-Only Age Haircut](features--hooks-lifecycle-and-python.md#derived-lane-only-age-haircut) | Ages only the derived evidence lane, so older auto-generated signals count less than fresh explicit ones. |
| [Archive and Future Skills Indexed But Not Routed](features--hooks-lifecycle-and-python.md#archive-and-future-skills-indexed-but-not-routed) | Keeps archived and future skills visible for inspection but out of live routing recommendations. |

---

## Scorer fusion

| Feature | What it does |
|---|---|
| [Analytical Lane Fusion](features--scorer-fusion.md#analytical-lane-fusion) | Blends four lane scores into one routing score with fixed weights and blanks plain refusals of a skill before scoring. |
| [Registry Projection Drift Guard and workflowMode Publication](features--scorer-fusion.md#registry-projection-drift-guard-and-workflowmode-publication) | Projects the skill graph for scoring, guards the generated routing projection against drift and publishes workflowMode on recommendations. |
| [Top-2 Ambiguity Window](features--scorer-fusion.md#top-2-ambiguity-window) | Flags an ambiguous brief when the top two candidates are within 0.05 on either score or confidence. |
| [Lane Contribution Attribution](features--scorer-fusion.md#lane-contribution-attribution) | Returns per-lane contribution fields and a prompt-safe recommendation summary when the caller opts into attribution. |
| [Lane Weights Configuration](features--scorer-fusion.md#lane-weights-configuration) | Keeps the four canonical lane weights in one config file and exposes them to status callers. |
| [Doctor Command Routing](features--scorer-fusion.md#doctor-command-routing) | Turns doctor routes into command bridges so setup and health prompts surface a runnable doctor command line. |
| [Executor Delegation and Workflow-Owner Guard](features--scorer-fusion.md#executor-delegation-and-workflow-owner-guard) | Lifts the CLI hub when a prompt delegates to an executor, but keeps a named workflow owner first and routes prompt-improvement openers to sk-prompt. |
| [Pasted Reply Stripping](features--scorer-fusion.md#pasted-reply-stripping) | Removes a pasted earlier reply from the prompt before any lane scores it, at every entry point. |

---

## Command surface

| Feature | What it does |
|---|---|
| [advisor_recommend Command](features--advisor-recommend.md#advisor_recommend-command) | Returns prompt-safe skill and command recommendations for a prompt, with lane attribution, lifecycle redirects, freshness state and an optional compiled route. |
| [advisor_rebuild Command](features--cli-surface.md#advisor_rebuild-command) | The explicit trusted repair command that re-indexes skills and publishes a fresh graph generation. |
| [advisor_status Command](features--cli-surface.md#advisor_status-command) | One diagnostic read of advisor freshness, generation, trust state and skill count for operators and runtimes. |
| [advisor_validate Command](features--cli-surface.md#advisor_validate-command) | Runs the corpus, holdout, parity, safety and latency validation slices and returns their threshold contract. |
| [Stable compat/index.ts Entrypoint](features--cli-surface.md#stable-compatindexts-entrypoint) | The curated compiled entrypoint that consumers and the Python shim import instead of private dist handler paths. |
| [Legacy Name Compatibility](features--cli-surface.md#legacy-name-compatibility) | Old environment variables, daemon names and plugin config files from before the rename keep working unchanged. |
| [Skill graph scan](features--cli-surface.md#skill-graph-scan) | Indexes graph metadata files into the SQLite skill graph and requires the trusted flag to run. |
| [Skill graph query](features--cli-surface.md#skill-graph-query) | Run graph queries such as depends_on, dependents, enhances and subgraph over the live skill graph. |
| [Skill graph status](features--cli-surface.md#skill-graph-status) | Shows whether the SQLite skill graph is healthy, with totals, staleness and database availability. |
| [Skill graph validate](features--cli-surface.md#skill-graph-validate) | Finds schema drift, broken edges, weight-band violations and dependency cycles in the live skill graph. |
| [Daemon-backed skill-advisor CLI](features--cli-surface.md#daemon-backed-skill-advisor-cli) | The node CLI front door over the advisor daemon with nine commands, a trusted-mutation gate and exit codes. |

---

## Hooks and plugin

| Feature | What it does |
|---|---|
| [Claude Code user-prompt-submit Hook](features--hooks-lifecycle-and-python.md#claude-code-user-prompt-submit-hook) | Shows skill recommendations in Claude Code at prompt time and never blocks the prompt when the advisor is degraded. |
| [Pi Prompt Advisor Extension](features--hooks-lifecycle-and-python.md#pi-prompt-advisor-extension) | Surfaces the advisor brief in Pi at prompt time, in process, without spawning the advisor as a subprocess. |
| [OpenCode Plugin](features--hooks-lifecycle-and-python.md#opencode-plugin) | Wires the advisor into OpenCode at prompt time by spawning the advisor CLI for each call. |
| [Goal OpenCode Plugin](features--hooks-lifecycle-and-python.md#goal-opencode-plugin) | Lets you bind an OpenCode session to a goal and keeps the active goal visible in the system context each turn. |
| [Weak Follow-Up Route-Receipt Guard](features--hooks-lifecycle-and-python.md#weak-follow-up-route-receipt-guard) | Holds back a confidence-floored route when a weak follow-up points to a different skill than the session receipt. |

---

## Python compat

| Feature | What it does |
|---|---|
| [Python CLI Shim (skill_advisor.py)](features--hooks-lifecycle-and-python.md#python-cli-shim-skill_advisorpy) | Keeps old Python callers working by probing the native advisor first and falling back to a local Python scorer. |
| [Python Regression Dataset](features--hooks-lifecycle-and-python.md#python-regression-dataset) | Runs the checked-in P0 regression cases against the Python scorer and exits nonzero on any regression. |
| [Python Bench Runner (skill_advisor_bench.py)](features--hooks-lifecycle-and-python.md#python-bench-runner-skill_advisor_benchpy) | Measures Python shim and native latency against the documented envelope so performance regressions show early. |

---

## Notes

- The advisor vitest suite has 167 tests across 23 files.
- The baseline numbers come from remediation SHA `97a318d83`.
- **Numbering note (gap-05).** The layout skips slot `05--*` between `scorer-fusion` and `cli-surface` on purpose. The gap marks the boundary between the scoring groups 01-04 and the integration groups 06-08.
- Do not renumber the layout, because spec-folder cross-references depend on the gap.

| Group |
| --- |
| [daemon-and-freshness](features--indexing-and-daemon.md#chokidar-narrow-scope-watcher) |
| [auto-indexing](features--indexing-and-daemon.md#metadata-and-label-sanitizers) |
| [lifecycle-routing](features--hooks-lifecycle-and-python.md#derived-lane-only-age-haircut) |
| [scorer-fusion](features--scorer-fusion.md) |
| [cli-surface](features--cli-surface.md#stable-compatindexts-entrypoint) |
| [hooks-and-plugin](features--hooks-lifecycle-and-python.md#claude-code-user-prompt-submit-hook) |
| [python-compat](features--hooks-lifecycle-and-python.md#python-cli-shim-skill_advisorpy) |
