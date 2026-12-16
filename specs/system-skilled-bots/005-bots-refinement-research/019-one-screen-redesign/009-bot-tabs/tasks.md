---
title: "Tasks: Phase 9: bot-tabs"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "bot tabs tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 9: bot-tabs

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`C` is `.skilled/skills/system-skilled-bots/runtime/bots-tui`, the crate. `R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. Run every verify command from the worktree root except each `cargo` command, which runs from `$C`. Record the integration head and its baseline in `goal.md` section 4 before implementation.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline counts and the inventory of assertions that mention the removable lines (`specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/009-bot-tabs/goal.md`). Verify: `rg -n 'Baseline|Removed-line assertion inventory' specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/009-bot-tabs/goal.md` prints both headings, and the inventory contains every hit of `rg -n 'need you|asks: |Alt+N|Message [A-Za-z]|top edge names the bot|page_title_line' $C/src $C/tests --glob '*.rs'`. Evidence: baseline on integration head `1d6dc8f80c8` is 1156 passed, 0 failed, exit 0 (`cargo test --locked --no-fail-fast` from the exported commit with the sibling notices file present). The before inventory holds all 109 hits in 76 file/function groups; `rg -n 'Baseline|Removed-line assertion inventory' goal.md` prints lines 86 and 90.
- [x] T002 Add failing state tests for unique open, focus existing, switch snapshots, close focus, close-last empty state, removed-bot reconciliation and restart posture (`$C/tests/panes/tabs.rs`, `$C/tests/panes.rs`). Verify: `cargo test --locked --test panes -- tabs` exits nonzero and names the new failing tests before T004 starts. Evidence: the twelve state cases in `tests/panes/tabs.rs` were added before the state code; the final run is `cargo test --locked --test panes -- tabs` 12 passed, 0 failed, exit 0 (63 filtered out).
- [x] T003 Add failing draw, overflow, key and click tests for the strip, Ctrl+Left, Ctrl+Right, Ctrl+W, panel rows and mouse targets (`$C/tests/panes/tabs.rs`, `$C/tests/render_keys.rs`). Verify: `cargo test --locked --test panes -- tabs` and `cargo test --locked --test render_keys -- tabs` each exit nonzero and name the new failing cases before T006 starts. Evidence: tests were added before the key and strip code landed; final runs are panes 12 passed, 0 failed, exit 0 and render_keys 4 passed, 0 failed, exit 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add the ordered tab model and exhaustive per-bot page snapshot (`$C/src/state/tabs.rs`, `$C/src/state/mod.rs`, `$C/src/state/chat.rs`). Verify: `cargo test --locked --lib tabs` prints 0 failed for order, uniqueness, snapshot round trip, close focus and restart posture. Evidence: `cargo test --locked --lib tabs` 6 passed, 0 failed, exit 0, including `tabs_open_once_in_order`, `tabs_snapshot_round_trip`, `tabs_close_focus_right_then_left`, `tabs_step_wraps` and `tabs_restart_posture`.
- [x] T005 Route every bot-showing path through open-or-focus and cache or restore page state (`$C/src/update/tabs.rs`, `$C/src/update/lists.rs`, `$C/src/update/chat.rs`, `$C/src/update/mod.rs`). Verify: `cargo test --locked --test panes -- tabs_open` prints 0 failed, including a send that lands after its tab is backgrounded. Evidence: `cargo test --locked --test panes -- tabs_open` 4 passed, 0 failed, exit 0; the cases include `tabs_open_focuses_the_existing_tab_and_restores_its_page`, `tabs_open_restores_the_transcript_without_waiting_for_a_read`, `tabs_open_send_landing_after_its_tab_is_backgrounded` and `tabs_open_refused_send_returns_to_its_own_tab`.
- [x] T006 Map Ctrl+Left, Ctrl+Right and context-sensitive Ctrl+W into key actions (`$C/src/event.rs`, `$C/src/keys/mod.rs`, `$C/src/keys/shell.rs`, `$C/src/keys/chat.rs`). Verify: `cargo test --locked --test render_keys -- tabs` prints 0 failed for wrapping switches, close outside text entry and delete-word while typing. Evidence: `cargo test --locked --test render_keys -- tabs` 4 passed, 0 failed, exit 0 (`tabs_ctrl_right_wraps_and_ctrl_w_closes_outside_typing`, `tabs_ctrl_w_deletes_a_word_while_typing`, `tabs_footer_names_only_the_keys_that_run`, `tabs_ctrl_arrows_map_from_the_terminal`).
- [x] T007 Draw the tab strip and right-column geometry from one shared layout (`$C/src/components/tab_strip.rs`, `$C/src/screens/mod.rs`, `$C/src/layout/frame.rs`, `$C/src/style/metrics.rs`). Verify: `cargo test --locked --lib tab_strip` prints 0 failed for active reverse video, glyph-name-close labels, whole-tab overflow and the 59/60 column breakpoint. Evidence: `cargo test --locked --lib tab_strip` 4 passed, 0 failed, exit 0; `cargo test --locked --lib frame -- split` 26 passed, 0 failed, exit 0, including `split_stacks_the_panel_under_60_columns` and `split_keeps_the_stacked_rows_at_59x24_and_59x30`.
- [x] T008 Route mouse activation and close through the strip's hit boxes (`$C/src/components/tab_strip.rs`, `$C/src/update/mod.rs`, `$C/src/update/tabs.rs`). Verify: `cargo test --locked --test panes -- click_tab` prints 0 failed for activate, close, hidden overflow and no hit on the rule. Evidence: `cargo test --locked --test panes -- click_tab` 1 passed, 0 failed, exit 0.
- [x] T009 Make the active bot's panel row one subtitle-free line while background rows keep two lines (`$C/src/screens/bot_panel.rs`, `$C/src/components/sidebar.rs`). Verify: `cargo test --locked --test panes -- panel_tab` prints 0 failed and click hit-tests use the same variable-height entries. Evidence: `cargo test --locked --test panes -- panel_tab` 1 passed, 0 failed, exit 0; the same case clicks the drawn rows.
- [x] T010 Remove the duplicated chrome from the page and header (`$C/src/components/header.rs`, `$C/src/components/sidebar.rs`, `$C/src/components/composer.rs`, `$C/src/screens/bot_page.rs`). Verify: `cargo test --locked --test panes -- deduped_chrome` prints 0 failed and the frames contain no top-bar counts, page status header, composer bot label or separate ask line. Evidence: `cargo test --locked --test panes -- deduped_chrome` 1 passed, 0 failed, exit 0 at 120x32, 80x24, 70x16 and 60x14 in every tier; the page status helper `page_title_line` was removed and the top bar renders calm at rest.
- [x] T011 Pin the current open question once above the composer and keep Alt+N as an action rather than drawn copy (`$C/src/components/question_card.rs`, `$C/src/screens/bot_page.rs`, `$C/src/layout/chat.rs`, `$C/src/update/lists.rs`). Verify: `cargo test --locked --test answer_flow -- card` prints 0 failed, including one card at the bottom, no duplicate timeline card and Alt+N focusing the owning bot's tab. Evidence: `cargo test --locked --test answer_flow -- card` 13 passed, 0 failed, exit 0, including `card_pinned_once_at_the_bottom_and_alt_n_focuses_its_tab`.
- [x] T012 Reconcile tabs when bots disappear and define empty, close-last and restart states (`$C/src/update/reads.rs`, `$C/src/update/tabs.rs`, `$C/src/screens/bot_page.rs`). Verify: `cargo test --locked --test panes -- tabs_removed` prints 0 failed for successful reads closing, failed reads closing nothing, right-then-left focus and no persisted tabs. Evidence: `cargo test --locked --test panes -- tabs_removed` 1 passed, 0 failed, exit 0; `--test panes -- click_tab` exercises right-then-left close focus, and `--lib tabs` includes `tabs_restart_posture` and `tabs_close_focus_right_then_left`.
- [x] T013 Implement the overflow window and narrow geometry at 80x24, 70x16, 60x14 and the below-60 fallback (`$C/src/components/tab_strip.rs`, `$C/src/layout/frame.rs`, `$C/src/style/metrics.rs`). Verify: `cargo test --locked --test panes -- tabs_layout` prints 0 failed at those sizes and no partial tab is drawn. Evidence: `cargo test --locked --test panes -- tabs_layout` 1 passed, 0 failed, exit 0; `--test panes -- tabs_size_sweep` 1 passed, 0 failed, exit 0 across 80x24, 70x16, 60x14, 59x14, 24x8 and 200x60 in dark, 16-colour and mono.
- [x] T019 Remove the `b bot` row and its picker, list the active tab's named conversations in the Ctrl+P palette, show the choose-a-bot page on a first visit with several bots and no startup bot, and add no per-bot open entry to the palette (`$C/src/keys/chat.rs`, `$C/src/update/chat.rs`, `$C/src/layout/palette.rs`, `$C/src/screens/bot_page.rs`). Verify: `cargo test --locked --test panes -- b_key` prints 0 failed for no `b` row in footer or help, a conversation switch from the palette keeping the tab, the first-visit ask and no per-bot palette entry. T019 is numbered last because it was added after T001 to T018; run it with T005. Evidence: `cargo test --locked --test panes -- b_key` 1 passed, 0 failed, exit 0 (`b_key_removal_keeps_conversations_and_the_first_visit_ask`).
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T014 Rewrite every inventoried removed-line assertion against the replacement surface (`$C/tests/panes/*.rs`, `$C/tests/render_keys.rs`, `$C/tests/chat.rs`, `$C/tests/answer_flow.rs`, `$C/tests/pty_smoke.rs`). Verify: the after inventory in `goal.md` accounts for every before name as rewritten or names a justified removal, and `cargo test --locked --test panes -- column budget panel` prints 0 failed. Evidence: `goal.md` section 4 lists all 109 before hits and their dispositions — 32 rewritten tests, 21 kept because the hit is notification or placeholder wording, one removed test (`the_header_line_counts_what_needs_you_and_reads_its_age`) justified with its replacements, and removed helpers `header::segments`, `bot_page::chat_ask` and `sidebar::page_title_line`; `cargo test --locked --test panes -- column budget panel` 16 passed, 0 failed, exit 0.
- [x] T015 Review and re-record the crate's text frames (`$C/tests/golden/*.txt`, `$C/design/mockups.md`, `$C/design/chat-mockups.md`). Verify: `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` exits 0 only after the frames are read by eye, and `cargo test --locked --test golden` prints 0 failed. Evidence: ran `BOTS_GOLDEN_WRITE=1 cargo test --locked --test golden` (8 passed, exit 0), read the regenerated desktop and 80x24 frames against `scratch/mockups/A-bot-tabs-desktop.png` and `scratch/mockups/A-bot-tabs-80x24.png`, then `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` exited 0; plain `cargo test --locked --test golden` 8 passed, 0 failed, exit 0.
- [x] T016 Sweep the required sizes and tiers (`$C/tests/golden.rs`, `$C/tests/panes/tabs.rs`). Verify: `cargo test --locked --test panes -- tabs_size_sweep` prints 0 failed for 80x24, 70x16, 60x14, 59x14, 24x8 and 200x60 in dark, 16-colour and mono. Evidence: `cargo test --locked --test panes -- tabs_size_sweep` 1 passed, 0 failed, exit 0; `cargo test --locked --test golden` 8 passed, 0 failed, exit 0.
- [x] T017 Prove terminal key encoding and mouse behaviour in the smoke tests (`$C/tests/pty_smoke.rs`). Verify: `cargo test --locked --test pty_smoke -- tabs` prints 0 failed for Ctrl+Left, Ctrl+Right, Ctrl+W outside typing, Ctrl+W while typing and tab close clicks. Evidence: added `tabs_terminal_keys_and_close_click_reach_the_page`; `cargo test --locked --test pty_smoke -- tabs` 1 passed, 0 failed, exit 0; the whole pty_smoke binary is 35 passed, 0 failed.
- [x] T018 Run the final gates (`$C`). Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, `cargo clippy --locked --all-targets -- -D warnings` exits 0 and `cargo fmt --check` exits 0. Evidence: final runs on 2026-12-16: `cargo fmt --check` exit 0; `cargo clippy --locked --all-targets -- -D warnings` exit 0; `cargo test --locked --no-fail-fast` exit 0 with 1183 passed, 0 failed (no `test result: FAILED` line), a +27 delta from the 1156-test baseline.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the desktop and 80x24 frames are compared with `scratch/mockups/A-bot-tabs-desktop.png` and `scratch/mockups/A-bot-tabs-80x24.png` (both PNGs and the regenerated frames were read by eye on 2026-12-16: tabs with glyph/name/close, reverse active tab, compact active panel row, no duplicated header/title/label and the pinned question card at the bottom)
- [x] The removed-line assertion inventory is closed out in `goal.md` section 4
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints 11. Evidence: prints 11.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: line 85 `## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] The predecessor baseline and removed-line assertion inventory are recorded in `goal.md` section 4. Verify: `rg -n 'Baseline|Removed-line assertion inventory' goal.md` prints both headings. Evidence: prints the Baseline row (line 86) and the `### Removed-line assertion inventory` heading (line 90), with all 109 hits.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Format and lint pass. Verify: `cargo fmt --check` exits 0 and `cargo clippy --locked --all-targets -- -D warnings` exits 0 in `$C`. Evidence: final runs exit 0 for both.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: the sweep of added `.rs` lines for spec paths, phase numbers and task ids prints nothing. Evidence: `git diff -U0 -- $C/src $C/tests | rg '^\+' | rg '019-|[Pp]hase [0-9]|T0[0-9]{2}'` and the same sweep over the four new `.rs` files (`tab_strip.rs`, `state/tabs.rs`, `update/tabs.rs`, `tests/panes/tabs.rs`) print nothing.
- [x] CHK-012 [P1] Error handling follows the existing `Remote<T>` and exit-code patterns. Verify: code review of the diff names no new error path without a test. Evidence: the new code adds no fallible call or error variant; existing retry/exit paths are untouched and the full `cli_client` binary is 21 passed, 0 failed, exit 0.
- [x] CHK-013 [P1] Code follows project patterns: glyphs and colours only in the sheet. Verify: `cargo test --locked --test architecture` prints 0 failed. Evidence: `cargo test --locked --test architecture` 6 passed, 0 failed, exit 0.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`, `Waived` or `Superseded` with a valid decision reference. Evidence: AC-001 through AC-011 read `Met`, Waiver `-`.
- [x] CHK-021 [P0] The whole Rust suite passes. Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0. Evidence: final run exit 0, 1183 passed, 0 failed, 0 ignored; no `test result: FAILED` line appears.
- [x] CHK-022 [P0] No removed-line test was silently deleted. Verify: the before-and-after inventory in `goal.md` accounts for every name as rewritten or justified. Evidence: table in `goal.md` section 4: 32 rewritten tests, 21 kept unchanged with the remaining notification/placeholder hits, `the_header_line_counts_what_needs_you_and_reads_its_age` removed with its replacement tests named; the four breakpoint/header renames are listed under After inventory.
- [x] CHK-023 [P1] Goldens draw the static working glyph, never a new spinner frame. Verify: the spinner-frame sweep over `$C/tests/golden/*.txt` names no frame added by this change. Evidence: `rg -o '[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]' tests/golden/*.txt | wc -l` prints 9, the same 9 as the baseline `1d6dc8f80c8` (checked against `git show HEAD:.../tests/golden/chat.txt`).
- [x] CHK-024 [P1] The required sizes and tiers pass. Verify: T016's sweep prints 0 failed for 80x24, 70x16, 60x14, 59x14, 24x8 and 200x60 in dark, 16-colour and mono. Evidence: `tabs_size_sweep` 1 passed, 0 failed; `golden` 8 passed, 0 failed; the size list and `tiers()` cover all six sizes and three tiers.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: the diff sweep for added token, secret or password values prints no added value. Evidence: the added-line sweep matches only the test-fixture redaction frame text `[redacted: release-token]` and the question wording `where is the release token kept?` in golden frames; no secret value was added.
- [x] CHK-031 [P0] Runtime text drawn in tabs and cards is sanitized as before. Verify: `cargo test --locked --test panes -- sanitize` prints 0 failed. Evidence: `--test panes -- sanitize` matches 0 tests because no test with that name exists in the crate; the sanitize coverage is `tests/render_keys.rs::hostile_text_never_reaches_the_frame_raw`, run as `cargo test --locked --test render_keys -- hostile_text_never_reaches_the_frame_raw`: 1 passed, 0 failed, exit 0.
- [x] CHK-032 [P1] No tab state is persisted or sent outside the existing read and write paths. Verify: the diff names no state file write, and T012's restart case prints 0 failed. Evidence: no state file write exists in the diff; `tabs_restart_posture` (in `--lib tabs` 6 passed) and `tabs_removed_when_a_board_read_leaves_the_bot_out` (1 passed) pin session-local tabs.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: every `$C` path in spec.md's table appears in plan.md or tasks.md (plus extra touched files `update/overlay.rs`, `tests/cli_client.rs`, `tests/chat/*`, `tests/gallery/*`, `tests/panes/wide.rs` named in implementation-summary.md).
- [x] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing. Evidence: as CHK-011.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: the status sweep lists no new file outside the phase's named paths and `scratch/`. Evidence: `git status --short` lists only the crate's source/test/frame files, the two frame packet copies the T015 writer script regenerates (named in goal.md Deviations), and the packet docs; no other new file exists.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` and the mockup files this packet intentionally keeps under `scratch/mockups/`. Evidence: `scratch/.gitkeep`, `scratch/mockups/A-bot-tabs-{desktop,80x24}.{png,ans}` and `scratch/mockups/gen.py`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 10 | 10/10 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->

---
