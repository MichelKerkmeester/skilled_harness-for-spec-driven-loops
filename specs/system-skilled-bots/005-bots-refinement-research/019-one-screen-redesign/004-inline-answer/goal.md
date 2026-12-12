---
title: "Goal: Phase 4: inline-answer"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "inline answer goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/004-inline-answer"
    last_updated_at: "2026-12-12T18:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-004"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 4: inline-answer

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Answer a bot's question where it is read, with two deliberate presses and a receipt.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | First Enter arms the least-granting answer, never a standing grant; the second Enter sends. |
| D2 | Arming is keyed on item id, so a refresh between the presses cannot answer another item. |
| D3 | All 46 answer_flow tests stay green; only their open trigger changes. |
| D4 | Alt+N jumps to the next bot that needs you and lands on its card. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `cargo test --locked --test answer_flow` prints at least 46 passed and 0 failed.
- [ ] The `refresh_between_presses` test passes and writes nothing.
- [ ] `cargo test --locked --no-fail-fast` reports 0 failed and clippy exits 0.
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
| Phase planned | Done | Spec docs written 2026-12-12; nothing built yet |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | The phase has not started |
<!-- /ANCHOR:log -->
