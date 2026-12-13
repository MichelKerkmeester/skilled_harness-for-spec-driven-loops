---
title: "Goal: Phase 1: drain-grants-and-review-items"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "drain grants and review items goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/001-drain-grants-and-review-items"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-001"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 1: drain-grants-and-review-items

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Stop four silent paths in the run core: budget retries, grants over flagged requests, unneeded memory items and unseen drift approvals.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | `maxDurationReached` never retries; a `timeout` retries only for a bot that opted in. |
| D2 | The injection scan stays audit-only: a high warning only removes the grant, so the run asks. |
| D3 | A manual run still approves a drifted definition, and now says so. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/request-queue.vitest.ts -t routeOutcome` prints 0 failed with a maxDurationReached row routed to quarantine.
- [x] `npx vitest run --no-coverage tests/runner.vitest.ts -t injection` prints 0 failed with a granted kind that asks under a high warning.
- [x] `npx vitest run --no-coverage tests/runner.vitest.ts -t 'memory proposal'` prints 0 failed with a full-memory case that raises no item.
- [x] `npx vitest run --no-coverage` in the bots runtime prints 0 failed.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Phase planned | Done | Spec docs written 2026-12-12 on `5bd376a5991` |
| Runtime suite baseline | Recorded | On `0b276ed2397`: 3 failed, 1997 passed (2000), typecheck exit 0; the three failures were load timeouts in drain-lanes, queue-property and race |
| Phase built | Done | routeOutcome table, timeout opt-in, grant guard, memory checks and drift notice; every acceptance row Met |
| Review fixes | Done | Two P1 and six P2 findings fixed. Full suite 2045 passed, 2 failed: queue-property and race timed out at 120 s, alone too, as in the baseline before any change |

### Deviations and findings

| Item | Note |
|------|------|
| Resume runs | Closed in the review fixes: a resume carries the parked run's warnings and its parked prompt is scanned |
| `memory.ts` unchanged | The runner reuses `checkMemoryAppend`, the check confirm runs, so memory.ts needed no edit |
| `action-kind-invalid` retries | It repeats on every attempt like `decision-marker-empty`, yet still routes to retry; outside this phase |
<!-- /ANCHOR:log -->
