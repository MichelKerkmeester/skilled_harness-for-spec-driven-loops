---
title: "Goal: Phase 4: runner-signal-handler"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "runner signal handler goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/004-runner-signal-handler"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-004"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 4: runner-signal-handler

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Record a run ended by SIGTERM or SIGHUP as runner-killed at once, with its executor group ended and its lease released.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The handler lives only for the life of one run. |
| D2 | A runner-killed run is quarantined, never retried. |
| D3 | Job files keep their kill settings; the handler alone fixes the record. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npx vitest run --no-coverage tests/runner-kill.vitest.ts` prints 0 failed with line 89 expecting runner-killed.
- [ ] `npx vitest run --no-coverage tests/runner-kill.vitest.ts -t group` prints 0 failed with no child group process alive after the grace.
- [ ] `npx vitest run --no-coverage tests/request-queue.vitest.ts -t routeOutcome` prints 0 failed with runner-killed routed to quarantine.
- [ ] `npx vitest run --no-coverage` in the bots runtime prints 0 failed.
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
| Phase planned | Done | Spec docs written 2026-12-12 on `5bd376a5991`; nothing built yet |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | The phase has not started |
<!-- /ANCHOR:log -->
