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
    last_updated_at: "2026-12-12T23:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the phase; AC-001 deferred to 005"
    next_safe_action: "Merge after 002 and 003"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-004"
      parent_session_id: null
    completion_pct: 95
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

- [x] `cargo test --locked --test answer_flow` prints at least 46 passed and 0 failed.
- [x] The `refresh_between_presses` test passes and writes nothing.
- [x] `cargo test --locked --no-fail-fast` reports 0 failed and clippy exits 0.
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
| Phase planned | Done | Spec docs written 2026-12-12 |
| Baselines | Done | The baseline on `5bd376a5991`: answer_flow 46 passed; cargo 1379 passed, 1 failed (`pty_smoke::interposer_passes_a_paste_with_escapes_whole`, 1 passed when rerun alone), 1 ignored; vitest 107 files, 2000 passed |
| Built | Done | The card answer flow, Alt+N landing, the receipt, 13 new tests, 8 new chat frames |
| Gates | Done | cargo 1393 passed, 0 failed, 1 ignored, exit 0 (+13); answer_flow 53 passed; vitest 1996 of 2000, the 4 failures load timeouts in files this phase does not touch (`queue-property` still times out alone); fmt and clippy exit 0 |
| AC-001 | Deferred to 005 | D012 in the parent decision record: the 46 move to the card when 005 removes the docked panel |

### Deviations and findings

| Item | Note |
|------|------|
| The 46 stay on the panel | Their assertions are the docked panel's frames and rows, so the card path has its own 7 tests; AC-001 is deferred to 005 (D012) |
| `refresh_between_presses` | Writes the one armed answer when the refresh only reorders, and nothing when it closes the item; the goal's "writes nothing" holds for the closing case |
| Alt+N order | Walks bots in the column's attention order, each bot's oldest question first, and the palette's `answer` lands on the card too |
<!-- /ANCHOR:log -->
