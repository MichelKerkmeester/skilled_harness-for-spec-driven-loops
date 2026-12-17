---
title: "Implementation Plan: Phase 25: hapimatic-core research"
description: "Run /deep:research on cli-codex with gpt-6.3-astra at medium effort until codex reports a usage limit or the loop converges, one focus per iteration, then synthesize recommendations for system-skilled-bots that each carry a gap, evidence in both repositories and a decision-record check."
trigger_phrases:
  - "hapimatic core research plan"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 25: hapimatic-core research

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript bots runtime and the TypeScript hapimatic-core clone, both read only |
| **Framework** | The `/deep:research` workflow, single executor `cli-codex` (`gpt-6.3-astra`, medium effort, fast tier, workspace-write sandbox) |
| **Storage** | Files under `research/`: state log, ledger, iterations, deltas and the registry |
| **Testing** | None run. Each iteration passes `verify-iteration.cjs`, and the orchestrator re-opens load-bearing cited lines |

### Overview
This child changes no bots code. It runs research iterations with no fixed count until codex reports a usage or rate limit, or the convergence rule stops the loop, and synthesizes recommendations that meet the bar in `spec.md` REQ-002. The proof is a synthesis whose load-bearing citations the orchestrator re-opened.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] Iterations recorded until a stop condition and synthesized
- [x] `validate.sh specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research --strict` prints `RESULT: PASSED`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Single-executor research loop.

### Key Components
- **Workflow**: `deep-research.yaml` runs init, the loop, synthesis and save.
- **Executor**: one `codex exec` per iteration through `dispatch-iteration.cjs`, which adds the child-dispatch preamble and the `deep-research` persona and records INTENT and COMPLETION receipts.
- **Stop**: a `dispatch_failure` row carrying `executorUnavailable` (a usage, credit or rate limit marker) ends the loop without a redispatch.

### Data Flow
Each iteration reads its rendered prompt pack, reads the hapimatic-core clone and the bots code, writes `research/iterations/iteration-NNN.md` and `research/deltas/iter-NNN.jsonl`, and records its state row through `append-mode-event.cjs`. The reducer refreshes the registry and strategy, and synthesis writes `research/research.md`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup binds the run, clones the subject read-only and writes the config. Implementation runs iterations until a stop condition. Verification re-opens load-bearing cited code, then validates the packet. Follow the ordered tasks in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

N/A: research only. No test runs, because no code changes.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

The public repository `SolidPD/hapimatic-core` at commit `dea4b466f670e2bb331ac9f84fa4b2609753d592`, cloned under the session temp folder; the codex CLI logged in through ChatGPT; and the prior research and decision records under `../023-omega-research`, `../021-messaging-channels-build`, `../022-cloud-hosting-build` and `../024-omega-recs-build`.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

N/A: the run writes only under this child and the parent phase map row. To discard it, delete `025-hapimatic-core-research/` and the two rows for it in `../spec.md` and `../graph-metadata.json`.
<!-- /ANCHOR:rollback -->

---
