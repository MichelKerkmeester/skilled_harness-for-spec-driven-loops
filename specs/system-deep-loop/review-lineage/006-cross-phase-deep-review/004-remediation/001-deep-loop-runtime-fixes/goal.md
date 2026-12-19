---
title: "Goal: Deep-loop runtime fixes"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/review-lineage/006-cross-phase-deep-review/004-remediation/001-deep-loop-runtime-fixes"
    last_updated_at: "2026-12-19T09:00:00Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "fcdbedce-dc30-4c9d-afe9-38ea54b4993c"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Deep-loop runtime fixes

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Fix the deep-loop runtime findings P1-1, P1-2 and P2-1 to P2-5 in `.skilled/skills/system-deep-loop/runtime/scripts/`, so pooled Vibe sign-in, failover, the lineage ledger and spec roots behave as the review expected.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Only `.skilled/skills/system-deep-loop/runtime/scripts/` and its tests change. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] Every row of this phase's `acceptance-criteria.md`, AC-001 to AC-007, reads `Met`.
- [ ] The six deep-loop suites plus `vibe-account-home.vitest.ts` print `Test Files  7 passed` with no failure.
- [ ] `validate.sh --strict` on this phase prints `RESULT: PASSED`.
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
| Phase fixes | Done | Committed and stamped; 331 tests passed; `RESULT: PASSED` |

### Deviations and findings

| Item | Note |
|------|------|
| None | No deviation from the directive |
<!-- /ANCHOR:log -->
