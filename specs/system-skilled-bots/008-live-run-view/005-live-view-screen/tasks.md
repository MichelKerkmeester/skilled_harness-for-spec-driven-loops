---
title: "Tasks: Phase 5: live-view-screen"
description: "Ordered tasks for the follow reader, the step store, the step row, the Ctrl+T view, its frames and its speed check."
trigger_phrases:
  - "live view screen tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 5: live-view-screen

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at.

All commands run from the worktree root. APP is `.skilled/skills/system-skilled-bots/runtime/bots-tui`. Set the manifest path once per shell: `M=.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml`.

A test run counts only when it names at least one passed test. `0 passed` is a failure, because a wrong filter also prints `test result: ok`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read what phases 002 and 003 built. Compare the exit codes of `--follow`, its first error lines and its `end` outcome words with `../shared-contract.md` sections 1 and 2. Write them and phase 002's names for the one-screen layout into this phase's scratch notes. If the real shape differs from `../shared-contract.md`, stop and report (`specs/system-skilled-bots/008-live-run-view/005-live-view-screen/scratch/built-names.md`). Verify: `rg -c 'exit' specs/system-skilled-bots/008-live-run-view/005-live-view-screen/scratch/built-names.md` prints at least 1. Result: 5 lines name an exit. The codes and words match the contract, and the names of the one-screen layout are written down as built.
- [x] T002 Take the baseline of the whole crate before any change and add the test counts to the same notes (`specs/system-skilled-bots/008-live-run-view/005-live-view-screen/scratch/built-names.md`). Verify: `cargo test --locked --manifest-path $M` exits 0. Result: exit 0, 1,317 passed, 0 failed, 1 ignored in the shared worktree before the merge.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### Reader
- [x] T003 Add `StepRecord` and its parts, with a test for one line of each record type and one for unknown fields, an unknown type and `v` 2 (`APP/src/model.rs`). Verify: `cargo test --locked --manifest-path $M --lib step_record` prints `test result: ok`. Result: 2 tests pass in the whole suite of the merged crate (exit 0, 1,388 passed).
- [x] T004 Add `plain_output`, with a test for color codes, a carriage return, a tab, an OSC link and U+202E (`APP/src/text/mod.rs`). Verify: `cargo test --locked --manifest-path $M --lib plain_output` prints `test result: ok`. Result: 1 test passes in the same run.
- [x] T005 Add `follow_argv`, with a test for the plain form and for the form with `--run` and `--after` (`APP/src/cli/argv.rs`). Verify: `cargo test --locked --manifest-path $M --lib follow_argv` prints `test result: ok`. Result: 1 test passes in the same run.
- [x] T006 Write a sample run of about 40 lines: every record type, a failed command, an edit with a patch, cut output, two parallel calls, a `gap`, usage and `end`. Use invented names only (`APP/tests/fixtures/payloads/steps.jsonl`). Verify: `node -e "require('fs').readFileSync(process.argv[1],'utf8').trim().split('\n').forEach(JSON.parse)" .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/fixtures/payloads/steps.jsonl` exits 0. Result: every line parses, exit 0. The sample has 41 records.
- [x] T007 Teach the fake CLI `show --follow`. The plain scenario prints the sample and exits 0. `follow-hold` prints the first half, logs `fixture-follow-pid <pid>` and stays open. `follow-split` writes one line in two pieces. `follow-old` exits 2 with `bots: unknown option: --follow`. `follow-none` exits 4 with `bots: steps-not-kept: No steps were kept for this run.` `follow-break` exits 1 with `bots: steps-unreadable: EIO` after three lines, and goes on when `--after` is given. `follow-dead` exits 1 with `bots: follow-incomplete: run r1 has no end and its runner is gone` after three lines. Plain `show` stays as it is (`APP/tests/fixtures/bots`). Verify: `bash .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/fixtures/bots show --follow --jsonl --repo /tmp -- hello | tail -1` prints a line with `"type":"end"`. Result: the last line is the `end` record. The other scenarios run in the follow tests.
- [x] T008 Write `follow` and `follow_outcome`, and export them in `mod.rs`. Test the sample, a split line, a stop that leaves no process, the old CLI and each row of the exit table in `plan.md` section 3 (`APP/src/cli/follow.rs`). Verify: `cargo test --locked --manifest-path $M --lib follow` prints `test result: ok`. Result: 27 library tests with `follow` in their name pass.

### Store and messages
- [x] T009 Write `StepStore`, `LiveView` and `step_count`, and add `steps`, `live` and `live_unsupported` to `State`. Test the merge of a call with its result, the usage rule and the drop at step 2,001 (`APP/src/state/live.rs`). Verify: `cargo test --locked --manifest-path $M --lib state::live` prints `test result: ok`. Result: 8 tests pass.
- [x] T010 Add the two effects and the two messages (`APP/src/state/messages.rs`). Verify: `cargo check --locked --manifest-path $M` names only missing match arms in `src/data.rs`, `src/app.rs` and `src/update/mod.rs`. Result: the crate builds, and each missing match arm is written.
- [x] T011 Add `FollowWorker`, and return early for the two effects in `Worker::submit`. Test that a second job starts only after the first child is gone (`APP/src/data.rs`). Verify: `rg -c 'bots-ui-follow' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/data.rs` prints at least 1. The test runs with T021. Result: prints 1, and the worker tests pass.
- [x] T012 Give `App` the worker. Route both effects to it, stop it first in `shutdown` and let `takes_text` answer false while the live view is open, so fast keys are not taken for a paste (`APP/src/app.rs`). Verify: `rg -c 'FollowWorker|state.live' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs` prints at least 3. Result: prints 5, and the test that quitting leaves no follow child passes.

### Drawing one step
- [x] T013 Add `LIVE_PANEL_FROM` to `src/style/metrics.rs`, then write `areas` and `step_rows`. Test `areas` at 24x8, 59, 60, 99 and 100 columns and the folded rows of a failed command and of an edit at 40 and 80 columns (`APP/src/layout/live.rs`). Verify: `rg -c 'pub fn (areas|step_rows)' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/live.rs` prints 2. The tests run with T021. Result: prints 2, and 11 tests of the layout pass.
- [x] T014 Write `step_lines` and `head_line` with roles and glyphs of the style sheet only (`APP/src/components/step_row.rs`). Verify: `rg -n 'Color::|Modifier::|u\{' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/step_row.rs` prints nothing. Result: prints nothing, and 8 tests of the component pass.

### Keys and behavior
- [x] T015 Add `Context::Live`, `When::RunOpen` and the actions `OpenLive`, `LiveFold`, `LiveTop`, `LiveNewest` and `OpenRun`. Chain `LIVE_ROWS` into `rows()`, and rank its close key with the other ways out in `label_priority` (`APP/src/keys/mod.rs`). Verify: `rg -c 'LIVE_ROWS' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/mod.rs` prints at least 2. Result: prints 2. `label_priority` needed no edit, since the key runs `Close`, which already ranks with the ways out.
- [x] T016 Write the rows of the key table in `plan.md` section 3, part 9 (`APP/src/keys/live.rs`). Verify: `rg -c 'Context::Live' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/live.rs` prints at least 15. Result: prints 19, with `Alt+J` and `Alt+K` among them.
- [x] T017 Add the opening rows: `Main` with `When::BotShown` in `shell.rs` after `SHELL_SPLIT`, `Composer` in `chat.rs` and `Health` with `When::RunOpen` in `health.rs` (`APP/src/keys/shell.rs`). Verify: `rg -n "Ctrl\('t'\)" .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/health.rs` prints three lines. Result: prints three lines.
- [x] T018 Put the live view into `stack_of` after the health page and before the detail panel, and fill the new condition in `cond_with` (`APP/src/state/context.rs`). Verify: `rg -c 'Context::Live' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/context.rs` prints at least 1. Result: prints 1.
- [x] T019 Write `open`, `close`, the actions, the message handlers, `wanted` and `settle` as `plan.md` section 3, part 10 says (`APP/src/update/live.rs`). Verify: `rg -c 'fn (open|close|on_action|on_wheel|on_steps|on_ended|wanted|settle)\b' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/live.rs` prints 8. Result: prints 8.
- [x] T020 Route the new messages and actions, and call `settle` at the end of `update`. While the view is open the wheel scrolls it, `press_cell` gives nothing, a paste is dropped and a click acts only on the footer or on a panel that is drawn (`APP/src/update/mod.rs`). Verify: `cargo check --locked --manifest-path $M` exits 0. Result: the crate builds, and clippy with warnings denied exits 0.
- [x] T021 Run the unit tests of the parts that could not build alone before (`APP/src/data.rs`). Verify: `cargo test --locked --manifest-path $M --lib live` and `cargo test --locked --manifest-path $M --lib data` each print `test result: ok`. Result: 53 tests with `live` and 20 with `data` in their name pass.
- [x] T022 Add `Command::Live`, named `live`, after `Command::Health`, and run it in `src/update/shell.rs`. The key rows alone are not enough: a menu opened while typing lists no key entries. `OpenPalette` closes the view, as it closes help and health (`APP/src/state/palette.rs`). Verify: `cargo test --locked --manifest-path $M --lib palette` prints `test result: ok`. Result: 27 tests with `palette` in their name pass.

### Screen
- [x] T023 Draw the title, the strip of other bots, the steps, the marker lines and the status line, with the words of `plan.md` section 3 (`APP/src/screens/live_run.rs`). Verify: `cargo check --locked --manifest-path $M` exits 0. Result: the crate builds and all 31 live view tests pass.
- [x] T024 Call the view in `draw_shell` after the run detail and return before the page is laid out. Draw an open help panel over it. Use the view's region for help in `scroll_help` and `help_visible` too, so the last help page can be reached (`APP/src/screens/mod.rs`). Verify: `rg -c 'live_run::draw' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs` prints 1. Result: the count is 1 and the tests of help over the view and of the run detail pass.
- [x] T025 Add the mode `LIVE` and its hints to `bar`. `Esc Back` stays at every width from 24, through phase 002's rule for the key that must stay (`APP/src/components/footer_keys.rs`). Verify: `cargo test --locked --manifest-path $M --lib footer_keys` prints `test result: ok`. Result: the 12 footer tests pass, with `Esc Back` kept at every width from 24.

### Tests
- [x] T026 Add the gallery states of `step_row`: running, failed and folded, edit open, thinking, plan, denied and hostile text. Add its row to `STATES` in `tests/gallery.rs` (`APP/tests/gallery/states.rs`). Verify: `cargo test --locked --manifest-path $M --test gallery` prints `test result: ok`. Result: 5 gallery tests pass, with 9 states of `step_row`.
- [x] T027 Update the row counts, the Esc ladder and the composer key test. Check that `Ctrl+T` opens nothing in `Card`, `Overlay`, `Palette` and `Help` (`APP/src/keys/tests.rs`). `Card` changed, see ADR-001 in `decision-record.md`. Verify: `cargo test --locked --manifest-path $M --lib keys` prints `test result: ok`. Result: all 41 key tests pass.
- [x] T028 Write the shared live states in `tests/common/live.rs` and the flow tests named in `plan.md` section 5. Start their names with `open_and_close`, `child`, `hold`, `question`, `gaps`, `fold`, `reader`, `run_detail`, `mouse` and `new_run`, since the acceptance rows filter on them. The child tests read the logged process id and check that it is gone within 1 second (`APP/tests/live.rs`). Verify: `cargo test --locked --manifest-path $M --test live` prints `test result: ok`. Result: 31 passed, 0 failed, and the speed check is the one ignored test.
- [x] T029 Append the live frames to `panels_entries`, record them with `BOTS_GOLDEN_WRITE=1`, then read each new frame beside `../scratch/live-view/mockups/frames.txt`. An old frame may change only where it lists keys or menu entries (`APP/tests/golden.rs`). Verify: `cargo test --locked --manifest-path $M --test golden` prints `test result: ok`. Result: 11 passed. 17 live frames were recorded and read beside the drawings. The only old frames that changed are the failed questions read at 24 and 40 columns, which now name the cause in full.
- [x] T030 Add a test that sends `0x14` and waits for `LIVE`, then sends Esc and waits for the page (`APP/tests/pty_smoke.rs`). Verify: `cargo test --locked --manifest-path $M --test pty_smoke ctrl_t` prints `test result: ok`. Result: 1 passed.
- [x] T031 Add the ignored test `speed_check`. It fills the store with 2,000 steps, adds 10 records and draws at 160x50, 200 times. It prints the median and the slowest time and fails above 100 ms (`APP/tests/live.rs`). Verify: `cargo test --release --locked --manifest-path $M --test live speed_check -- --ignored --nocapture` prints the two times and `test result: ok`. Result: 1 passed, median 0.49 ms and slowest 4.4 ms of 200 rounds.

### Documents
- [x] T032 Add the live view to section 5 and say what each width shows (`APP/design/DESIGN.md`). Verify: `cargo test --locked --manifest-path $M --test design_md` prints `test result: ok`. Result: `DESIGN.md` has the steps view and what each width shows, and `design_md` passed in the last gate of 2026-12-23.
- [x] T033 Name twelve contexts, add the row `live` and a table of its keys (`.skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md`). Verify: `rg -c 'Twelve Contexts|live view' .skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md` prints at least 2. Result: prints 11. The reference names fourteen contexts, since phase 008 added more, with the row `live` and a table of its keys.
- [x] T034 Add the view and its keys, and say what can still slip through: a secret nobody stored, one shorter than 8 characters or one printed in pieces (`APP/README.md`). Verify: `rg -c 'Ctrl\+T' .skilled/skills/system-skilled-bots/runtime/bots-tui/README.md` prints at least 2. Result: prints 5, and the README names the three kinds of secret that can still show.
- [x] T035 Add each new file to the README of its folder, starting with the reader's. The folders are `cli`, `components`, `keys`, `layout`, `screens`, `state` and `update` under `src`, then `tests` and `tests/fixtures/payloads` (`APP/src/cli/README.md`). Verify: `rg -l 'follow.rs|step_row.rs|live.rs|live_run.rs|steps.jsonl' .skilled/skills/system-skilled-bots/runtime/bots-tui/src .skilled/skills/system-skilled-bots/runtime/bots-tui/tests -g README.md | wc -l` prints 9. Result: prints 9.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T036 Check the format and the lints (`APP/Cargo.toml`). Verify: `cargo fmt --check --manifest-path $M && cargo clippy --locked --manifest-path $M --all-targets -- -D warnings` exits 0. Result: The last gate of 2026-12-23, on the tree with main merged in, had `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test` and the release build at exit 0, with 1,613 tests passed, 0 failed and 2 ignored.
- [x] T037 Run the whole crate suite and compare the counts with T002. If a frame of `design/mockups.md` or `design/chat-mockups.md` is red, look at it first. Then run `bash APP/design/write-frames.sh`, which also writes the two copies (`APP/Cargo.toml`). Verify: `cargo test --locked --manifest-path $M` exits 0 with no failed test. Result: The last gate of 2026-12-23, on the tree with main merged in, had `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test` and the release build at exit 0, with 1,613 tests passed, 0 failed and 2 ignored. The start was 1,317 passed. `write-frames.sh` ran at exit 0 on 2026-12-23 and changed no file, and both `diff` commands of the workflow printed nothing.
- [x] T038 Check that the documents under `design/` still equal their copies (`.github/workflows/bots-runtime.yml`, step "Keep the shipped design copy equal to the packet copies"). Verify: the two `diff` commands of that step print nothing. Result: `write-frames.sh` ran at exit 0 on 2026-12-23 and changed no file, and both `diff` commands of the workflow printed nothing.
- [x] T039 Open the release build in tmux at 40x24, 80x24 and 120x36 against the fake CLI. Press `Ctrl+T`, `Up`, `Enter`, `End` and `Esc`. Close the tmux server afterwards (`APP/tests/fixtures/bots`). Verify: `tmux capture-pane -p` shows `LIVE` in the footer at each size, and after `Esc` the page as before. Done on 2026-12-23 with the release build of 03:26: `LIVE` stood in the footer at all three sizes and the page after `Esc` equalled the page before it, running seconds aside.
- [x] T040 Check that no fake child is left (`APP/tests/fixtures/bots`). Verify: `pgrep -f 'fixtures/bots.*--follow'` prints nothing. Seen once: `pgrep` printed nothing on 2026-12-23 at 01:57. It printed nothing again after T039 on 2026-12-23 and none of the 73 stored follow processes was alive.
- [x] T041 Fill the evidence of every row (`specs/system-skilled-bots/008-live-run-view/005-live-view-screen/acceptance-criteria.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/008-live-run-view/005-live-view-screen --strict --quiet` prints `RESULT: PASSED`. Result: every row holds its evidence, none is open and strict validation passes.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line is left.
- [x] No `[B]` blocked tasks remaining Evidence: no task line of this file starts with `[B]`
- [x] The recorded frames at eight widths and the speed check's printed times are named in `acceptance-criteria.md` Evidence: AC-005 names the widths and AC-011 names 0.49 ms and 4.4 ms
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Shapes and places**: See `../shared-contract.md`
- **Operator answers**: See `../decision-record.md`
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
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Phase 002 passed its crate gate Evidence: phase 002 is closed on the same gate.
- [x] CHK-002 [P0] The exit codes of `--follow` are written down (T001) Evidence: `scratch/built-names.md` holds the table of T001
- [x] CHK-003 [P1] The baseline test counts are written down (T002) Evidence: 1,317 passed, 0 failed, 1 ignored, in `scratch/built-names.md`
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Format and lints pass with warnings denied Evidence: both exited 0 in the last gate of 2026-12-23.
- [x] CHK-011 [P0] `tests/architecture.rs` passes with its tables and debt lists unchanged Evidence: `tests/architecture.rs` passed in the last gate of 2026-12-23.
- [x] CHK-012 [P1] `git diff APP/Cargo.toml APP/Cargo.lock` prints nothing Evidence: the diff against 88e52e0408b names neither file
- [x] CHK-013 [P1] No comment names a spec path, a phase, a requirement or a task Evidence: a search for such names in the files this phase made finds none
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of `acceptance-criteria.md` is `Met` Evidence: every row is Met or Superseded. AC-007 is superseded, see CHK-040.
- [x] CHK-021 [P0] The whole crate suite passes from the final state Evidence: 1,613 passed, 0 failed and 2 ignored in the last gate of 2026-12-23.
- [x] CHK-022 [P1] The view was opened in tmux at three sizes Seen on 2026-12-23 at 40x24, 80x24 and 120x36 (T039)
- [x] CHK-023 [P1] The speed check ran in a release build and its times are written down Evidence: median 0.49 ms and slowest 4.4 ms on 2026-12-23 at 00:31. Phase 008 changed the drawing after that
- [ ] CHK-024 [P2] The operator tried `Ctrl+T` in his own terminals Deferred to the operator: only a person can try it in his own terminals.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The hostile text state draws no escape code, control character or direction mark Evidence: the state stands in the gallery, and `gallery` passed in the last gate of 2026-12-23.
- [x] CHK-031 [P0] `rg -n 'std::fs|File::open' APP/src/cli/follow.rs APP/src/state/live.rs APP/src/update/live.rs` prints nothing The search prints one line, 314 of `src/cli/follow.rs`. It reads a log inside the test module, which starts at line 264. So the code of the app opens no file, but the search as written prints a line. Accepted by the lead: the check is about the code of the app and that line is test code
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` agree with the code as built Evidence: `plan.md` was brought in line with the code on 2026-12-23. The two places where `spec.md` differed, Markdown and the words of a failed read, stand in ADR-001 of `decision-record.md` with a pointer in `spec.md`
- [x] CHK-041 [P1] `DESIGN.md`, `terminal-screen.md` and the README files name the view and its keys Evidence: T033 to T035 and the steps view in section 5 of `DESIGN.md`
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Notes stand in this phase's `scratch/` only Evidence: the folder holds its documents and `scratch/built-names.md`
- [x] CHK-051 [P1] No temporary folder and no tmux server of this work is left Evidence: looked at on 2026-12-23 after the last terminal check. No tmux server and no measuring file of this work is left.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 9 | 9/9 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-23. The P2 item needs the operator
<!-- /ANCHOR:summary -->
