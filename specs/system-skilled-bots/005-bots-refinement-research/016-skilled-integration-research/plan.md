---
title: "Implementation Plan: Phase 16: Skilled integration research"
description: "Run /deep:research for ten iterations on the native executor with Opus at medium effort and stop policy max-iterations, one facet cluster per iteration, then synthesize ranked recommendations with evidence, effort and risk."
trigger_phrases:
  - "skilled integration research plan"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 16: Skilled integration research

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime, a CommonJS CLI and a Rust terminal screen, read only |
| **Framework** | The `/deep:research` workflow, single executor `native` |
| **Storage** | Files under `research/`: state log, iterations, deltas and the registry |
| **Testing** | None run. The research reads code, and the orchestrator re-opens cited lines |

### Overview
This child changes no bots code. It runs ten research iterations with a max-iterations stop policy, one facet cluster per iteration, and synthesizes a ranked recommendation list. The proof is a synthesis whose top rows cite lines the orchestrator re-opened.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] Ten iterations recorded and synthesized
- [x] `validate.sh specs/system-skilled-bots/005-bots-refinement-research/016-skilled-integration-research --strict` prints `RESULT: PASSED`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Single-executor research loop.

### Key Components
- **Workflow**: `deep-research.yaml` runs init, the loop, synthesis and save.
- **Executor**: the native `deep-research` leaf agent on Opus, one fresh agent per iteration.

### Data Flow
The topic names the facets. Each iteration writes `research/iterations/iteration-NNN.md` and its state rows, the reducer refreshes the registry, and synthesis writes `research/research.md`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup binds the run. Implementation runs ten iterations. Verification re-opens the cited code for the top recommendations, then validates the packet. Follow the ordered tasks in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

N/A: research only. No test runs, because no code changes.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

The native agent dispatch in this Claude Code session.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

N/A: the run writes only under this child. To discard it, delete `016-skilled-integration-research/`.
<!-- /ANCHOR:rollback -->

---
