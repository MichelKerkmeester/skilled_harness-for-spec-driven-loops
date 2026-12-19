---
title: "Goal: Handover and doc drift fixes"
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
    packet_pointer: "system-deep-loop/review-lineage/006-cross-phase-deep-review/004-remediation/004-handover-and-doc-drift-fixes"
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
# Goal: Handover and doc drift fixes

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Fix the session-handover finding P2-14 and the doc-drift findings P1-6 and P2-15 to P2-19, so a nudge never becomes the stored operator instruction and every doc in scope describes the screen and code as they are.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The `[session-handover]` tag lives once in `relaunch-core.cjs`, and `nudge.cjs` reads it from there. |
| D2 | `Chat pane` stays in the playbook, because the conversation pane still exists. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] Every row of this phase's `acceptance-criteria.md`, AC-001 to AC-004, reads `Met`.
- [ ] `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` prints `tests 191` and `fail 0`.
- [ ] `rg -n "\b(Chat|Inbox|Activity|Routines) (tab|tabs)\b|Activity pane" manual-testing-playbook.md conversations bot-identity`, run from `.skilled/skills/system-skilled-bots/manual-testing-playbook`, prints nothing.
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
| Phase fixes | In Progress | Fixes landed; 191 passed; inventory empty; review running |

### Deviations and findings

| Item | Note |
|------|------|
| None | No deviation from the directive |
<!-- /ANCHOR:log -->
