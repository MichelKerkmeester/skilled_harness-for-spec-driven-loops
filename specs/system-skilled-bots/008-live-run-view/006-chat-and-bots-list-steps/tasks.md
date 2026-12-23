---
title: "Tasks: Phase 6: chat-and-bots-list-steps"
description: "Ordered tasks for progress.step, the bots list line, the chat step block and Alt+J and Alt+K inside the live view."
trigger_phrases:
  - "chat and bots list steps tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 6: chat-and-bots-list-steps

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.

Commands run from the worktree root. Short paths start at `.skilled/skills/system-skilled-bots/runtime/`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the files phase 005 made and note the names of the live store, step row, step count, follow start and view key context (`bots-tui/src/state/live.rs`). Verify: `ls .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/live.rs .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/step_row.rs .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/live.rs .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/live.rs` lists four files. A missing file blocks this phase. Result: all four files exist, and the names are used as built.
- [x] T002 Check that section 2 says of `kind`, `title` and `since` what `plan.md` section 3 says. Correct it only when a built name differs (`specs/system-skilled-bots/008-live-run-view/shared-contract.md`). Verify: `rg -n 'first line of the say text' specs/system-skilled-bots/008-live-run-view/shared-contract.md` prints one line. Result: the contract already says the same.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add `step?: RunStep | null` {kind, title, since} to `RunProgress` (`lib/activity.ts`). Verify: `cd .skilled/skills/system-skilled-bots/runtime && npm run typecheck` exits 0. Result: typecheck exits 0.
- [x] T004 Add `readRunStep`, `insideBotRun` and the `{ step }` option of `readRunProgress`, with `step` also on the empty `stdout.log` return. Refuse links and non-files. Keep the header comment true (`lib/run-control.ts`). Verify: `cd .skilled/skills/system-skilled-bots/runtime && npm run typecheck` exits 0. Result: typecheck exits 0.
- [x] T005 Pass `step: !insideBotRun(input.env ?? process.env)` in `liveRunsFor` (`lib/status.ts`). Verify: `rg -c 'insideBotRun' .skilled/skills/system-skilled-bots/runtime/lib/status.ts` prints 2. Result: rg prints 2.
- [x] T006 Test that a fixture steps file gives the running tool as `step` with an empty `stdout.log`, that `env: {SKILLED_BOT_RUN_ID: "x"}` gives none and that a half line plus an `end` record are handled. Pass `env: {}` in the happy case (`tests/run-control.vitest.ts`). Verify: `cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/run-control.vitest.ts` reports every test passed. Result: every test passes.
- [x] T007 Test that `progressLine`, `formatActivity` and `formatExplain` print the same text with and without a `step` (`tests/activity.vitest.ts`). Verify: `cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/activity.vitest.ts` reports every test passed. Result: every test passes.
- [x] T008 Test that `buildTimeline` keeps `step` and `formatTimeline` does not print it (`tests/timeline.vitest.ts`). Verify: `cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/timeline.vitest.ts` reports every test passed. Result: every test passes.
- [x] T009 Add `RunStep` and `step: Option<RunStep>` to `RunProgress` (`bots-tui/src/model.rs`). Verify: `cargo build --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml` reports only the literal in `state/attention.rs` as missing `step`, or exits 0. Result: the crate builds and clippy exits 0.
- [x] T010 Add `step: None` to the `RunProgress` literal in the test module (`bots-tui/src/state/attention.rs`). Verify: `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --lib attention` prints `test result: ok`. Result: the attention tests pass in the lib run, 767 passed.
- [x] T011 In `panel_detail`, give `News::Working` in the Working group the verb and title of `progress.step`, or `No new step for <span>` when `quiet_for` answers. The verbs are those of the step row of phase 005. `thinking` shows its title alone and `say` shows `Says` before its title. The age in front stays as phase 002 draws it. Run the text through `printable`. Leave `rerun working` and `second_line` as they are. Add a unit test with a step and one without (`bots-tui/src/components/sidebar.rs`). Verify: `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --lib sidebar` prints `test result: ok`. Result: all 25 sidebar tests pass.
- [x] T012 Add the head line and the step rows of a working run and the one line after it. Reuse the step row of phase 005. Test the narrow head (`bots-tui/src/components/timeline_event.rs`). Verify: `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --lib timeline_event` prints `test result: ok`. Result: all 10 timeline event tests pass.
- [x] T013 Push the extra `ChatLine` rows: 4 steps, 3 below 60 columns, under a working run, under `ChatLine::Working` during a send and above the reply for the held run (`bots-tui/src/layout/chat.rs`). Verify: `cargo build --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml` names only missing `match` arms in `screens/bot_page.rs`, or exits 0. Result: the crate builds and clippy exits 0.
- [x] T014 Draw the new rows in `timeline_line` and the working line branch (`bots-tui/src/screens/bot_page.rs`). Verify: `cargo build --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml` exits 0. Result: the crate builds and clippy exits 0.
- [x] T015 Start the follow for a shown working bot with the view closed, keep one at most, keep a scrolled window in place as `update/reads.rs:166-246` does and keep today rows when no steps come. Widen `wanted` as `plan.md` section 3 says (`bots-tui/src/update/live.rs`). Verify: `cargo clippy --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --all-targets -- -D warnings` exits 0. Result: clippy exits 0 with warnings denied.
- [x] T016 Bind Alt+J to `NextBot` and Alt+K to `PrevBot` in the live view context and reset the store for the new bot. Add the hint `Alt+J Next bot` after `Enter Open` in the `LIVE` bar of `bots-tui/src/components/footer_keys.rs`. When room is short this hint is dropped before `Enter Open` (`bots-tui/src/keys/live.rs`). Verify: `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --lib keys` fails only on row counts or golden text, or prints `test result: ok`. Result: all 41 key tests pass. `Alt+J Next bot` stands after `Ctrl+F Find`, as drawn, and leaves before `Enter Open`.
- [x] T017 Update the row counts and add a case that Alt+J keeps the view open and follows the next bot (`bots-tui/src/keys/tests.rs`). Verify: `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --lib keys` prints `test result: ok`. Result: 39 tests of `keys` pass, `alt_j_and_k_keep_the_live_view_open_on_another_bot` among them.
- [x] T018 Add panes tests: block at 80 columns, block at 59 columns, today rows with no steps, one follow at most, exit 2 keeps today rows, line above the reply, scrolled window holds still. Change the `child` tests of `bots-tui/tests/live.rs` to the wider rule of REQ-007: closing the view ends the read only when the shown bot does not work (`bots-tui/tests/panes/timeline.rs`). Verify: `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test panes timeline` prints `test result: ok`. Result: all timeline tests pass in the panes run, 100 passed. Two child tests hold the wider rule: of a working bot the child stays after the view closes, of a resting bot it ends.
- [x] T019 Add the row budget case: at 59x20 with a full block the page still draws the composer and at least five transcript rows (`bots-tui/tests/panes/budget.rs`). Verify: `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test panes budget` prints `test result: ok`. Result: all 4 budget tests pass.
- [x] T020 Record the new key rows and the footer of the live view frames only (`bots-tui/tests/golden/keys.txt`). Verify: `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test golden` prints `test result: ok` and `git diff --stat .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden` names only `keys.txt` and `panels.txt`. Result: 11 passed, and only `keys.txt` and `panels.txt` changed.
- [x] T021 Say what the second line and the chat block show and that Alt+J and Alt+K work in the live view (`.skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md`). Verify: `rg -n 'No new step' .skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md` prints at least one line. Result: prints one line, and the table of the live view has `Alt+J` and `Alt+K`.
- [x] T022 Add the same two facts to the key table and the screen text (`bots-tui/README.md`). Verify: `rg -n 'current step' .skilled/skills/system-skilled-bots/runtime/bots-tui/README.md` prints at least one line. Result: prints four lines, and the key table has `Alt+J` and `Alt+K`.
- [x] T023 Update the `run-control.ts` row (`lib/README.md`). Verify: `rg -n 'current step' .skilled/skills/system-skilled-bots/runtime/lib/README.md` prints one line. Result: rg prints one line.
- [x] T024 Add `progress.step` of a working activity row, with its three fields and the bot-run rule (`specs/system-skilled-bots/003-openbot-parity-build/contracts/cli-json.md`). Verify: `rg -n 'progress.step' specs/system-skilled-bots/003-openbot-parity-build/contracts/cli-json.md` prints at least one line. Result: rg prints one line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T025 Run the whole runtime suite (`runtime/package.json`). Verify: `cd .skilled/skills/system-skilled-bots/runtime && npm test` exits 0 with no failed test. Compare the count with a run before T003. Result: four shards of the suite gave 3672 passed, 0 failed and 10 skipped of 3682, and the typecheck exits 0.
- [x] T026 Run the crate format and lint gate (`bots-tui/Cargo.toml`). Verify: `cargo fmt --check --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml && cargo clippy --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --all-targets -- -D warnings` exits 0. Result: both exited 0 in the last gate of 2026-12-23.
- [x] T027 Run the whole crate tests (`bots-tui/Cargo.toml`). Verify: `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml` exits 0. Result: The last gate of 2026-12-23, on the tree with main merged in, had `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test` and the release build at exit 0, with 1,613 tests passed, 0 failed and 2 ignored.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line is left.
- [x] No `[B]` blocked tasks remaining Evidence: no task line of this file starts with `[B]`
- [x] Both gates pass from the final state. Evidence: 6,015 runtime tests and 1,613 app tests passed with 0 failed on 2026-12-23.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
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

A blocked task is marked `[B]` with the missing thing named on its line.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] The files of phase 005 exist (T001) Evidence: T001
- [x] CHK-002 [P0] The contract and `plan.md` agree on the step fields (T002) Evidence: T002. Phase 008 added `running` to both contracts
- [x] CHK-003 [P1] The runtime suite count before the change is written down Evidence: 3,672 passed and 10 skipped, in `../007-step-search-and-depth/scratch/baseline.md`
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck`, `cargo fmt --check` and `cargo clippy` exit 0 Evidence: all three exited 0 in the last gate of 2026-12-23.
- [x] CHK-011 [P0] `git diff --stat` adds no line to `Cargo.toml`, `Cargo.lock`, `package.json` or `package-lock.json` Evidence: the diff against 88e52e0408b names none of the four files
- [x] CHK-012 [P1] A broken steps file leaves the activity read working Evidence: `readRunStep` gives nothing for a link, a folder, a missing file and another version, in `tests/run-control.vitest.ts`
- [x] CHK-013 [P1] No new code comment names a spec path, a phase or a task id Evidence: a search in the changed source files finds none
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row in `acceptance-criteria.md` is Met or Superseded Evidence: ten rows are Met and AC-006 is Superseded by ADR-001.
- [x] CHK-021 [P0] The whole runtime suite and the whole crate tests pass Evidence: 6,015 runtime tests and 1,613 app tests passed with 0 failed in the last gate of 2026-12-23.
- [x] CHK-022 [P1] The 59 column cases pass Evidence: the 59 column tests of `timeline` and `budget` passed on 2026-12-23 at 01:52
- [x] CHK-023 [P1] The exit 2 and broken file cases pass Evidence: `an_old_runtime_keeps_the_rows_and_is_asked_once` passed at 01:51 and `tests/run-control.vitest.ts` had no failure at 01:41
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No step inside a bot run (T006) Evidence: AC-002
- [x] CHK-031 [P0] No step title in text output or channel text (T007, T008) Evidence: AC-003
- [x] CHK-032 [P0] Step text passes `printable` before it is drawn Evidence: `a_working_bots_line_names_its_step` draws a title with an escape code and U+202E as plain text
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan, tasks and the two contracts agree on the step fields Evidence: `spec.md`, `plan.md`, `tasks.md` and `../shared-contract.md` were compared on 2026-12-23. `contracts/cli-json.md` now gives the title of a thought and the field `running` as `stepTitle` and `readRunStep` in `lib/run-control.ts` do. Section 6.8 of the shared contract replaces the older words of its section 2
- [x] CHK-041 [P1] `terminal-screen.md` and the crate README name the new behavior Evidence: T021 and T022
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files are in a `mktemp -d` folder or in `scratch/` Evidence: the runtime tests make theirs with `mkdtemp`, and `git status` names no temporary file
- [x] CHK-051 [P1] Both are cleaned before completion Evidence: `scratch/` holds only `.gitkeep` and the tests remove their temp folders.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 9 | 9/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-23
<!-- /ANCHOR:summary -->

---
