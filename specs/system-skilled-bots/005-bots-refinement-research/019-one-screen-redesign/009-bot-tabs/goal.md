---
title: "Goal: Phase 9: bot-tabs"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "bot tabs goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/009-bot-tabs"
    last_updated_at: "2026-12-16T05:57:59Z"
    last_updated_by: "deepseek-v4.1-flash"
    recent_action: "Built the bot tabs, rewrote the removed-line tests and re-recorded the frames"
    next_safe_action: "Merge into the redesign branch; sibling 008 retakes the pictures"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/tabs.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/tabs.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/tabs.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/tests/render_keys.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/tests/pty_smoke.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-009"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 9: bot-tabs

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Show each fact about a bot once by opening bots as tabs above a right column that holds only the active bot's conversation.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Picking a bot opens it as a tab or focuses its open tab; a tab shows only a state glyph, the name and a close mark, and the active one is reverse video. |
| D2 | Ctrl+Left and Ctrl+Right switch tabs and wrap; Ctrl+W closes the active tab outside text entry and deletes a word while typing. Tab still moves focus between the bots panel and the page. |
| D3 | The top-bar counts, page status header, separate ask line, Alt+N answer line and composer bot label are removed; the question shows once as a numbered card at the bottom of the conversation. |
| D4 | Only the open bot's panel row drops its subtitle. |
| D5 | No tab limit; overflow windows whole tabs around the active one. A successful board read that omits a bot closes its tab. Tabs do not survive a restart. |
| D6 | The `b` picker goes; conversations move to Ctrl+P, a first visit with no startup bot asks, and the palette has no per-bot open entry. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `cargo test --locked --test panes -- tabs` prints 0 failed. Observed 2026-12-16: 12 passed, 0 failed, exit 0.
- [x] `cargo test --locked --test render_keys -- tabs` prints 0 failed. Observed 2026-12-16: 4 passed, 0 failed, exit 0.
- [x] `cargo test --locked --no-fail-fast` reports 0 failed and `cargo clippy --locked --all-targets -- -D warnings` exits 0. Observed 2026-12-16: cargo test 1183 passed, 0 failed, exit 0; clippy exit 0; `cargo fmt --check` exit 0.
- [x] Every name in the removed-line assertion inventory below is rewritten or its removal is justified. Observed 2026-12-16: the before list has 109 hits in 76 file/function groups; 32 tests rewritten, 21 tests kept unchanged because the hit is notification or placeholder wording, one test removed with its removed count surface and justified below, and three removed helpers named below.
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
| Phase planned | Done | Spec docs written 2026-12-13 from the operator decisions and `scratch/mockups/` |
| Baseline | Done | Integration head `1d6dc8f80c8`, crate exported from that commit: `cargo test --locked --no-fail-fast` 1156 passed, 0 failed, exit 0 (checked on 2026-12-16; the sibling `THIRD-PARTY-NOTICES.md` the notices test reads was included) |
| Built | Done | Final crate gates on 2026-12-16: `cargo fmt --check` exit 0; `cargo clippy --locked --all-targets -- -D warnings` exit 0; `cargo test --locked --no-fail-fast` 1183 passed, 0 failed, exit 0 (delta: +27 tests). Filtered evidence is in `tasks.md` and `acceptance-criteria.md` |
| Frames | Done | `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` exit 0; `BOTS_GOLDEN_WRITE=1 cargo test --locked --test golden` exit 0; plain `cargo test --locked --test golden` 8 passed, 0 failed, exit 0; the desktop and 80x24 mockups and the re-recorded frames were read by eye |

### Removed-line assertion inventory

The before list is every hit of the T001 command on the integration head `1d6dc8f80c8`, before any edit:

```text
$ rg -n 'need you|asks: |Alt\+N|Message [A-Za-z]|top edge names the bot|page_title_line' $C/src $C/tests --glob '*.rs'
src/app.rs:605: let text = format!("bots: {bot} asks: {}{more}", first_words(question));
src/cli/mod.rs:661: Some("This run waits on you: Alt+N opens the next waiting item.".to_string())
src/cli/write.rs:429: const WAITING_SENTENCE: &str = "This run waits on you: Alt+N opens the next waiting item.";
src/components/composer.rs:460: /// The frame's top edge names the bot alone under the Nerd Font too, so no icon a face draws
src/components/composer.rs:417: "the top edge names the bot and counts the rows above"
src/components/composer.rs:497: "  ❯   Message hello"
src/components/header.rs:5: //! The header line: the brand, how many bots need you, work and failed, and the read age or a
src/components/header.rs:421: /// with no failed run, so the header counts two that need you and one at work.
src/components/header.rs:262: format!("{} {needs} need you", look.glyph(|glyphs| glyphs.needs_you)),
src/components/header.rs:456: " bots  ? 2 need you · ◐ 1 working{}read 12s ago ",
src/components/header.rs:537: assert_eq!(row, " bots  ? 2 need you · ◐ ");
src/components/header.rs:550: assert!(row.starts_with(" bots  ? 2 need you"), "{row:?}");
src/components/palette_panel.rs:371: assert_eq!(bold_columns("nw", "Alt+N next waiting"), vec![6, 11]);
src/components/question_card.rs:296: assert!(drawn[2].ends_with("Alt+N \u{2192} answer"), "{drawn:?}");
src/components/question_card.rs:434: "  ✓ Approved once · next: digest asks Which channel? · Alt+N"
src/components/sidebar.rs:1054: assert_eq!(second, "    ! 2 need you");
src/components/sidebar.rs:1060: assert_eq!(second, "    ! 2 need you");
src/components/sidebar.rs:113: format!("{} need you", open.len())
src/components/sidebar.rs:267: /// The mark a bot's line carries for what it asks: its state glyph in the state's own ink, or the
src/components/sidebar.rs:579: pub fn page_title_line(state: &State, look: &Look, bot: &str, width: usize) -> Line<'static> {
src/components/status_line.rs:438: assert!(!row.contains("need you"), "the failure takes the row alone");
src/keys/chat.rs:457: label: "Alt+N next waiting",
src/keys/overlay.rs:390: label: "Alt+N next waiting",
src/keys/shell.rs:384: label: "Alt+N next waiting",
src/keys/tests.rs:263: "Alt+N next waiting",
src/keys/tests.rs:270: palette_action("Alt+N next waiting", &[Context::Main], &cond),
src/keys/tests.rs:246: ["Ctrl+C exit", "Ctrl+D exit", "Alt+N next waiting"]
src/keys/tests.rs:250: ["Ctrl+C exit", "Ctrl+D exit", "Alt+N next waiting"]
src/keys/tests.rs:756: "Alt+N next waiting",
src/screens/bot_page.rs:1181: "? hello asks: Ship the release? · Alt+N → answer"
src/screens/bot_page.rs:1289: "? hello asks: Ship the release? · Alt+N → answer"
src/screens/bot_page.rs:179: "{} asks: {}",
src/screens/bot_page.rs:699: crate::components::sidebar::page_title_line(state, look, &bot.0, width)
src/screens/bot_page.rs:1219: Some("? hello asks: Ship the release? · Alt+N → answer".to_string()),
src/screens/bot_page.rs:1225: Some("? hello asks: Ship the release? · Alt+N → answer".to_string())
src/screens/bot_page.rs:916: assert!(title.ends_with("Alt+N next waiting"), "{title:?}");
src/state/chat.rs:125: pub asks: Vec<ChatQueued>,
src/state/palette.rs:540: /// A word may be passed over, so `nw` finds `Alt+N next waiting`. The leftmost word that fits each
src/state/palette.rs:268: (PanelFilter::Needs, "list only the bots that need you"),
tests/answer_flow/card.rs:216: /// shown, so the selection follows it out of the group of bots that need you.
tests/chat.rs:728: .find_map(|(y, text)| text.find("\u{276f}   Message hello").map(|at| (y, at)))
tests/chat.rs:741: assert!(!row.contains("Message hello"), "{row}");
tests/chat.rs:757: assert!(!row.contains("Message hello"), "{row}");
tests/chat.rs:376: above.contains("asks:") && above.contains("Alt+N"),
tests/chat.rs:392: drawn[0].contains("? 2 need you"),
tests/chat/flow.rs:159: text: "This run waits on you: Alt+N opens the next waiting item.".to_string(),
tests/chat/flow.rs:313: bar.starts_with(" bots  ? 2 need you") && bar.trim_end().ends_with("read 0s ago"),
tests/chat/flow.rs:331: bar.starts_with(" bots  ? 2 need you") && bar.trim_end().ends_with("read 0s ago"),
tests/chat/identity.rs:722: assert!(drawn.contains("helper asks: Ship the release?"), "{drawn}");
tests/chat/timeline.rs:258: title.contains("Alt+N next waiting") && !title.contains('\u{2026}'),
tests/end_to_end.rs:481: text.contains("\x1b]9;bots: pb-ask asks: Ship the release notes now?\x07"),
tests/end_to_end.rs:419: "\x1b]9;bots: digest asks: Send the weekly digest to the whole team now?\x07"
tests/end_to_end.rs:566: written(&bytes).contains("\x1b]99;;bots: hello asks: Ship it?\x1b\\"),
tests/end_to_end.rs:310: written(&bytes).contains("\x1b]9;bots: hello asks: Ship it?\x07"),
tests/end_to_end.rs:333: assert!(written(&bytes).contains("\x1b]9;bots: hello asks: Ship it? (+1 more)\x07"));
tests/end_to_end.rs:355: written(&bytes).contains("\x1bPtmux;\x1b\x1b]9;bots: hello asks: Ship it?\x07\x1b\\"),
tests/end_to_end.rs:367: written(&bytes).contains("\x1bPtmux;\x1b\x1b]9;bots: hello asks: Ship it?\x07\x1b\\\x07"),
tests/gallery/frame.rs:103: " \u{b7} 2 need you",
tests/panes.rs:476: assert!(top.starts_with(" bots  ? 2 need you"), "{top:?}");
tests/pty_smoke.rs:3271: wait_screen(&session.output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:1252: wait_screen(&output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:1253: // Alt+N, sent as Esc then the letter, puts the waiting question in front of the reader as the
tests/pty_smoke.rs:3157: |rows| row_holds(rows, TOP_ROW, "need you") && holds(rows, "Bots 4"),
tests/pty_smoke.rs:2592: let rows = wait_screen(&session.output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:2387: wait_screen(&session.output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:2402: wait_screen(&plain.output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:448: /// Alt+N puts its card in front of the reader and Esc leaves the card on hello's page. Each press
tests/pty_smoke.rs:2339: wait_screen(&session.output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:2343: wait_screen(&session.output, "Message hello", Duration::from_secs(10));
tests/pty_smoke.rs:1130: wait_screen(&session.output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:1153: "need you",
tests/pty_smoke.rs:1381: // landed with one item held back. The Activity title also says `need you`, but it counts
tests/pty_smoke.rs:1384: let notice_text = format!("? {held} need you");
tests/pty_smoke.rs:1390: let tail = wait_bytes(&session.output, offset, b" asks: ", Duration::from_secs(15));
tests/pty_smoke.rs:2870: wait_screen(&session.output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:2874: wait_screen(&session.output, "Message hello", Duration::from_secs(10));
tests/pty_smoke.rs:2625: wait_screen(&session.output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:2629: wait_screen(&session.output, "Message hello", Duration::from_secs(10));
tests/pty_smoke.rs:2240: wait_screen(&session.output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:2244: wait_screen(&session.output, "Message hello", Duration::from_secs(10));
tests/pty_smoke.rs:3107: wait_screen(&session.output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:3111: wait_screen(&session.output, "Message hello", Duration::from_secs(10));
tests/pty_smoke.rs:3007: wait_screen(&session.output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:3011: wait_screen(&session.output, "Message hello", Duration::from_secs(10));
tests/pty_smoke.rs:2707: wait_screen(&session.output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:2761: wait_screen(&plain.output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:2780: (b"", "need you"),
tests/pty_smoke.rs:1312: wait_screen(&session.output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:1549: wait_screen(&session.output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:1555: wait_screen(&session.output, "Message hello", Duration::from_secs(10));
tests/pty_smoke.rs:1501: wait_screen(&session.output, "need you", Duration::from_secs(15));
tests/pty_smoke.rs:1933: |rows| row_holds(rows, BAR_ROW, "Enter type") && row_holds(rows, TOP_ROW, "need you"),
tests/pty_smoke.rs:2039: // Alt+N, sent as Esc then the letter, puts the next waiting question in front of the reader as
tests/pty_smoke.rs:2048: "the card after Alt+N",
tests/pty_smoke.rs:2084: // Enter opens the message box, which the page words with `Message hello` once a line is being
tests/pty_smoke.rs:2095: |rows| holds(rows, "Message hello"),
tests/pty_smoke.rs:2125: |rows| holds(rows, "Message hello") && !holds(rows, "❯ h"),
tests/pty_smoke.rs:417: |rows| row_holds(rows, TOP_ROW, "need you"),
tests/render_keys.rs:4069: "{cols}x{rows}: Alt+N opened no card"
tests/render_keys.rs:4010: .any(|row| row.contains("asks: ") && row.contains(CLEAN_QUESTION)),
tests/render_keys.rs:4028: "{cols}x{rows}: Alt+N opened no card"
tests/render_keys.rs:977: "Alt+N next waiting",
tests/render_keys.rs:3429: "Alt+N next waiting"
tests/render_keys.rs:3434: assert!(bots_tui::state::initials_at("Alt+N next waiting", "nw").is_some());
tests/render_keys.rs:3436: bots_tui::state::initials_at("Alt+N next waiting", "nx"),
tests/render_keys.rs:2949: assert!(text.contains("Message hello"), "{cols}x{rows}:\n{text}");
tests/render_keys.rs:2980: text.contains("Message hello"),
tests/render_keys.rs:1679: "Alt+N next waiting",
tests/render_keys.rs:3585: /// Alt+N selects the next bot that needs you in the column's rank order, shows its page and puts
```

That is 109 hits in 76 file/function groups: 54 test functions, 17 helpers and 5 source/file-level doc lines. At close the after list holds 77 hits: every remaining hit is OSC notification wording (`asks: `), the composer placeholder hint (`Message hello`), or palette/description wording that no removed chrome line asserts. Every before test name is accounted for in the table below.

| Kind | File | Function / test | Before hits | Disposition at close |
|------|------|-----------------|-------------|----------------------|
| helper | `src/app.rs` | `ring_on_new` | L605 kept | Kept unchanged (source/helper wording) |
| test | `src/cli/mod.rs` | `chat_send_routes_each_code` | L661 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| helper | `src/cli/write.rs` | `chat_send_in` | L429 kept | Kept unchanged (source/helper wording) |
| test | `src/components/composer.rs` | `a_ruled_edge_counts_the_rows_outside_the_window` | L460 | Rewritten |
| test | `src/components/composer.rs` | `a_ten_line_draft_shows_six_rows_and_counts_the_four_above` | L417 | Rewritten |
| test | `src/components/composer.rs` | `composer_hint_keeps_a_cell_for_the_caret_while_typing` | L497 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| source | `src/components/header.rs` | `(file-level)` | L5 | Source/comment line; changed or removed with the surface it described |
| helper | `src/components/header.rs` | `ruled` | L421 kept | Kept unchanged (source/helper wording) |
| helper | `src/components/header.rs` | `segments` | L262 | Helper removed with the removed surface (not a test) |
| test | `src/components/header.rs` | `the_header_line_counts_what_needs_you_and_reads_its_age` | L456 | **Removed** (surface removed; replacement tests named in the implementation summary) |
| test | `src/components/header.rs` | `top_bar_bare_form_at_24` | L537 | Rewritten |
| test | `src/components/header.rs` | `top_bar_returns_the_flag_it_cannot_hold` | L550 | Rewritten |
| test | `src/components/palette_panel.rs` | `menu_bolds_every_matched_letter` | L371 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| test | `src/components/question_card.rs` | `question_card_draws_a_decision` | L296 | Rewritten |
| test | `src/components/question_card.rs` | `receipt_line_names_the_next_question` | L434 | Rewritten |
| test | `src/components/sidebar.rs` | `an_open_item_takes_the_second_line` | L1054 kept; L1060 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| helper | `src/components/sidebar.rs` | `news` | L113 kept | Kept unchanged (source/helper wording) |
| helper | `src/components/sidebar.rs` | `news_state` | L267 kept | Kept unchanged (source/helper wording) |
| helper | `src/components/sidebar.rs` | `page_title_line` | L579 | Helper removed with the removed surface (not a test) |
| test | `src/components/status_line.rs` | `a_failure_marks_the_row_and_a_notice_does_not` | L438 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| source | `src/keys/chat.rs` | `(file-level)` | L457 kept | Source/comment line; unchanged |
| source | `src/keys/overlay.rs` | `(file-level)` | L390 kept | Source/comment line; unchanged |
| source | `src/keys/shell.rs` | `(file-level)` | L384 kept | Source/comment line; unchanged |
| test | `src/keys/tests.rs` | `palette_action_takes_the_first_bound_row` | L263 kept; L270 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| test | `src/keys/tests.rs` | `palette_filter_keeps_matching_labels` | L246 kept; L250 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| test | `src/keys/tests.rs` | `text_mode_pauses_every_single_key_row` | L756 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| test | `src/screens/bot_page.rs` | `a_wide_and_tall_body_keeps_the_newest_rows_above_the_input` | L1181 | Rewritten |
| test | `src/screens/bot_page.rs` | `an_empty_conversation_keeps_the_composer_at_the_bottom` | L1289 | Rewritten |
| helper | `src/screens/bot_page.rs` | `chat_ask` | L179 | Helper removed with the removed surface (not a test) |
| helper | `src/screens/bot_page.rs` | `chat_pane` | L699 | Helper rewritten for the replacement surface |
| test | `src/screens/bot_page.rs` | `the_folded_ask_draws_only_above_the_composer_in_a_body_that_spares_the_row` | L1219; L1225 | Rewritten |
| test | `src/screens/bot_page.rs` | `the_title_names_the_bot_and_its_state` | L916 | Rewritten |
| source | `src/state/chat.rs` | `(file-level)` | L125 kept | Source/comment line; unchanged |
| helper | `src/state/palette.rs` | `name_at_word_start` | L540 kept | Kept unchanged (source/helper wording) |
| helper | `src/state/palette.rs` | `palette_listed` | L268 kept | Kept unchanged (source/helper wording) |
| test | `tests/answer_flow/card.rs` | `composer_never_answers` | L216 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| test | `tests/chat.rs` | `ui_22_an_empty_draft_draws_the_hint_until_a_character_is_typed` | L728 kept; L741 kept; L757 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| test | `tests/chat.rs` | `vr_09_folded_ask_draws_from_16_body_rows` | L376; L392 | Rewritten |
| test | `tests/chat/flow.rs` | `exit_5_reads_the_parked_reply` | L159 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| test | `tests/chat/flow.rs` | `worker_reads_go_on_while_a_send_is_out` | L313; L331 | Rewritten |
| test | `tests/chat/identity.rs` | `id_routines_the_detail_head_and_the_ask_row_name_the_alias` | L722 | Rewritten |
| test | `tests/chat/timeline.rs` | `the_title_on_a_rule_keeps_its_key_whole` | L258 | Rewritten |
| test | `tests/end_to_end.rs` | `a_failure_notice_rings_as_a_failed_run_beside_the_question` | L481 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| test | `tests/end_to_end.rs` | `a_new_item_posts_even_when_the_count_stays_level` | L419 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| test | `tests/end_to_end.rs` | `kitty_gets_an_osc99_notice` | L566 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| test | `tests/end_to_end.rs` | `tx_01_a_new_item_posts_one_osc9_naming_it_and_a_read_with_none_new_posts_nothing` | L310 kept; L333 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| test | `tests/end_to_end.rs` | `tx_01_inside_tmux_the_notification_is_wrapped_for_tmux` | L355 kept; L367 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| helper | `tests/gallery/frame.rs` | `entries` | L103 kept | Kept unchanged (source/helper wording) |
| test | `tests/panes.rs` | `vr_03_the_header_line_stands_on_the_page` | L476 | Rewritten |
| test | `tests/pty_smoke.rs` | `a_quiet_minute_starts_few_cli_calls` | L3271 | Rewritten |
| test | `tests/pty_smoke.rs` | `answers_one_item_in_a_pseudo_terminal` | L1252; L1253 kept | Rewritten |
| test | `tests/pty_smoke.rs` | `dl_03_each_frame_sits_in_a_sync_bracket` | L3157 | Rewritten |
| test | `tests/pty_smoke.rs` | `interposer_passes_a_resize_at_the_new_size` | L2592 | Rewritten |
| test | `tests/pty_smoke.rs` | `interposer_puts_a_pseudo_terminal_on_stdin` | L2387; L2402 | Rewritten |
| helper | `tests/pty_smoke.rs` | `leave_chat_start` | L448 kept | Kept unchanged (source/helper wording) |
| helper | `tests/pty_smoke.rs` | `open_hello_composer` | L2339; L2343 kept | Helper rewritten for the replacement surface |
| helper | `tests/pty_smoke.rs` | `suspend_the_job_and_continue_it` | L1130; L1153 | Helper rewritten for the replacement surface |
| test | `tests/pty_smoke.rs` | `tx_01_the_binary_posts_osc9_on_a_listed_terminal_when_a_refresh_raises_the_count` | L1381 kept; L1384; L1390 kept | Rewritten |
| test | `tests/pty_smoke.rs` | `tx_06_a_line_queued_during_a_held_send_goes_out_after_it` | L2870; L2874 kept | Rewritten |
| test | `tests/pty_smoke.rs` | `tx_10_a_pasted_run_with_a_return_lands_in_the_draft_and_sends_nothing` | L2625; L2629 kept | Rewritten |
| test | `tests/pty_smoke.rs` | `tx_11_shift_enter_adds_a_line_feed_and_exit_pops_the_flags` | L2240; L2244 kept | Rewritten |
| test | `tests/pty_smoke.rs` | `tx_15_a_ctrl_c_in_the_editor_leaves_the_screen_up` | L3107; L3111 kept | Rewritten |
| test | `tests/pty_smoke.rs` | `tx_15_ctrl_g_edits_the_draft_in_editor_and_leaves_no_file` | L3007; L3011 kept | Rewritten |
| test | `tests/pty_smoke.rs` | `tx_26_mouse_capture_by_default_off_under_no_mouse_and_the_wheel_moves_a_row` | L2707; L2761; L2780 | Rewritten |
| test | `tests/pty_smoke.rs` | `ui_16_the_title_names_the_waiting_count_and_exit_restores_it` | L1312 | Rewritten |
| test | `tests/pty_smoke.rs` | `ui_19_ctrl_j_reaches_the_screen_as_its_own_key` | L1549; L1555 kept | Rewritten |
| test | `tests/pty_smoke.rs` | `ui_32_an_orphaned_screen_keeps_running_after_ctrl_z` | L1501 | Rewritten |
| test | `tests/pty_smoke.rs` | `vr_16_phone_rail_bytes_reach_every_action` | L1933; L2039 kept; L2048 kept; L2084 kept; L2095 kept; L2125 kept | Rewritten |
| helper | `tests/pty_smoke.rs` | `wait_inbox_count` | L417 | Helper rewritten for the replacement surface |
| test | `tests/render_keys.rs` | `a_click_on_a_card_reply_arms_it_and_a_second_click_sends_it` | L4069 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| test | `tests/render_keys.rs` | `hostile_text_never_reaches_the_frame_raw` | L4010; L4028 kept | Rewritten |
| test | `tests/render_keys.rs` | `palette_lists_every_binding` | L977 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| test | `tests/render_keys.rs` | `the_menu_ranks_an_initials_hit_after_every_run_of_letters` | L3429 kept; L3434 kept; L3436 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| test | `tests/render_keys.rs` | `tx_26_the_welcome_block_draws_each_form` | L2949 kept; L2980 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| test | `tests/render_keys.rs` | `ui_17_word_start_matches_rank_first` | L1679 kept | Kept unchanged (notification text or placeholder wording, not a removed chrome line) |
| helper | `tests/render_keys.rs` | `waiting_desk` | L3585 kept | Kept unchanged (source/helper wording) |

#### Removed names and their justification

- **`src/components/header.rs::the_header_line_counts_what_needs_you_and_reads_its_age`** (test): removed with the top-bar counts surface it alone tested (D3). Replaced by `the_header_line_reads_the_brand_and_its_age_and_counts_nothing` and `a_busy_screen_draws_the_calm_line` in the same file, plus `tests/panes/tabs.rs::deduped_chrome_at_every_size_and_tier`.
- **`src/components/header.rs::a_zero_count_draws_no_segment`** (test): removed with the top-bar count segments; covered by the same replacement tests and `tests/panes/tabs.rs::deduped_chrome_at_every_size_and_tier`.
- **`src/components/header.rs::segments`** (helper): removed with the top-bar count segments.
- **`src/screens/bot_page.rs::chat_ask`** (helper): removed with the separate folded ask row; the question now draws once as the pinned card, covered by `tests/answer_flow/card.rs::card_pinned_once_at_the_bottom_and_alt_n_focuses_its_tab` and `tests/panes/tabs.rs::deduped_chrome_at_every_size_and_tier`.
- **`src/components/sidebar.rs::page_title_line`** (helper): removed with the page status header; covered by `deduped_chrome_at_every_size_and_tier` and `tests/panes/tabs.rs::panel_tab_active_row_drops_its_subtitle`.

#### After inventory: new and renamed tests

Twelve new tests in `tests/panes/tabs.rs` (`tabs_open_focuses_the_existing_tab_and_restores_its_page`, `tabs_open_restores_the_transcript_without_waiting_for_a_read`, `tabs_open_send_landing_after_its_tab_is_backgrounded`, `tabs_open_refused_send_returns_to_its_own_tab`, `click_tab_activates_and_closes`, `tabs_close_last_leaves_the_choose_a_bot_page`, `panel_tab_active_row_drops_its_subtitle`, `deduped_chrome_at_every_size_and_tier`, `tabs_size_sweep`, `tabs_layout_overflow_at_60_columns`, `tabs_removed_when_a_board_read_leaves_the_bot_out`, `b_key_removal_keeps_conversations_and_the_first_visit_ask`), four new `render_keys` tests (`tabs_ctrl_right_wraps_and_ctrl_w_closes_outside_typing`, `tabs_ctrl_w_deletes_a_word_while_typing`, `tabs_footer_names_only_the_keys_that_run`, `tabs_ctrl_arrows_map_from_the_terminal`), one new `pty_smoke` test (`tabs_terminal_keys_and_close_click_reach_the_page`), one new `answer_flow/card.rs` test (`card_pinned_once_at_the_bottom_and_alt_n_focuses_its_tab`) and nine new unit tests across `state/tabs.rs` (5) and `components/tab_strip.rs` (4), plus replacement tests in `components/header.rs` (2), `components/composer.rs` (1), `layout/frame.rs` (2), `tests/panes/column.rs` (1) and `tests/panes/wide.rs` (1) for renamed breakpoint/composer cases: `the_frame_names_the_bot_alone_under_the_nerd_font` -> `the_frame_names_no_bot_under_the_nerd_font`;
`split_keeps_the_stacked_rows_at_80x24_and_60x30` -> `split_keeps_the_stacked_rows_at_59x24_and_59x30`;
`split_stacks_the_panel_under_100_columns` -> `split_stacks_the_panel_under_60_columns`;
`the_column_breakpoint_sits_between_99_and_100_columns` -> `the_column_breakpoint_sits_between_59_and_60_columns`;
`vr_14_sidebar_draws_from_100_columns_and_takes_no_key` -> `vr_14_sidebar_draws_from_60_columns_and_takes_no_key`.

### Deviations and findings

| Item | Note |
|------|------|
| Execution order | The phase is numbered 9 but runs after 007 and before 008, so 008 retakes pictures of the finished layout |
| `b`-key reading | The operator's three labels are read as written in plan section 8, item 11; "First visit asks" is read against today's picker, which asks on a first visit with several bots and no remembered one |
| Breakpoint | The side-by-side panel breakpoint moved from 100 columns (parent 006) to 60 columns, as D013 and REQ-007 state; `RULED_SIDEBAR_FROM` is 60 and the 59/60 transition is pinned in unit, panes and golden tests |
| Phone smoke frame reader | In `tests/pty_smoke.rs` the shared fixture draws the same transcript on every bot's page, so `vr_16_phone_rail_bytes_reach_every_action` reads the active tab from the reversed cells of the mono frame rather than from a welcome block that only appears before the transcript read lands |
| `tabs` pty smoke coverage | T017's filter `cargo test --locked --test pty_smoke -- tabs` found no test in the early tree; `tabs_terminal_keys_and_close_click_reach_the_page` was added to exercise Ctrl+Left, Ctrl+Right, Ctrl+W outside typing, Ctrl+W while typing and a tab close click over a real pseudo-terminal |
| Sanitize filter | `cargo test --locked --test panes -- sanitize` matches 0 tests because the crate has no test with that name (the sanitize module predates this phase); the sanitize coverage for tabs and cards is `tests/render_keys.rs::hostile_text_never_reaches_the_frame_raw`, run and passed (1 passed, 0 failed) |
| Frame packet copies | `design/write-frames.sh` (run with `BOTS_FRAMES_ACCEPT=1` as T015 requires) also copies the two frame documents to their sibling packet paths `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md` and `.../010-conversations/001-chat-ux-and-pane-map/design/mockups.md`; both copies changed only by the script's own regeneration |
<!-- /ANCHOR:log -->
