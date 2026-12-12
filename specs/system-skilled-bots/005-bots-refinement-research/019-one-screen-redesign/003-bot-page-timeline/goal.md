---
title: "Goal: Phase 3: bot-page-timeline"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "bot page timeline goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/003-bot-page-timeline"
    last_updated_at: "2026-12-12T21:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the phase and met every completion criterion"
    next_safe_action: "Merge after 002, then build 004-inline-answer"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-003"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 3: bot-page-timeline

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Tell one bot's whole story on one page: schedule on top, one timeline, composer at the bottom.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | One timeline, newest at the bottom; no sub-tabs. |
| D2 | The card is read-only in this phase; answering moves in 004. |
| D3 | The selection band and the turn band are separate inks. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `cargo test --locked --test chat` prints 0 failed.
- [x] `cargo test --locked --test golden -- golden_chat` prints 0 failed.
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
| Baselines | Done | The baseline on `f5f7317da10`: 141 chat frames, cargo 1354 passed, 0 failed, 1 ignored, vitest 1990 passed |
| Built | Done | `show` read, page order, three components, the renamed bot page screen, 8 new chat frames |
| Gates | Done | cargo 1380 passed, 0 failed, 1 ignored, exit 0 (+26); vitest 1990 passed; fmt and clippy exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Turns from the transcript | Runs and questions come from `show`, turns from the transcript read, so the send paths stay as they were |
| Bands already apart | The selection band and the turn band were two inks before this phase; a test now pins them |
| Fake CLI | The test CLI now answers `show`; without it a pty paste test saw the page's failure line arrive late |
<!-- /ANCHOR:log -->
