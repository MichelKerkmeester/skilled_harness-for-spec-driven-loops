---
title: "Implementation Plan: Phase 1: wave 1 expansive review of work since 2026-12-17"
description: "Expansive fan-out review of every phase built on main from 2026-12-17, four mistral-5-flash lineages over eight grouped nodes, steered by the orchestrator."
trigger_phrases:
  - "review wave 1 expansive review plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: wave 1 expansive review of work since 2026-12-17

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js deep-loop runtime driving `vibe 3.2.4` print-mode lineages |
| **Framework** | `/deep:review` fan-out (`fanout-run.cjs`, `fanout-merge.cjs`) |
| **Storage** | Per-lineage review packets under `review/lineages/` |
| **Testing** | Orchestrator re-reads every cited file:line; one drift-guard vitest file run |

### Overview
Eight grouped questions cover every in-scope phase. Four `cli-mistral-vibe` lineages on `mistral-5-flash` review two nodes each across the four dimensions. The orchestrator reads each iteration, confirms findings at their lines and steers through `steer.md`.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Review target and seeded frontier nodes written to `review/frontier-seed.json`
- [x] Scope file of in-range changed files written to `review/fanout-review-scope.txt`
- [x] `vibe --version` prints `vibe 3.2.4` and both pool homes hold `oidc_tokens.json`

### Definition of Done
- [x] Every lineage settles and `fanout-merge.cjs` prints a merged registry
- [x] Every kept finding is confirmed at its cited line in `../review-synthesis.md`
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Steered fan-out review

### Key Components
- **`frontier-admit.cjs seed`**: turns the orchestrator's grouped questions into depth-1 nodes that the runner deals round-robin to lineages
- **`fanout-run.cjs`**: starts one `cli-mistral-vibe` lineage per node share on the pooled accounts and settles them
- **`steer.md` in each lineage**: the lead's channel, read by a lineage before each iteration

### Data Flow
Seed nodes, then lineages write iterations, then the orchestrator reads each iteration, confirms or drops each finding, and steers the next target through `steer.md` or the next wave.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`: setup seeds and configures the run, implementation spawns and steers it, verification merges and confirms findings.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Each finding is checked by opening its cited file and line. The one runnable claim (the drift guard) was checked with `npx vitest run tests/env-reference-drift.vitest.ts`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

`vibe 3.2.4`, the `vibe-a` and `vibe-b` pool homes and the deep-loop runtime scripts. No package was installed.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

The run writes only inside this phase folder, which is gitignored. Removing `review/` undoes it.
<!-- /ANCHOR:rollback -->
