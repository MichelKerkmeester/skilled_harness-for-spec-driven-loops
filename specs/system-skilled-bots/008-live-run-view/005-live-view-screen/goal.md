---
title: "Goal: Live view screen"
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
    packet_pointer: "system-skilled-bots/008-live-run-view/005-live-view-screen"
    last_updated_at: "2026-12-22T22:07:39Z"
    last_updated_by: "claude-code"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-authoring-2026-12-22"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Live view screen

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let the operator press `Ctrl+T` and read every step of the run of the shown bot, live or afterwards, in any window from 24 columns up.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The app keeps at most 2,000 steps and runs at most one follow child. |
| D2 | An open question goes first and the live view never opens over one. |
| D3 | Step text is drawn as plain text after a second cleaning. |
| D4 | Search, copy and file changes belong to phase 007 and the chat step block to phase 006. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] Tests show that `Ctrl+T` and the `live` menu entry open the view and that closing it restores the draft, caret, chat position and key zone.
- [ ] Golden frames at 24, 32, 40, 60, 80, 100, 120 and 160 columns fit every row and name `Esc` in the footer.
- [ ] Tests show that the view holds when the reader scrolls, follows on `End` and says what a runtime does not share or did not keep.
- [ ] With 2,000 stored steps the speed check reports at most 100 ms for one batch of 10 records plus one redraw at 160x50.
- [ ] Flow tests leave no fake follow child running and the child is gone within 1 second after the view closes.
- [ ] `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings` and `cargo test --locked` for `bots-tui` each exit 0 and the documents name the view and its keys.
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
| Phase work | Done | No row of `acceptance-criteria.md` is open. The operator still tries `Ctrl+T` in the own terminals |

### Deviations and findings

| Item | Note |
|------|------|
| None so far | No deviation is recorded at the time the goal was written |
<!-- /ANCHOR:log -->
