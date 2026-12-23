---
title: "Acceptance Criteria: Phase 5: live-view-screen"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "live view screen acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/005-live-view-screen"
    last_updated_at: "2026-12-23T02:10:36Z"
    last_updated_by: "claude-code"
    recent_action: "Superseded AC-007 and added AC-019"
    next_safe_action: "Run the last gate"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-live-view-screen"
      parent_session_id: null
    completion_pct: 83
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 5: live-view-screen

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `system-skilled-bots/008-live-run-view/005-live-view-screen`
**Level:** 2
**Status:** Draft
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

The `cargo` commands run with `--locked` and the crate's `--manifest-path`, as `tasks.md` says. One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a bot is shown, once with the panel, once with the page and once with a half-typed message holding the keys, When `Ctrl+T` is pressed, or `live` runs from the menu, and then `Esc`, `Ctrl+T` or `Ctrl+C`, Then the view opens and closes, and the draft, caret, chat position and zone are unchanged | Replaced by AC-017. Phase 008 gave `Ctrl+C` another meaning and named the menu entry `steps` | Superseded | ADR-001 | - |
| AC-002 | REQ-002 | Given the sample run with a call and its later result, two parallel calls, an unknown field and an unknown type, When the records are added, Then each call is one step with both parts, and the unknown parts change nothing | `cargo test --lib state::live` and `--lib step_record`. Seen: the 10 tests of `state::live` passed on 2026-12-23 at 01:14, `a_result_joins_its_call` and `the_sample_run_fills_every_part` among them. The 2 tests of `step_record` passed at 00:29 | Met | - | - |
| AC-003 | REQ-003 | Given a fake CLI that stays open and logs its process id, When the view closes, the shown bot changes or the app quits, Then that process is gone within 1 second, and the log never shows two at once. After `end` no child is left | `cargo test --test live child`. Seen: `child_ends_with_the_view_the_bot_and_the_app`, `child_is_gone_after_the_last_record` and `child_outlives_the_view_while_the_bot_works` passed on 2026-12-23 at 01:14. Since phase 006 the child of a bot that works stays after the view closes, because the chat reads it too | Met | - | - |
| AC-004 | REQ-004 | Given a view with more steps than fit, When `Up` is pressed and 14 steps arrive, then `End`, Then the rows stay the same and the status line says `14 new steps`, then the newest step is in view | `cargo test --test live hold`. Seen: `hold_keeps_every_row_while_steps_arrive` and `hold_names_the_picked_step` passed on 2026-12-23 at 01:14. The status line reads `↓ 14 new steps` | Met | - | - |
| AC-005 | REQ-005 | Given the working view, When it is drawn at 24, 32, 40, 60, 80, 100, 120 and 160 columns, at 24x8, in ASCII and in mono, Then each recorded frame fits, names `Esc` and has the bots panel only from 100 columns | `cargo test --test golden` and the new frames in `tests/golden/panels.txt`. Open, waits for the last gate: `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test golden`. Phase 008 changed the frames after the last green run at 00:29. Seen: `every_state_fits_every_size` passed at 01:14 at 24x8 and at every width of this row, in ASCII and in mono | Unmet | - | - |
| AC-006 | REQ-006 | Given an open question, and a view opened while a question waits, When `Ctrl+T` is pressed on the card, or `Alt+N` in the view, Then the card keeps the keys, or the view closes and the card opens. Before that the status line names `Alt+N` at 24 and at 80 columns | Replaced by AC-016. Phase 008 lets `Ctrl+T` open the steps from the card and names `Ctrl+N` | Superseded | ADR-001 | - |
| AC-007 | REQ-007 | Given a step with color codes, an OSC link, U+202E and markdown, When it is drawn, Then no such character is in a cell and the markdown marks are plain characters | Replaced by AC-019. Phase 008 draws thoughts and speech as Markdown | Superseded | ADR-001 | - |
| AC-008 | REQ-008 | Given runs with no shared thinking, a late reporter that is silent, cut output, a `gap`, nothing kept, no `end` and 2,001 steps, When each is drawn, Then the silent run shows `Busy`, `no new step` and the time since its newest record, such as `1m 12s`, the cut output shows `(middle cut, 1,204 lines)` and each other run shows its sentence from `plan.md` section 3 | `cargo test --test live gaps` and `--test golden`. Open, waits for the last gate: `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test golden`. Seen: `gaps_are_named` passed on 2026-12-23 at 01:14. The words for a silent run and a cut output come from phase 008 (section 4.3 of `../008-design-perfection/design/drawings.md`) and replace those of `plan.md` section 3 | Unmet | - | - |
| AC-009 | REQ-009 | Given a failed command with 26 lines and an edit with 10 changed lines, When they are drawn folded at 80 and 40 columns, then `Enter` is pressed, Then the command shows its last 3 lines and a count, the edit shows 4 and 2 changed lines and the picked step opens whole | Replaced by AC-018. Phase 008 folds a failed command to its last line. The rest of the row lives on there | Superseded | ADR-001 | - |
| AC-010 | REQ-010 | Given a CLI without `--follow`, a record with `v` 2 and a reader that breaks while the run works, When the view is open, Then the first says there is no live view yet and is called once, the second asks for a rebuild, the third is called again with `--after` | `cargo test --test live reader`. Seen: `reader_asks_an_old_cli_once`, `reader_of_a_newer_format_asks_for_a_rebuild` and `reader_that_broke_goes_on_after_its_last_record` passed on 2026-12-23 at 01:14. The second call carries `--after 3` | Met | - | - |
| AC-011 | REQ-011 | Given 2,000 steps at 160x50 in a release build, When 10 records are added and one frame is drawn, 200 times, Then the slowest round takes at most 100 ms | `cargo test --release --test live speed_check -- --ignored --nocapture`. Open, waits for one more run by the lead: the drawing of a step changed after the measurement and the ignored test is not part of the last gate. Seen: median 0.49 ms and slowest 4.4 ms of 200 rounds in a release build on 2026-12-23 at 00:31 | Unmet | - | - |
| AC-012 | REQ-012 | Given an open view and a run detail of an older run, When `i` is pressed in the view, and `Ctrl+T` in the run detail, Then the detail of the followed run opens and `Esc` returns to the view. The older run is read with `--run <id>` | `cargo test --test live run_detail`. Seen: `run_detail_opens_over_the_view_and_gives_it_back` and `run_detail_leads_to_the_steps_of_an_older_run` passed on 2026-12-23 at 01:14 | Met | - | - |
| AC-013 | REQ-013 | Given an open view at 80 columns with the mouse on, When the operator clicks, drags and turns the wheel over the hidden page, Then only the steps scroll, and no bot, draft or selection changes | `cargo test --test live mouse`. Seen: `mouse_moves_only_the_steps` passed on 2026-12-23 at 01:14 | Met | - | - |
| AC-014 | REQ-014 | Given a finished run in view, When a page read names a new working run, Then a following view reads the new run, and a held view stays and says a new run started until `End` | `cargo test --test live new_run`. Seen: `new_run_is_named_while_the_view_is_held` passed on 2026-12-23 at 01:14 | Met | - | - |
| AC-015 | REQ-015 | Given the finished code, When the documents are read, Then `DESIGN.md`, `terminal-screen.md`, the README files and the help panel name the view and its keys | `cargo test --test design_md`, `tests/golden/keys.txt` and T032 to T035. Open. `DESIGN.md`, `terminal-screen.md`, the crate README and nine folder READMEs name the view (T033 to T035). `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test design_md` waits for the last gate, since `DESIGN.md` changed after its last run | Unmet | - | - |
| AC-016 | REQ-006 | Given a question that opens over the view and a view opened while a question waits, When `Ctrl+T` is pressed on the card and pressed again, or `Ctrl+N` in the view, Then the question closes the view, `Ctrl+T` opens the steps and leads back to the same card and `Ctrl+N` closes the view and opens the card. From 24 to 120 columns the view of the run that asked names `Ctrl+N` in its footer and the question of another bot is named once as `1 needs you`. `Alt+N` still works and is named nowhere | `cargo test --test live question` and `--lib question_closes_the_view` (T027, T028). Seen: `question_goes_before_the_view` and `question_that_waits_is_named_at_every_width` passed on 2026-12-23 at 01:14. `question_closes_the_view` and `ctrl_t_opens_the_live_view_only_where_nothing_goes_before_it` are in the library run of T028 of phase 008, 827 passed and 0 failed | Met | - | - |
| AC-017 | REQ-001 | Given a bot is shown, once with the panel, once with the page and once with a half-typed message holding the keys, When `Ctrl+T` is pressed, or `steps` runs from the menu and then `Esc` or `Ctrl+T`, Then the view opens and closes and the draft, caret, chat position and zone are unchanged. When `Ctrl+C` is pressed while the run works, Then the app asks if it must stop: `Enter` stops the run, `Esc` keeps it and on the page a second `Ctrl+C` leaves the app while the run goes on. In a view whose run is over `Ctrl+C` closes the view | `cargo test --test live open_and_close`, `--test card_opens ctrl_c` and `--lib stop_question` (T027, T028). Seen: `open_and_close_gives_the_frame_back` and `open_and_close_keeps_the_place_in_the_chat` passed on 2026-12-23 at 01:14. `ctrl_c_asks_before_it_stops` and `ctrl_c_twice_leaves_and_a_letter_writes_on` are in the run of `--test card_opens` in T028 of phase 008, 17 passed. `open_and_close_through_the_menu`, `stop_question_takes_enter_and_esc_alone` and `the_live_view_binds_its_own_keys` are in its library run, 827 passed and 0 failed | Met | - | - |
| AC-018 | REQ-009 | Given a failed command with 26 lines and an edit with 10 changed lines, When they are drawn folded at 80 and 40 columns, then `Enter` is pressed, Then the command shows its last line that is not blank and `25 more lines`, the edit shows 4 and 2 changed lines and a count and the picked step opens whole. A second `Enter` folds it again | `cargo test --lib layout::live` and `--test live fold` (T013, T028). Seen: `fold_shows_the_news_and_enter_the_whole_step` and `a_failed_command_folds_to_its_last_lines` passed on 2026-12-23 at 01:14 | Met | - | - |
| AC-019 | REQ-007 | Given a step with color codes, an OSC link, U+202E and Markdown, When it is drawn, Then no such character is in a cell. A thought and speech are drawn as Markdown with a link as plain words beside its address. Tool output, titles and changed lines keep their marks as plain characters | `cargo test --test gallery`, `--test live gaps` and `--lib step_lines`. Seen: `gaps_hold_no_hostile_text` passed on 2026-12-23 at 01:14 with bold text, a link, an escape code and U+202E in speech. `step_lines_hold_hostile_text` and `step_lines_bar_a_thought` passed at 03:02 in the library run, 818 passed and 0 failed. `--test gallery` printed 5 passed and 0 failed at 03:03. That tool output keeps its Markdown marks was read in `src/layout/live.rs`, where only a thought and speech go through `md_rows` | Met | - | - |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

The code is built. AC-005, AC-008 and AC-015 wait for the last gate and AC-011 for one more measurement. What phase 008 changed on purpose stands in ADR-001 of `decision-record.md`. The recorded frames stand at 24, 32, 40, 60, 80, 100, 120 and 160 columns in `tests/golden/panels.txt`. The speed check printed a median of 0.49 ms and a slowest round of 4.4 ms.
<!-- /ANCHOR:closure -->
