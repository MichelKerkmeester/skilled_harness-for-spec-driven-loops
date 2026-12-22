---
title: "Implementation Plan: Phase 1: Software factory loop bots research"
description: "Run /deep:research for ten iterations on the native executor with Sonnet 5.6 at medium effort, one focus per iteration, then synthesize a cited design basis for the four factory loop bots."
trigger_phrases:
  - "research software factory loop bots plan"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: Software factory loop bots research

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript bots runtime, twelve cloned factory repositories and public web pages, all read only |
| **Framework** | The `/deep:research` workflow, single executor `native` (Sonnet 5.6, medium effort) |
| **Storage** | Files under `research/`: state log, ledger, iterations, deltas and the registry |
| **Testing** | No code tests. Each iteration passes `verify-iteration.cjs`, and the orchestrator opens the cited lines the design rests on |

### Overview
This child changes no bots code. It runs ten research iterations with a max-iterations stop policy, one focus per iteration, and synthesizes a loop design per bot, one repo profile, one extension path and a phased build order. The proof is a synthesis whose load-bearing citations the orchestrator opened again.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] Ten iterations recorded and synthesized. Evidence: ten accepted iterations and `research/research.md`
- [x] `validate.sh specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots --strict` prints `RESULT: PASSED`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Single-executor research loop.

### Key Components
- **Workflow**: `deep-research.yaml` runs init, the loop, synthesis and save.
- **Executor**: a native `deep-research` subagent per iteration on Sonnet 5.6 at medium effort, recording state through the append gateway.

### Data Flow
Each iteration reads its rendered prompt pack, writes `research/iterations/iteration-NNN.md` and `research/deltas/iter-NNN.jsonl` and records its state row through `append-mode-event.cjs`. The reducer then refreshes the registry and strategy, and synthesis writes `research/research.md`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup binds the run and writes its config. Implementation runs ten iterations and the synthesis. Verification opens the load-bearing citations again, then validates the packet. Follow the ordered tasks in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

N/A: research only. No test runs, because no code changes.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

The twelve repositories listed under "Software factory references" in `specs/system-skilled-bots/context/repositories/REFERENCE-REPOS.md`, read only and never run, and web access for the vendor and tracker documentation.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

N/A: the run writes only under this child. To discard it, delete `001-research-software-factory-loop-bots/` and its row in the parent phase map.
<!-- /ANCHOR:rollback -->

---
