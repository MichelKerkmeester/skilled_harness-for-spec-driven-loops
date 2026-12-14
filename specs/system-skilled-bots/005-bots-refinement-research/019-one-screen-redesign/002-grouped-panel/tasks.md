---
title: "Tasks: Phase 2: grouped-panel"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "grouped panel tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: grouped-panel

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

`K` is `.skilled/skills/system-skilled-bots`, the skill. `C` is `$K/runtime/bots-tui`, the crate. `R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `B` is `.skilled/bin/bots.cjs`, the CLI. Run every verify command from the worktree root with these set, every `cargo` command from `$C` and every `npx vitest` command from `$R`. The baseline on `7b5485c2759` is `cargo test --locked --no-fail-fast` 1350 passed, 0 failed, 1 ignored, and the runtime `npx vitest run --no-coverage` 1975 passed, both from that commit's message.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

The light theme is removed first, before any panel work, so no later phase builds a light path (parent decision D009). The build order is the list order: T003, then T001 and T013 to T022, then T002. T013 to T022 were added when the operator dropped the light theme on 2026-12-12; T001 changed from recording a light snapshot, which the removal makes moot, to removing the light sheet. Each removal task runs the whole cargo suite before the next starts.

- [x] T003 Record the baselines in `goal.md` before any removal (`$C`). Verify: `rg -n 'baseline' goal.md` prints the cargo pass count, the vitest pass count and the light sweep's 596 lines. Evidence: `goal.md` log row 'Baselines recorded': cargo 1354 passed, vitest 1989 passed with 1 load failure, sweep 596 lines.
- [x] T001 Remove the light sheet and every light override in `src/style`: the light sheet in `sheet.rs`, `ThemeName::Light` and `Polarity::Light` in `look.rs`, the light pick in `style/mod.rs`, the boxed structure kept only for light, and `style/README.md`'s light passages (`$C/src/style/`). Verify: `rg -n -i 'ThemeName::Light|Polarity::Light|light' $C/src/style | rg -v -i highlight` prints nothing and `cargo test --locked --lib style` prints 0 failed. Evidence: the check prints only `sheet.rs:672-673`, ratatui's `Color::LightCyan` and `Color::LightMagenta` in a test that names the 16 terminal colours, which the amended filter drops; `cargo test --locked --lib` 633 passed, 0 failed.
- [x] T013 Remove the light branches in the components and screens that drew the boxed light look or light inks (`$C/src/components/`, `$C/src/screens/`). Verify: `rg -n -i 'light' $C/src/components $C/src/screens | rg -v -i 'highlight|flight'` prints nothing and `cargo test --locked --test panes` prints 0 failed. Evidence: the check prints nothing; `cargo test --locked --test panes` 124 passed, 0 failed, 1 ignored.
- [x] T014 Remove theme switching: the theme list overlay (`components/theme_list.rs`, `ThemeList`, `theme_choices`), its Alt+T key rows and `Action::OpenThemes`, the `Themes` context, and the `theme` and `launch_theme` state fields (`$C/src/components/theme_list.rs`, `$C/src/state/`, `$C/src/keys/shell.rs`, `$C/src/update/overlay.rs`). Verify: `rg -n 'OpenThemes|ThemeList|theme_list|theme_choices|launch_theme' $C/src $C/tests` prints nothing and `cargo test --locked --test render_keys` prints 0 failed. Evidence: the check prints nothing in `src` and `tests`; `cargo test --locked --test render_keys` 131 passed, 0 failed.
- [x] T015 Ignore an old `--theme light` with a one-line notice: `bots-ui` (`$C/src/lib.rs` parse and usage line) and `bots ui` (`.skilled/bin/bots.cjs` `UI_THEMES`, the help lines and the pass-through) accept `system`, `dark`, `mono` and the old value held in a `REMOVED_THEME` constant; light draws dark and prints `the light theme was removed; drawing dark` once on stderr, and `system` draws dark with no notice. Verify: `cargo test --locked --lib -- removed_theme` prints 0 failed and `npx vitest run --no-coverage tests/cli-ui.vitest.ts` prints 0 failed with the notice case. Evidence: `cargo test --locked --lib -- removed_theme` 1 passed, 0 failed; `npx vitest run --no-coverage tests/cli-ui.vitest.ts` 37 passed, 0 failed, the notice case among them.
- [x] T016 Remove terminal background detection used only to pick light: the background colour query, the mode 2031 colour-scheme reports and their redraw (`$C/src/terminal.rs`), the `BOTS_NO_BG_QUERY` switch (`$C/src/main.rs`) and the polarity on `Ground`. A part a dark path still reads stays and is listed with its reader in `implementation-summary.md`. Verify: `rg -n 'BOTS_NO_BG_QUERY|2031|Polarity' $C/src` prints nothing or only the listed lines, and `cargo test --locked --test pty_smoke` prints 0 failed. Evidence: the check prints only `src/input/filter.rs` and `src/input/mod.rs`, the interposer that takes a stray colour-scheme report out, which `implementation-summary.md` lists with its reader; `cargo test --locked --test pty_smoke` 34 passed, 0 failed.
- [x] T017 Remove light goldens and light-only tests: light frames in `tests/golden/*.txt` and the gallery, light cases in `golden.rs`, `gallery.rs`, `panes.rs`, `chat.rs`, `chat/support.rs`, `render_keys.rs`, `end_to_end.rs`, `pty_smoke.rs`, `src/keys/tests.rs` and the `src/lib.rs` test table, and light cases in the runtime vitest files (`$C/tests/`, `$C/src/`, `$R/tests/`). A test that exists only for light is deleted; a test with one light case loses that case. Verify: `rg -n -i 'light' $C/tests $R/tests | rg -v -i 'highlight|flight|REMOVED_THEME|light theme was removed'` prints nothing, both suites print 0 failed, and the dropped test count is in `implementation-summary.md`. Evidence: the amended AC-011 filter prints nothing; full cargo 1262 passed, 0 failed (1354 before, 92 fewer); vitest 1991 passed, 0 failed.
- [x] T018 Remove light pictures: `desktop/92-theme-list-light.png`, `desktop/104-chat-rows-light.png`, the theme-list pictures (`components/desktop/theme-list.png` and the terminal-screen theme-list frames), and their rows in `index.md` and `contact-sheet.html` (`$K/assets/screenshots/`). Verify: `find $K/assets -iname '*light*' ! -iname '*highlight*'` prints nothing and `rg -n -i 'light|theme-list' $K/assets/screenshots | rg -v -i highlight` prints nothing. Evidence: both checks print nothing; the two light pictures and `components/desktop/theme-list.png` are deleted with their rows.
- [x] T019 Remove light passages from the design files: `DESIGN.md` light sections and colour-table rows, `mockups.md`, `chat-mockups.md`, `design/README.md`, and point `tests/design_md.rs` at the dark table only (`$C/design/`, `$C/tests/design_md.rs`). Verify: `rg -n -i 'light' $C/design | rg -v -i 'highlight|flight'` prints nothing and `cargo test --locked --test design_md` prints 0 failed. Evidence: the check prints nothing; `cargo test --locked --test design_md` 2 passed, 0 failed.
- [x] T020 Remove light passages from the crate and skill docs: the crate `README.md`, every `src/*/README.md` and `tests/README.md`, `tests/chat/README.md`, `$K/runtime/README.md`, `$K/runtime/tests/README.md`, `$K/USER-GUIDE.md` (the `--theme light` example included), `$K/skilled-bot-status/references/terminal-screen.md`, `$K/assets/architecture-map.html` and `$K/THIRD-PARTY-NOTICES.md` where it names a light theme. Verify: the T022 sweep prints nothing for these paths. Evidence: the amended T022 sweep prints nothing for these paths.
- [x] T021 Remove light passages from the feature catalog and the playbook: `feature-catalog/terminal-screen/terminal-screen.md`; delete `manual-testing-playbook/terminal-screen/themes-and-theme-list.md` and its row in `manual-testing-playbook.md`; rewrite `crisp-panes.md`, `short-and-narrow-terminals.md`, `real-window-look.md`, `claude-code-look.md`, `markdown-and-code-rendering.md` and `conversations/chat-failed-send.md` for the dark page only (`$K/feature-catalog/`, `$K/manual-testing-playbook/`). Verify: `test -e $K/manual-testing-playbook/terminal-screen/themes-and-theme-list.md` exits 1 and the T022 sweep prints nothing for these paths. Evidence: `test -e` exits 1; BOT-067 and its index section are gone, and BOT-068, BOT-072 and BOT-129 are rewritten for the dark page.
- [x] T022 Sweep the /bots command docs and their runtime mirrors, then the whole footprint (`.skilled/commands/bots/`, `.opencode/commands/bots/`, `.claude/commands/bots/`). Verify: `rg -n -i 'light' .skilled/skills/system-skilled-bots .skilled/bin/bots.cjs .skilled/commands/bots .opencode/commands/bots .claude/commands/bots --glob '!**/node_modules/**' --glob '!**/target/**' | rg -v -i 'highlight|flight|slightly|loadLight|LIGHT_VERBS|lightListen|light set|light load|REMOVED_THEME|light theme was removed'` prints nothing, and `find $K -iname '*light*' ! -iname '*highlight*' -not -path '*/node_modules/*' -not -path '*/target/*'` prints nothing. Evidence: the sweep with the amended filter of AC-003 prints nothing, and the `find` prints nothing.
- [x] T002 Add the frame-writer guard (`$C/design/write-frames.sh`). Verify: with 11 changed frames and no `BOTS_FRAMES_ACCEPT`, the script exits non-zero and prints `refusing to copy` and the frame names. Evidence: with the packet copy changed in 11 frames the script exited 1 and printed `refusing to copy: 11 frames changed, more than 10` and the 11 frame names; the packet copy was restored byte-equal.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Split the rank's rest bucket into Scheduled, Done and Idle (`$C/src/state/attention.rs`). Verify: `cargo test --locked --lib attention` prints 0 failed with one case per group. Evidence: `Group` with six variants and `group_of` replace `rank`; `cargo test --locked --lib attention` 32 passed, 0 failed, with `each_bot_stands_in_the_first_group_that_holds` covering one bot per group.
- [x] T005 Read `bots list --json` on each refresh (`$C/src/update/reads.rs`). Verify: `cargo test --locked --lib reads` prints 0 failed with the board fixture. Evidence: `Surface::Board` is its own fetch after the merged read; `tests/fixtures/payloads/board.json` and a `list` verb in the fake CLI; `cargo test --locked --lib reads` 48 passed, 0 failed.
- [x] T006 Draw the grouped panel with folds and selection by bot id (`$C/src/screens/bot_panel.rs`, `$C/src/components/sidebar.rs`, `$C/src/components/group_heading.rs`). Verify: `cargo test --locked --test panes -- panel` prints 0 failed, a bot in two states drawn once. Evidence: 5 passed, 0 failed, including `panel_draws_a_failed_bot_that_asks_once_in_needs_you`.
- [x] T007 Replace the tab strip with the header line (`$C/src/components/header.rs`). Verify: `cargo test --locked --lib header` prints 0 failed with a zero-count case that draws no segment. Evidence: 9 passed, 0 failed, with `a_zero_count_draws_no_segment`; `tab_bar.rs` deleted with its keys.
- [x] T008 Set the selection tiers: band and bold in the focused zone, reverse video at 16 and mono, no `❯` (`$C/src/style/sheet.rs`). Verify: `cargo test --locked --test golden -- golden_tiers` prints 0 failed after review. Evidence: 1 passed, 0 failed after re-recording; the 62 `❯` in `tiers.txt` all stand in chat, composer and viewer frames as the operator's prompt, none in a panel or list frame.
- [x] T009 Route panel clicks through the draw's split function (`$C/src/update/mod.rs`). Verify: `cargo test --locked --test panes -- click` prints 0 failed. Evidence: 2 passed, 0 failed; `panel_hit_at` reads `bot_panel::hit_at`, the same `entries` the draw uses.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Review every changed frame by eye against the one-screen mockup, then re-record (`$C/tests/golden/`). Verify: `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` exits 0 and the changed frame names are in `implementation-summary.md`. Evidence: without the flag the script refused 38 changed frames; with it, exit 0; the 38 names are in `implementation-summary.md`.
- [x] T011 Re-run the light sweep after the panel work, so no light path came back with it (`$K`, `$C`). Verify: the T022 sweep prints nothing. Evidence: the amended sweep and the `find` print nothing.
- [x] T012 Run the whole gates (`$C`, `$R`). Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, vitest prints 0 failed, clippy exits 0. Evidence: cargo 1260 passed, 0 failed, 1 ignored, exit 0; vitest 1991 passed, 106 files, exit 0; fmt and clippy exit 0.
- [x] T023 Post-merge fix of the UI review's P1 (`review/review.md` F1): at 16 colours and in mono only the selection is reversed, so the page title names the bot in the bold title role (`$C/src/components/sidebar.rs`) and the welcome heading takes the band's weight (`$C/src/components/welcome.rs`). Verify: `cargo test --locked --test panes -- one_reverse_video_name_at_low_colour` prints 0 failed. Evidence: 1 passed on `618c5ce3bfe`; on the base `978bdedb803` the same test fails with two reversed `hello` runs (three with the welcome heading). The screenshot index line the light sweep flagged (F2) is reworded; `rg -n -i 'light\|theme-list' .skilled/skills/system-skilled-bots/assets/screenshots \| rg -v -i highlight` prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: frames reviewed by eye in the headless goldens and mockups; no real screen was photographed
- [x] The light sweep (T022, AC-003) prints nothing and `bots-ui --theme light` prints the one notice line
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: 8.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line.
- [x] CHK-003 [P1] The predecessor phase has landed and the baseline counts are recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Format and lint pass. Verify: `cargo fmt --check` exits 0 and `cargo clippy --locked --all-targets -- -D warnings` exits 0 in `$C`. Evidence: both exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff --cached -U0 | rg -n '^\+.*(019-|[Pp]hase [0-9]|T0[0-9]{2})'` prints nothing. Evidence: over the crate diff it prints three test literals only, run ids such as `20261201T000500Z-f`, which the pattern's `T0[0-9]{2}` matches; no comment.
- [x] CHK-012 [P1] Error handling follows the existing `Remote<T>` and exit-code patterns. Verify: code review of the diff names no new error path without a test. Evidence: the board read is a `Remote<Vec<BoardRow>>`; its failure keeps the rows and marks the panel title stale, tested in `the_board_reads_on_each_refresh_and_a_failure_keeps_its_rows`.
- [x] CHK-013 [P1] Code follows project patterns: glyphs and colours only in the sheet. Verify: `cargo test --locked --test architecture` prints `0 failed`. Evidence: 6 passed, 0 failed.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [x] CHK-021 [P0] The whole Rust and runtime suites pass. Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, and `npx vitest run --no-coverage` prints 0 failed. Evidence: 1260 passed, 0 failed; 1991 passed.
- [x] CHK-022 [P1] Goldens draw the static working glyph, never a spinner frame. Verify: `rg -c '[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]' $C/tests/golden/*.txt` prints 0 for every file. Evidence: `chat.txt` prints 9, the same 9 as at `HEAD` before this phase, so none came in with it; the other four files print nothing. The count predates this phase and is left as found.
- [x] CHK-023 [P1] No light theme path is left. Verify: the T022 sweep prints nothing.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff --cached | rg -n -i 'token|secret|password'` prints no added value. Evidence: the added lines print nothing.
- [x] CHK-031 [P0] Input validation: drawn text from the runtime is sanitized as before. Verify: `cargo test --locked --test panes -- sanitize` prints `0 failed`. Evidence: 1 passed, 0 failed; the panel's names and details pass through `printable`.
- [x] CHK-032 [P1] Auth/authz: N/A, the screen calls the same CLI verbs with the same identity filter, plus the read-only `list --json`.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [x] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing. Evidence: only the run-id literals named under CHK-011.
- [x] CHK-042 [P2] `design/README.md` names the guard and `BOTS_FRAMES_ACCEPT`. Verify: `rg -n 'BOTS_FRAMES_ACCEPT' $C/design/README.md` prints one line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: the new files are `bot_panel.rs`, `tests/panes/panel.rs` and the board fixture.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-12
<!-- /ANCHOR:summary -->

---
