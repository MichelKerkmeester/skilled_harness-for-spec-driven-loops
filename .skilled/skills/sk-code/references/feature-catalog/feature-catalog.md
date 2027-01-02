---
title: "sk-code: Feature Catalog"
description: "Current-state inventory for the sk-code hub, covering its two-axis registry-driven routing, the compiled-routing fast path, the quality gate and its repository config, the rule overrides a repository can set, the sk-code and CI doctors, review reach calibration and the review floor, lens and agent verdict."
last_updated: "2026-12-16"
version: 1.0.25.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "sk-code feature catalog"
  - "sk-code hub capabilities"
  - "two-axis registry routing"
  - "sk-code compiled routing"
  - "sk-code quality gate"
  - "sk-code doctor commands"
  - "two-axis registry-driven routing"
  - "sk-code workflow and surface axis"
  - "mode-registry mode and packet list"
  - "sk-code smart routing"
  - "compiled routing and legacy fallback"
  - "SPECKIT_COMPILED_ROUTING"
  - "compiled route front door"
  - "sk-code compiled routing"
---

# sk-code: Feature Catalog

## Overview

sk-code routes each code prompt to the workflow modes and surface packets that fit it instead of implementing or debugging code itself. The skill advisor sends every code-related prompt to it.

| Category | Features | Details |
|---|---|---|
| [Two-axis mode routing](#two-axis-mode-routing) | 1 | [features--routing.md](features--routing.md) |
| [Compiled routing](#compiled-routing) | 1 | [features--routing.md](features--routing.md) |
| [Quality gate](#quality-gate) | 3 | [features--quality-gate-and-doctor.md](features--quality-gate-and-doctor.md) |
| [Doctor commands](#doctor-commands) | 2 | [features--quality-gate-and-doctor.md](features--quality-gate-and-doctor.md) |
| [Review calibration](#review-calibration) | 4 | [features--review-calibration.md](features--review-calibration.md) |

---

## Two-axis mode routing

| Feature | What it does |
|---|---|
| [Two-Axis Registry-Driven Routing](features--routing.md#two-axis-registry-driven-routing) | Resolves a code prompt to a workflow mode with surface packets or to a surface alone from a declarative registry. |

---

## Compiled routing

| Feature | What it does |
|---|---|
| [Compiled Routing And Legacy Fallback](features--routing.md#compiled-routing-and-legacy-fallback) | Lets the compiled router resolve the mode ahead of registry routing, with a flag that can force the legacy path. |

---

## Quality gate

| Feature | What it does |
|---|---|
| [Codebase-Agnostic Quality Gate](features--quality-gate-and-doctor.md#codebase-agnostic-quality-gate) | One runner prints one machine verdict for a change in any repository, from built-in sensors, a hygiene call, a parse floor and the repository's own checks. |
| [Repository Quality Config](features--quality-gate-and-doctor.md#repository-quality-config) | A committed `repository/quality.json` names a repository's quality checks, and a check starts only from a vouched-for config. |
| [Rule Overrides And Hygiene Policy](features--quality-gate-and-doctor.md#rule-overrides-and-hygiene-policy) | A repository drops or replaces any quality or review rule outside a fixed hard floor, in a Rule overrides section or in `commentHygiene.disableRules`. |

---

## Doctor commands

| Feature | What it does |
|---|---|
| [sk-code Setup And Quality Doctor](features--quality-gate-and-doctor.md#sk-code-setup-and-quality-doctor) | `/doctor:sk-code` runs a read-only nine-leg setup by default, and its quality target shows, checks and once creates the quality config only after approval. |
| [CI Workflow Doctor And Switches](features--quality-gate-and-doctor.md#ci-workflow-doctor-and-switches) | `/doctor:ci` reports every GitHub Actions workflow with its switch state, scaffolds a new workflow and toggles one CI switch after approval. |

---

## Review calibration

| Feature | What it does |
|---|---|
| [Review Reach Calibration](features--review-calibration.md#review-reach-calibration) | Calibrates review severity: a blocking finding must name a real input or caller, and one that cannot is P2 hardening. |
| [Review Floor, Default Lens And Rule Overrides](features--review-calibration.md#review-floor-default-lens-and-rule-overrides) | Keeps a fixed rule floor, a default lens a repository can change and one line that records every rule source. |
| [Review Agent Severity Verdict](features--review-calibration.md#review-agent-severity-verdict) | Decides pass or fail for the @review agent from finding severity alone and keeps its 100-point score advisory. |
| [Single-Pass Review Commands](features--review-calibration.md#single-pass-review-commands) | Runs one read-only design or code review through one agent and saves the report only when a spec folder is named. |
