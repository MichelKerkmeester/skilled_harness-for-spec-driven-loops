---
title: "Goal: Phase 2: questions-and-permissions"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "questions and permissions goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/002-questions-and-permissions"
    last_updated_at: "2026-12-29T23:09:18Z"
    last_updated_by: "claude-code"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "002-questions-and-permissions"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 2: questions-and-permissions

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The six question and permission screens stand in the real bots terminal app as the approved proposals draw them, with every safety step of an answer kept.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | `scratch/proposals/` is the design. Where a proposal and a safety rule of `scratch/RULES.md` disagree, the safety rule wins. |
| D2 | Nothing is chosen on open and every answer takes two steps: choose, then send. The minimum wait before Enter sends stays. |
| D3 | The checks that refuse a yes for a cut, masked, expired or changed command keep their tests with unchanged assertions. A permission shows its whole command, its place and its expiry at 120 by 40 and 80 by 24 and when the command is long. |
| D4 | Tabs say Question 1 to Question 8 and Send. Send opens only when every required question holds an answer. No new runtime field is added. |
| D5 | Phase 001 owns the shared transcript look. This phase adds only the tool row `● Ask ...` and the waiting line `✻ Waiting for your answer (asked HH:MM)`. |
| D6 | The option descriptions stand under each option at 120 columns and beside the option at 80 columns. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` exits 0 with no failed test.
- [x] The tests `a_masked_command_gets_no_yes`, `a_command_that_came_in_part_gets_no_yes`, `a_changed_command_takes_the_choice_away` and `too_late_keeps_the_words` pass with unchanged assertions in `.skilled/skills/system-skilled-bots/app/tests/answer_flow/lock.rs`, `card_frames.rs` and `answer_flow/refusal.rs`.
- [x] `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/002-questions-and-permissions/acceptance-criteria.md` prints nothing.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/002-questions-and-permissions --strict --quiet` prints `RESULT: PASSED`.
- [x] The six screen tests and the tab, Send gate, Esc, `Something else` and ask row tests stand in `.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs`, `answer_flow/batch.rs`, `answer_flow/typing.rs` and `answer_sizes.rs` and pass in the one suite run.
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
| Spec packet written | Done | `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md` and `goal.md` authored on 2026-12-29 |
| Built and landed | Done | On main as 03833c97562, 2163 passed, 0 failed |

### Deviations and findings

| Item | Note |
|------|------|
| Shift+Tab cannot move back | `src/event.rs:377` maps both `KeyCode::Tab` and `KeyCode::BackTab` to `Key::Tab`. Shift+Tab therefore moves forward today. The proposal draws arrows at both ends of the tabs, so the lead chose that left, right and Shift+Tab move between them. `Alt+[` at `src/keys/overlay.rs:370` stays. |
| The current review needs two Enter presses | `src/state/card.rs:2133` returns `Enter::ChooseSubmit` first and sends only on the second Enter. Proposal `scratch/proposals/ask-many-send-120.mk` says `Enter to send`. The spec treats opening the Send tab as the send step so one Enter on Send sends and nothing sends on the way there. `src/state/card.rs` must change. |
| Current labels are not Question N and Send | `src/state/card.rs:1153` calls `tab_name` from `src/model.rs:1288` for the first three words. `src/state/card.rs:1162` hardcodes `Submit`. `src/layout/overlay/question_screen.rs:202` and `src/layout/overlay/card.rs:2078` hardcode `Submit answers`. The phase changes these labels to Question 1 to Question 8 and Send with no new runtime field. |
| New marks are not in the glyph sheet | The glyph list at `src/style/sheet.rs:226` has `●`, `✓` and `→` but no `■`, `□`, `←`, `‹` or `›`. The phase adds them with ASCII stand-ins. The waiting star `✻` stands in the star frames at `src/style/sheet.rs:266` with ASCII `*` and is drawn through the look. |
| Expired questions fold into one group | `src/state/timeline.rs:401` pushes `PageItem::Expired` and `src/components/timeline_event.rs:601` draws one folded group line. The waiting line therefore cannot stay per expired question. After expiry the waiting line goes and the expired row or group stands. |
| The time of the ask is available | `src/model.rs:274` holds `InboxItem.at`, so the waiting line `(asked HH:MM)` needs no new runtime field. |
| Tighter question box | On 2026-12-30 the operator asked for less space between the title, the question and the answers. The six question and permission proposals are redrawn: no blank row under the title, and none between a question and its answers. A batch keeps one under its tabs and a permission keeps those around its command, which are the lead's choice |
<!-- /ANCHOR:log -->
