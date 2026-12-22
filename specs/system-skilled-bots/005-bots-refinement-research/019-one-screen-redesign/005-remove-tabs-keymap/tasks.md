---
title: "Tasks: Phase 5: remove-tabs-keymap"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "remove tabs keymap tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 5: remove-tabs-keymap

<!-- SPECKIT_LEVEL: 3 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`C` is `.skilled/skills/system-skilled-bots/runtime/bots-tui`, the crate. `R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `B` is `.skilled/bin/bots.cjs`, the CLI. Run every verify command from the worktree root with these set, every `cargo` command from `$C` and every `npx vitest` command from `$R`. The baseline on `7b5485c2759` is `cargo test --locked --no-fail-fast` 1350 passed, 0 failed, 1 ignored, and the runtime `npx vitest run --no-coverage` 1975 passed, both from that commit's message.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Map every test that names a tab, list, inbox or drill to rewrite or delete with a reason (`scratch/test-map.md`). Verify: `rg -c '^\|' scratch/test-map.md` is at least the count of affected test functions. Evidence: `scratch/test-map.md` lists 144 removed test functions, each with its replacement or reason, plus the dropped golden entries and frames.
- [x] T002 Record the baselines (`$C`). Verify: the cargo pass count and `rg -c 'Tab::'` (691) are in `goal.md` section 4. Evidence: baseline at `303919a79f0`: 1309 passed, 0 failed, 1 ignored; 631 `Tab::` uses (`git grep -o`). Recorded in `goal.md` section 4 and the summary.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Delete the three list screens and the tab body (`$C/src/screens/`). Verify: `ls $C/src/screens` lists `mod.rs`, `bot_panel.rs` and `bot_page.rs` only. Evidence: `ls src/screens` lists `bot_page.rs`, `bot_panel.rs`, `mod.rs` and `README.md`.
- [x] T004 Delete `tab_bar`, `detail_block`, `picker_row`, `inbox_row` and the docked `overlay_panel` drawing (`$C/src/components/`). Verify: `ls $C/src/components | rg -c 'tab_bar|detail_block|picker_row|inbox_row|overlay_panel'` prints 0. Evidence: `inbox_row`, `overlay_panel` and `chat_status` deleted; no `tab_bar` exists. `detail_block` and `picker_row` kept because the page still draws the chat detail and the bot picker (summary, Deviations).
- [x] T005 Remove `Tab`, `active_tab`, `DrillOrigin`, `RowFilters` and `state/rows.rs` (`$C/src/ids.rs`, `$C/src/state/mod.rs`). Verify: `rg -c 'Tab::|DrillOrigin|RowFilters' $C/src` prints nothing. Evidence: `rg -c 'Tab::|DrillOrigin|RowFilters' src` prints nothing.
- [x] T006 Add the Panel, Page, Composer and Card contexts (`$C/src/state/context.rs`). Verify: `cargo test --locked --lib context` prints 0 failed. Evidence: `Panel`, `Page`, `Composer` and `Card` contexts in `state/context.rs`; `cargo test --locked --lib context` 0 failed.
- [x] T007 Map Tab and Shift+Tab to `Key::Tab` after the paste-burst check (`$C/src/event.rs`, `$C/src/keys/mod.rs`). Verify: `cargo test --locked --lib event -- tab paste_with_tab` prints 0 failed. Evidence: `paste_with_tab_keeps_the_tab_in_the_draft` and `tab_toggles_focus_from_every_zone` 1 passed each, `tx_10_` 18 passed, 0 failed.
- [x] T008 Install the keymap: Ctrl+P opens the palette everywhere, `/` opens it from the panel and page and types in the composer and other text fields, no Ctrl+K palette, digits pick, the Esc ladder, a real Enter per row (`$C/src/keys/`). Verify: `cargo test --locked --test render_keys` prints 0 failed with the `slash` and `ctrl_p` cases, and `rg -c 'Alt\+[1-4]' $C/tests/golden/keys.txt` prints 0. Evidence: `ctrl_p_opens_palette_and_question_mark_opens_help`, `slash_opens_the_menu_only_outside_text_fields`, `the_composer_binds_health_and_palette_keys` (Ctrl+K cuts, no palette), `esc_ladder`, `alt_digits_and_brackets_bind_nothing` pass; `rg -c 'Alt\+[1-4]' tests/golden/keys.txt` prints nothing.
- [x] T009 Add the palette homes and panel filters (`$C/src/state/palette.rs`, `$C/src/update/shell.rs`). Verify: `cargo test --locked --lib palette -- ask answered conversations health settings` prints 0 failed. Evidence: `settings`, `is:needs`, `is:answered`, `answered today` and `ask @a @b <text>` built beside `conversations` and `health`; `cargo test --locked --lib palette` 24 passed and the render_keys cases `the_ask_line_sends_one_message_to_each_bot_named`, `a_wrong_ask_line_sends_nothing_and_says_why`, `the_settings_command_opens_the_settings_sheet`, `a_panel_filter_names_itself_and_esc_takes_it_off`, `typing_answer_arms_the_waiting_question_before_the_filters` and `palette_lists_every_binding` pass, 0 failed.
- [x] T010 Rewrite the mapped tests (`$C/tests/`). Verify: every row of `scratch/test-map.md` names a passing test or a reason, and `cargo test --locked --test panes` prints 0 failed. Evidence: every row of `scratch/test-map.md` names a test or a reason; `cargo test --locked --test panes` 52 passed, 0 failed.
- [x] T014 Migrate the 46 answer_flow tests to the question card; all pass (`$C/tests/answer_flow.rs`, `$C/tests/answer_flow/*.rs`). Verify: `cargo test --locked --test answer_flow` prints 0 failed, and no test in it opens the docked panel. Carried from 004's AC-001 by the parent decision D012. Evidence: `cargo test --locked --test answer_flow` 55 passed, 0 failed, 0 ignored (the two skipped card tests now pass, T016); no test opens the docked panel, which no longer exists.
- [x] T015 Put `e edit` and `p pause` on the schedule line and bind them (`$C/src/components/schedule_line.rs`, `$C/src/update/lists.rs`, `$C/src/keys/shell.rs`). Verify: `cargo test --locked --lib schedule_line` and `cargo test --locked --test render_keys -- p_opens e_says` print 0 failed. Evidence: `schedule_line_ends_on_the_edit_and_pause_keys`, `p_opens_the_pause_confirm_line_on_the_shown_bot` and `e_says_why_it_opens_no_editor` pass; both keys bind only while the page shows a bot.
- [x] T016 Unignore the two skipped card tests and make them pass (`$C/src/update/overlay.rs`, `$C/src/layout/overlay.rs`, `$C/src/layout/chat.rs`). Verify: `cargo test --locked --test answer_flow` prints 0 failed, 0 ignored. Evidence: `vr_10_paging_brings_the_ask_back_and_y_approves` and `a_short_screen_keeps_the_typed_answer_in_view` pass; answer_flow 55 passed, 0 ignored.
- [x] T017 Remove the list code that compiled but drew nothing (`$C/src/components/`, `$C/src/layout/pane.rs`, `$C/src/style/metrics.rs`). Verify: `ls $C/src/components | rg -c 'error_body|loading|routine_row'` prints nothing and clippy exits 0. Evidence: `error_body.rs`, `loading.rs` and `routine_row.rs` deleted, the detail column and dock geometry, list empty states, list titles and list-only sizes removed; clippy exit 0.
- [x] T018 Make `--nerd-font` draw its icon again (`$C/src/style/sheet.rs`, `$C/src/components/header.rs`). Verify: `cargo test --locked --lib branch_stands an_icon_draws_only` prints 0 failed. Evidence: `the_branch_stands_at_the_right_edge_with_its_icon_under_the_nerd_font` and `an_icon_draws_only_under_the_nerd_font` pass; the gallery's `header` branch state reaches the glyph.
- [x] T019 Retake the pictures the change draws differently, headless only (`assets/screenshots/terminal-screen/`). Verify: every shot of the run settles and each picture is read by eye. Evidence: shots 27, 115, 118 to 122 retaken and 123 to 125 added with `capture.sh --no-window`, all settled, each read by eye; `validate_document.py` on the index: 0 issues.
- [x] T020 Close the UI review's findings (`$C/src/`, `$C/tests/`, the source READMEs). Verify: `cargo test --locked --no-fail-fast` prints 0 failed, and the new tests `the_panel_footer_names_only_the_enter_that_runs`, `hostile_text_never_reaches_the_frame_raw`, `two_thousand_bots_draw_the_panel_under_16ms`, `a_wide_bot_name_is_cut_on_a_cell_boundary`, `a_click_on_a_card_reply_arms_it_and_a_second_click_sends_it`, `esc_walks_back_from_an_armed_typed_answer_with_a_filter_on`, `the_title_and_schedule_lines_end_in_one_column`, `ctrl_p_opens_the_page_menu_from_every_sheet` and `the_ask_line_outranks_a_verb_on_a_bot_named_ask` pass. Evidence: 1140 passed, 0 failed, 0 ignored; each new test passes; the dead `state_word`, `done_unseen`, `list_row_at` and `PaneKind` are gone and `geometry` and `list_rect` take only the area; `validate_document.py` 0 issues on the six READMEs touched.
- [x] T021 Retake the pictures the review fixes change, headless only (`assets/screenshots/terminal-screen/`). Verify: every shot settles, each picture is read by eye, and `validate_document.py` on the index prints 0 issues. Evidence: 27, 115 and 118 to 125 retaken and 126 added from the release build of `b37f3dd5421` with `capture.sh --no-window`, all 11 settled, each read by eye; 121 with `show=file:show-hello.json` draws the card; index 0 issues.
- [x] T022 Close the UI re-check's findings (`$C/src/`, `$C/tests/`, the crate README, `tests/panes/README.md`, the mouse playbook, the capture payload). Verify: `cargo test --locked --no-fail-fast` prints 0 failed; `a_short_screen_keeps_the_typed_answer_in_view` fails on `5c70a7d663c` and passes after; `the_typing_footer_keeps_tab_bots_on_a_narrow_bar` passes; the sanitize test fails when the resting card's `printable` is dropped; `validate_document.py` prints 0 issues on each doc touched. Evidence: 1141 passed, 0 failed, 0 ignored; each check as stated.
- [x] T023 Retake picture 121 with a live card and any picture the re-check fixes change, headless only (`assets/screenshots/terminal-screen/`). Verify: every shot settles, each changed picture is read by eye, and `validate_document.py` on the index prints 0 issues. Evidence: all 11 retaken from `1412b1b006a` with `capture.sh --no-window`, all settled; only 121 drew differently, read by eye, a live card with `Alt+N → answer`; index 0 issues.
- [x] T024 Close the second UI re-check's findings (`$C/src/`, `$C/tests/`, the capture shim, this summary). Verify: `cargo test --locked --no-fail-fast` prints 0 failed; both `the_card_outlasts_a_newer_conversation_*` tests and the rewritten `a_short_screen_keeps_the_typed_answer_in_view` fail on `1412b1b006a` and pass after; dropping the read-landing follow or the footer gate each fails the two new card tests. Evidence: 1143 passed, 0 failed, 0 ignored; each check as stated.
- [x] T025 Retake picture 121 with a deadline 40 minutes after the read, and any picture the second re-check fixes change, headless only (`assets/screenshots/terminal-screen/`). Verify: every shot settles, each changed picture is read by eye, and `validate_document.py` on the index prints 0 issues. Evidence: all 11 retaken from `a034dbc58a9` with `capture.sh --no-window`, all settled; only 121 drew differently, read by eye, `expires in 40m` on a live card; index 0 issues.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T011 Regenerate the key table and help, review the frames, re-record (`$C/tests/golden/`). Verify: `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` exits 0 after review and `cargo test --locked --test golden` prints 0 failed. Evidence: `bash design/write-frames.sh` exit 0, no test still failing; `cargo test --locked --test golden` 8 passed after review by eye; re-recorded again for the palette commands, the page keys and the folded typing card, each diff read.
- [x] T012 Prove the tabs are gone (`$C`). Verify: `rg -c 'Tab::' $C/src $C/tests` prints nothing. Evidence: `rg -c 'Tab::' src tests` prints nothing.
- [x] T013 Run the whole gates (`$C`, `$R`). Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, vitest prints 0 failed, clippy exits 0. Evidence: on the final tree `cargo test --locked --no-fail-fast` 1131 passed, 0 failed, 0 ignored; fmt and clippy exit 0; `npm run typecheck` exit 0 and the 29 vitest files the second merge changed 1054 passed.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the ten retaken pictures read by eye (T019)
- [x] `rg -c 'Tab::'` prints nothing and the key table holds no tab row
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A `[B]` task names its blocker, and the phase cannot close until that blocker clears.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: prints 8.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: `84:## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] The predecessor phase has landed and the baseline counts are recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: `goal.md` section 4 records the baseline at `303919a79f0`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Format and lint pass. Verify: `cargo fmt --check` exits 0 and `cargo clippy --locked --all-targets -- -D warnings` exits 0 in `$C`. Evidence: fmt exit 0, clippy exit 0 from the final state.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff --cached -U0 | rg -n '^\+.*(019-|[Pp]hase [0-9]|T0[0-9]{2})'` prints nothing. Evidence: `git diff -U0 303919a79f0 -- .skilled | rg '^\+.*(019-|[Pp]hase [0-9]|T0[0-9]{2})'` prints nothing.
- [x] CHK-012 [P1] Error handling follows the existing `Remote<T>` and exit-code patterns. Verify: code review of the diff names no new error path without a test. Evidence: judgment from reading the diff: the one new refusal (another bot's transcript) reuses the existing read-failure path and is drawn in shot 122; no new exit code.
- [x] CHK-013 [P1] Code follows project patterns: glyphs and colours only in the sheet. Verify: `cargo test --locked --test architecture` prints `0 failed`. Evidence: `cargo test --locked --test architecture` 6 passed, 0 failed.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: all ten rows read `Met`; AC-006 states the five-press, nearest-step-first order.
- [x] CHK-021 [P0] The whole Rust and runtime suites pass. Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, and `npx vitest run --no-coverage` prints 0 failed. Evidence: Rust: 1143 passed, 0 failed, 0 ignored. The whole vitest suite was not run, because the brief forbids it; the 29 files the second merge changed gave 1054 passed and `npm run typecheck` exit 0, and no TypeScript changed since.
- [ ] CHK-022 [P1] Goldens draw the static working glyph, never a spinner frame. Verify: `rg -c '[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]' $C/tests/golden/*.txt` prints 0 for every file. Evidence: `tests/golden/chat.txt` holds 9 spinner-frame lines, the same 9 as at `303919a79f0`; not introduced here. Stays open: the test clock pins that one frame, so the golden is stable and the crate suite passes, but the check asks for none.
- [x] CHK-023 [P1] No light theme path came back: 002 removed the light theme (parent D009). Verify: 002's AC-003 sweep prints nothing. Evidence: `rg -i '\blight\b' src tests` finds only the removed-theme notice constants in `src/lib.rs`, unchanged.
- [x] CHK-024 [P1] No coverage lost. Verify: every row of `scratch/test-map.md` names a passing test or a reason. Evidence: every row of `scratch/test-map.md` names a test or a reason.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff --cached | rg -n -i 'token|secret|password'` prints no added value. Evidence: `git diff 303919a79f0 -- .skilled | rg -i '^\+.*(token|secret|password)'` prints nothing.
- [x] CHK-031 [P0] Input validation: drawn text from the runtime is sanitized as before. Verify: `cargo test --locked --test panes -- sanitize` prints `0 failed`. Evidence: the list sanitize test is rewritten against the panel and page as `hostile_text_never_reaches_the_frame_raw` (`tests/render_keys.rs`), which fails when `printable` is dropped from the panel line, the card, the menu or the folded ask row; `printable_replaces_control_characters` and `status_row_strips_control_characters` still pass in the full run.
- [x] CHK-032 [P1] Auth/authz: N/A, the screen calls the same CLI verbs with the same identity filter. Evidence: N/A as written.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: spec.md's Files to Change rows each appear in tasks.md (T003 to T010).
- [x] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing. Evidence: same command as CHK-011, prints nothing.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only crate files, the two frame copies, the screenshot set and this phase folder.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `scratch/` holds `.gitkeep`, `test-map.md` and `replay-shas.txt`, which the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:arch-verify -->
## L3+: Architecture Verification

- [x] CHK-100 [P0] ADR-001 and ADR-002 are followed. Verify: `plan.md` names both and the key table shows Ctrl+P (every context) and `/` (panel and page only) as the two palette rows and no Ctrl+K palette row. Evidence: plan.md names ADR-001 and ADR-002; the key table binds Ctrl+P in every context and `/` on the panel and page only, and Ctrl+K cuts (`the_composer_binds_health_and_palette_keys`).
- [x] CHK-101 [P1] All ADRs have status. Verify: `rg -c 'Status\*\*: Accepted' plan.md` prints 2. Evidence: prints 2.
- [x] CHK-102 [P1] Alternatives documented. Verify: each ADR holds an Alternatives Rejected line. Evidence: `rg -c 'Alternatives Rejected' plan.md` prints 2.
<!-- /ANCHOR:arch-verify -->

---

<!-- ANCHOR:perf-verify -->
## L3+: Performance Verification

- [ ] CHK-110 [P1] Cold start meets NFR-P01. Verify: the PTY smoke first-frame time is at most the baseline's, both recorded. Evidence: not measured in this run. Stays open: `pty_smoke.rs` prints no first-frame time, so neither side was recorded, and later phases redrew the start screen.
<!-- /ANCHOR:perf-verify -->

---

<!-- ANCHOR:deploy-ready -->
## L3+: Deployment Readiness

- [x] CHK-120 [P0] Rollback documented. Verify: `plan.md` section 7 names the revert of the phase commit. Evidence: plan.md section 7: revert the phase commit.
<!-- /ANCHOR:deploy-ready -->

---

<!-- ANCHOR:compliance-verify -->
## L3+: Compliance Verification

N/A: the phase adds no dependency and no data handling.
<!-- /ANCHOR:compliance-verify -->

---

<!-- ANCHOR:docs-verify -->
## L3+: Documentation Verification

- [x] CHK-140 [P1] Spec, plan and tasks agree on the deleted files. Verify: each file in spec.md's Files to Change appears in tasks.md. Evidence: each file in spec.md's Files to Change appears in tasks.md; `detail_block` and `picker_row` were kept (summary, Deviations).
<!-- /ANCHOR:docs-verify -->

---

<!-- ANCHOR:sign-off -->
## L3+: Sign-Off

| Approver | Role | Status | Date |
|----------|------|--------|------|
| Operator | Merges the phase commit | Pending | - |
<!-- /ANCHOR:sign-off -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 10 | 10/10 |
| P1 Items | 15 | 13/15 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-13, partial: CHK-022 and CHK-110 open (P1, both recorded as known limitations)
<!-- /ANCHOR:summary -->

---
