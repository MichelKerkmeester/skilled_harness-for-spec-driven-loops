---
title: "Tasks: Phase 8: design-perfection"
description: "Ordered tasks for the finished design: the runtime items, the app items, the security review, the design rounds and the gate."
trigger_phrases:
  - "design perfection tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 8: design-perfection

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

All commands run from the worktree root. RT is `.skilled/skills/system-skilled-bots/runtime`, APP is `RT/bots-tui` and HUB is `.skilled/skills/system-skilled-bots`. `V <files>` and `C <filter>` are the two test commands of `scratch/build-graph.md` section 1. A build task carries the id of its item there. That file has all its files, what it waits for and its drawing sections. The task here names the main file.

A test run counts only when it names at least one passed test.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Compare section 6 with what the review of the permission store left behind and correct the section first where a name differs (`specs/system-skilled-bots/008-live-run-view/shared-contract.md`). Verify: `rg -n "refuse\('" .skilled/skills/system-skilled-bots/runtime/lib/standing-permission.ts` prints only reasons that section 6.4 names or says will go. Evidence: the command prints 13 of the 15 reasons of section 6.4 and six `grant-*` refusals. The other two reasons, `full-access` and `unsafe-state-folder`, come from `placeBlock`. Five of the six stood nowhere in section 6, so section 6.4 names all six now. The order of `because` in that section now follows `standingReach`: `details-change` before `no-place` and `plan` before `kind-unknown`. A text search found every other new name of section 6 in `RT/lib`.
- [x] T002 Write the counts of the last whole run of both suites into the notes, without a new run (`specs/system-skilled-bots/008-live-run-view/008-design-perfection/scratch/baseline.md`). Verify: `rg -c 'passed' specs/system-skilled-bots/008-live-run-view/008-design-perfection/scratch/baseline.md` prints at least 2. Evidence: the command prints 6. Crate 1,411 passed, 2 failed and 2 ignored in the last whole run, in a copy. Runtime 3,672 passed, 0 failed and 10 skipped.
- [x] T003 Check that the live view screen, the step rows and the search stand in the worktree, before the first app item (`APP/src/screens/live_run.rs`). Verify: `ls .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/live_run.rs .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/live.rs` lists both. Evidence: `ls` lists both files. The step rows stand in `APP/src/components/step_row.rs` and the search in `APP/src/update/live.rs`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### Runtime
- [x] T004 R1: Build the permission store with its one check, the table of command kinds, `covers` and `actionDigest` (`RT/lib/standing-permission.ts`). Verify: `V tests/command-kinds.vitest.ts tests/standing-permission.vitest.ts tests/action-kind.vitest.ts tests/state-root.vitest.ts` reports every test passed. [VERIFIED_AT:8c73ac10747, uncommitted tree] Evidence: the Verify command exited 0 with 4 files and 205 tests passed, `npm run typecheck` exited 0. The runner asks `answeringGrantStands` since T005. `RT/lib/standing-permission.ts` and its test changed once more at 01:46. No report names a run that surely read that version, so T032 has to confirm it.
- [x] T005 R2: Store what a question asks for and tell the next run the truth about the answer (`RT/lib/needs-you.ts`). Verify: `V tests/question-kind.vitest.ts tests/needs-you.vitest.ts tests/approval-run-path.vitest.ts tests/dispatch.vitest.ts` reports every test passed. [VERIFIED_AT:8c73ac10747, uncommitted tree] Evidence: the Verify command ran once with 137 of 140 tests passed, the 3 failures were expectations in `tests/dispatch.vitest.ts`. After the repair `V tests/dispatch.vitest.ts tests/standing-permission.vitest.ts tests/pull-request.vitest.ts` exited 0 with 184 tests passed, `npm run typecheck` exited 0. The other three files of the Verify command passed in the first run and were not run again. The whole runtime run of 01:41 shows no red test in these files. This is the evidence of AC-003 and AC-007. Open: `pauseWithNotice` in `RT/lib/spend-window.ts` still passes no `notice`, so a spend stop is stored as `failure` and its own card never opens.
- [x] T006 R3: Build `--hold`, `--take-back`, `--shown` and the new refusals (`RT/lib/answer.ts`). Verify: `V tests/answer.vitest.ts tests/request-queue.vitest.ts tests/take-back.vitest.ts` reports every test passed. [VERIFIED_AT:8c73ac10747, uncommitted tree] Evidence: the Verify command exited 0 with 3 files and 185 tests passed, `npm run typecheck` exited 0. The options stand in the library. `bots answer` in `.skilled/bin/bots.cjs` takes them since T012.
- [x] T007 [P] R4: Bind a proposal to the bytes of its draft and refuse characters nobody can see (`RT/lib/skill-proposal.ts`). Verify: `V tests/skill-proposal.vitest.ts tests/memory.vitest.ts tests/fixture-candidate.vitest.ts` reports every test passed. [VERIFIED_AT:8c73ac10747, uncommitted tree] Evidence: the Verify command exited 0 with 3 files and 74 tests passed, `npm run typecheck` exited 0. The runner refuses a hidden fact too since T005.
- [x] T008 [P] R5: Write the one text of an approval in a chat (`RT/lib/approval-text.ts`). Verify: `V tests/approval-text.vitest.ts` reports every test passed. [VERIFIED_AT:8c73ac10747, uncommitted tree] Evidence: the Verify command exited 0 with 1 file and 39 tests passed, `npm run typecheck` exited 0. Every chat uses the text since T009.
- [x] T009 R6: Use that text in every chat and let a pass wait for a held answer (`RT/lib/delivery.ts`). Verify: `V tests/delivery.vitest.ts tests/conversation.vitest.ts tests/channel-approval.vitest.ts tests/drain-hold.vitest.ts` reports every test passed. [VERIFIED_AT:8c73ac10747, uncommitted tree] Evidence: the Verify command ran once with 174 of 175 tests passed, the one failure was an old expectation in `tests/channel-approval.vitest.ts`. After its repair `V tests/channel-approval.vitest.ts tests/channel-transports.vitest.ts` exited 0 with 214 tests passed and `npm run typecheck` exited 0. The other three files of the Verify command passed in the first run and were not run again. The terminal chat got the new text with T012. The whole runtime run of 01:41 shows no red test in these files. This is the evidence of AC-008 with the 310 tests of T030.
- [x] T010 [P] R7: Measure the change of a run without git inside its tree (`RT/lib/run-changes.ts`). Verify: `V tests/run-changes.vitest.ts tests/run-steps-diff.vitest.ts` reports every test passed. [VERIFIED_AT:8c73ac10747, uncommitted tree] Evidence: the Verify command exited 0 with 2 files and 18 tests passed, `npm run typecheck` exited 0. `bots runs show` prints the change since T012. On this repository (162,487 files) at a high load the measurement took 15 to 25 seconds. The limit is 30 seconds since L004 in `../decision-record.md`. An idle machine was not measured.
- [x] T011 R8: Add the small fields for the list, the steps and another repository (`RT/lib/status.ts`). Verify: `V tests/status.vitest.ts tests/run-control.vitest.ts tests/run-steps.vitest.ts` reports every test passed. [VERIFIED_AT:8c73ac10747, uncommitted tree] Evidence: the Verify command exited 0 with 3 files and 123 tests passed, `npm run typecheck` exited 0. `tests/cli-logic.vitest.ts` was brought in line with T035.
- [x] T012 R9: Print and take all of it in the command (`.skilled/bin/bots.cjs`). Verify: `V tests/cli-questions.vitest.ts tests/cli-golden-output.vitest.ts tests/timeline.vitest.ts` reports every test passed. [VERIFIED_AT:8c73ac10747, uncommitted tree] Evidence: the Verify command exited 0 with 3 files and 25 tests passed, `npm run typecheck` exited 0. The facts of a question are worked out in `RT/lib/question-facts.ts`, a new file. `RT/tests/payload-contract.vitest.ts` got the new keys with T035.
- [x] T013 R10: Bring contracts, guides and the approval ladder in line (`HUB/USER-GUIDE.md`). Verify: `V tests/doc-truth-markers.vitest.ts` reports every test passed. [VERIFIED_AT:8c73ac10747, uncommitted tree] Evidence: the Verify command exited 0 with 1 file and 9 tests passed. The three contracts of packet 003, the user guide, the architecture, the library readme, the approval ladder, the run mode reference and the catalog page were compared with the runtime code by reading. The guide text on the card and its keys follows the drawings and was not tried in the app. Two manual tests under `HUB/manual-testing-playbook/conversations/` were not changed.
- [x] T035 R11: Bring the older runtime tests that no other item owns in line with the new rules (`RT/tests/runner.vitest.ts`). Verify: `V tests/runner.vitest.ts tests/approval-narrowing.vitest.ts tests/cli-chat.vitest.ts tests/team-roles.vitest.ts` reports every test passed. [VERIFIED_AT:8c73ac10747, uncommitted tree] Evidence: the Verify command exited 0 with 4 files, 185 tests passed and 1 skipped. Three more older tests with no owner were updated too: `RT/tests/payload-contract.vitest.ts` and `RT/tests/cli-logic.vitest.ts` passed (the frozen shape was written again with `UPDATE_PAYLOAD_SHAPES=1`, `fixtureLag` stays empty and the plain shape comparison was not run after the write), `RT/tests/channel-email.vitest.ts` then passed 18 of 18. The sample `APP/tests/fixtures/payloads/inbox.grant.json` carries the new fields. No Rust test and no typecheck was run for this task.

### App
- [x] T014 A0: Prepare the seams: module lines, state fields and the names of the new actions (`APP/src/state/mod.rs`). Verify: `cargo check --locked --all-targets --manifest-path $M` exits 0. Evidence: the module lines, the state fields `card`, `permissions` and `elsewhere`, `Context::Permissions`, `Context::Elsewhere` and 13 action names are in. `--lib card shown key_fit` 97 passed, `--lib keys::` 41 passed, `--test architecture` 6 passed. The lead added the two missing arms to `tests/render_keys.rs`, and the command exits 0.
- [x] T015 [P] A1: Build the card as a model (`APP/src/state/card.rs`). Verify: `C --lib card` prints `test result: ok` with at least one passed test. Evidence: the file was run in a scratch crate that includes it by path (`cargo test --offline --lib card`: 48 passed, 0 failed, exit 0; `cargo clippy --offline --all-targets -- -D warnings` exit 0; `rustfmt --check` exit 0). In the app crate `--lib card shown key_fit` printed 97 passed with T014 and the whole library 827 passed with T028.
- [x] T016 [P] A2: Draw a bot's text by name (`APP/src/text/shown.rs`). Verify: `C --lib shown` prints `test result: ok` with at least one passed test. Evidence: the file was run in a scratch crate that includes it by path (`cargo test --offline --lib shown`: 16 passed, 0 failed, exit 0; `cargo clippy --all-targets -- -D warnings` exit 0; `rustfmt --check` exit 0). In the app crate `--lib card shown key_fit` printed 97 passed with T014.
- [x] T017 [P] A3: Build the one rule of the footer (`APP/src/components/key_fit.rs`). Verify: `C --lib key_fit` prints `test result: ok` with at least one passed test. Evidence: `src/components/key_fit.rs`. On a scratch copy of the crate with the one line `pub mod key_fit;` added, `cargo test --lib key_fit` printed `test result: ok. 8 passed` and `--test architecture` `6 passed`. The module line is in since T014, where `--lib card shown key_fit` printed 97 passed.
- [x] T018 A4: Read and send the new fields and teach them to the fake command (`APP/src/model.rs`). Verify: `C --test cli_client` prints `test result: ok` with at least one passed test and `cargo check --locked --all-targets --manifest-path $M` exits 0. Evidence: `cargo test --locked --test cli_client` printed `test result: ok. 28 passed; 0 failed`, `cargo check --locked --all-targets` exit 0 and `--lib cli:: data::` 79 passed. `payload-contract.vitest.ts`: the `fixtureLag` case passed with the emptied list, the two shape cases failed then, because the runtime printed `grants` as null. T035 repaired the sample and the shape.
- [x] T019 A5: Change inks, stand-ins and the sheet (`APP/design/DESIGN.md`). Verify: `C --test design_md` prints `test result: ok` with at least one passed test. [VERIFIED_AT:8c73ac10747, uncommitted tree] Evidence: `C --test design_md` exited 0 with 4 passed, `--lib style::` exited 0 with 29 passed. No ink changed. Stand-ins are in `src/style/sheet.rs` and `ascii.rs`, the rows of drawing 1.6 are in `design/DESIGN.md`. The words and marks of the other screens came with their own tasks.
- [x] T020 A6: Draw the card with its evidence (`APP/src/components/question_card.rs`). Verify: `C --test card_frames` prints `test result: ok` with at least one passed test. Evidence: `cargo test --locked --test card_frames` prints `test result: ok. 24 passed; 0 failed` and exits 0. `cargo test --locked --lib -- layout::overlay layout::chat components::question_card screens::bot_page` prints `test result: ok. 31 passed; 0 failed` and exits 0. The rows are compared with the drawings of 2.2 to 2.10. Where a drawing at 32 columns spends its blank rows another way, only the rows with words are compared. The running app uses the card since T028. This test did not run again after that.
- [x] T021 A7: Build the keys, the lock, the words and the states after sending (`APP/src/update/overlay.rs`). Verify: `C --test answer_flow` prints `test result: ok` with at least one passed test. Evidence: `cargo test --locked --test answer_flow` prints `test result: ok. 59 passed; 0 failed` and exits 0 on the drawn card. The tests hand the card's own actions to the reducer. `src/update/mod.rs` routes them since T028. This test did not run again after that.
- [x] T022 A8: Repair header, footer and key words (`APP/src/components/footer_keys.rs`). Verify: `C --lib keys` and `C --test render_keys` each print `test result: ok` with at least one passed test. Evidence: `cargo test --locked --lib` prints `test result: ok. 827 passed; 0 failed`, the key tests included, and `--test render_keys` prints `test result: ok. 118 passed; 0 failed`, both exit 0. The card, menu, help and permission tests were brought in line with T028.
- [x] T023 A9: Build the page of permissions and the page of another repository (`APP/src/components/permissions_page.rs`). Verify: `C --test permissions` prints `test result: ok` with at least one passed test. Evidence: `cargo test --locked --test permissions` prints `test result: ok. 17 passed; 0 failed` and exits 0. The page equals the drawing row by row at 120, 80, 60, 46 and 32 columns. Both pages are reached from the running app since T028. This test did not run again after that.
- [x] T024 A10: Repair the groups and rows of the bots list (`APP/src/state/attention.rs`). Verify: `C --lib state::attention` and `C --test panes panel` each print `test result: ok` with at least one passed test. Evidence: `cargo test --locked --lib -- state::attention components::sidebar screens::bot_panel components::group_heading` prints `test result: ok. 48 passed; 0 failed` and exits 0. `cargo test --locked --test panes panel::` prints `test result: ok. 9 passed; 0 failed`. The wider filter had one red test in `tests/panes/tabs.rs`, which T036 changed. The whole `--test panes` printed 109 passed and 0 failed at 02:50. Rows under `ELSEWHERE` can be chosen since T028.
- [x] T025 A11: Repair Health, run detail, menu and help (`APP/src/state/health.rs`). Verify: `C --lib health`, `C --lib palette` and `C --lib help` each print `test result: ok` with at least one passed test. Evidence: `cargo test --locked --lib health` printed `test result: ok. 16 passed; 0 failed`, `--lib palette` 29 passed and `--lib help` 9 passed, all exit 0. The menu entry `no questions`, the key `i Show ids` of Health and the end of `y` in the menu came with T028. No test holds Health against the bots list bot by bot (AC-017).
- [x] T026 A12: Show thinking and steps in the steps view (`APP/src/components/step_row.rs`). Verify: `C --test live` prints `test result: ok` with at least one passed test. Evidence: `cargo test --locked --test live` prints `test result: ok. 36 passed; 0 failed; 1 ignored` and exits 0. The ignored one is a speed measurement that was not run. `cargo test --locked --lib -- live step_row markdown` prints `test result: ok. 113 passed; 0 failed` and exits 0. The step rows equal the drawings at 80, 46 and 32 columns. `src/update/mod.rs` routes `Ctrl+C` and `Ctrl+O` to the steps view since T028. This test did not run again after that.
- [x] T027 A13: Show thinking, answers and a finished run in the talk (`APP/src/layout/chat.rs`). Verify: `C --test panes timeline` and `C --test panes budget` each print `test result: ok` with at least one passed test. Evidence: `cargo test --locked --test panes timeline` prints `test result: ok. 31 passed; 0 failed` and `--test panes budget` prints `test result: ok. 4 passed; 0 failed`, both exit 0. The library tests of the changed modules print 72 passed and `cargo check --locked --all-targets` exits 0. The rows of 4.2 equal the drawing at 80, 60, 46 and 32 columns, those of 4.5 and of the four answers of 2.11 at 80, 46 and 32. The step count in the tests is 5 in place of 38. The stop question, the way back by click and a click on a run came with T028. The whole `--test panes` printed 109 passed at 02:50.
- [x] T028 A14: Wire it all: letters, guest cards, `Ctrl+C`, `Ctrl+N`, `Ctrl+X` and the first screen (`APP/src/update/mod.rs`). Verify: `C --test card_opens`, `C --lib attention`, `C --test chat` and `C --test render_keys` each print `test result: ok` with at least one passed test. Evidence: `--test card_opens` prints 17 passed, the whole library 827 passed with `attention` in it (43 passed alone) and `--test render_keys` 118 passed, each exit 0 at 02:20. `--test chat` had 24 red recorded frames then. T029 recorded them anew and it prints `ok. 228 passed; 0 failed`, exit 0 at 02:34. Files of the app changed after these runs, so T032 has to confirm them.
- [ ] T029 A15: Record the frames and bring the drawings of the app and the manual tests in line (`APP/tests/golden/panels.txt`). Verify: `C --test golden` and `C --test gallery` each print `test result: ok` with at least one passed test. Open: waits for the last gate. Result of `golden` and `gallery`: @@GATE@@. The three style entries nothing draws are gone from `APP/src/style/`. `golden` records the card and the steps at 46 columns and the thought in the chat at 120, 80, 46 and 32. The mockups and the manual tests were written again. Still open after the gate: the frames that AC-011 names were not held against their drawings, and `design/chat-mockups.md` says twice `Enter to type`, which the box no longer reads.
- [ ] T036 A16: Bring the other tests of the app in line with the new words and keys (`APP/tests/panes.rs`). Verify: `C --test panes`, `C --test pty_smoke`, `C --test end_to_end` and `C --test architecture` each print `test result: ok` with at least one passed test. Open: waits for the last gate. Result of the four targets: @@GATE@@. The causes of the red tests are repaired, by reading: `after_an_answer_the_bots_next_question_waits_to_be_asked_for` holds that the next card no longer opens by itself, so `You said yes` can stand. `layout/chat/talk.rs`, `layout/overlay/card.rs` and `state/card.rs` no longer import `style::sheet`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T030 S1: Review the security of the permissions by a person who did not write them, try the attacks of `scratch/build-graph.md` section 7 and repair P0 and P1 (`specs/system-skilled-bots/008-live-run-view/008-design-perfection/scratch/rounds/security.md`). Verify: `rg -c '^\| [0-9]+ ' specs/system-skilled-bots/008-live-run-view/008-design-perfection/scratch/rounds/security.md` prints 20 and no row is open with P0 or P1. [VERIFIED_AT:8c73ac10747, uncommitted tree] Evidence: the Verify command printed 20 and no row is open with P0 or P1. This is the evidence of AC-012. The reviewer was an agent that wrote none of this code, no human has read it. Four P1 faults were repaired. `V tests/command-kinds.vitest.ts tests/standing-permission.vitest.ts tests/approval-text.vitest.ts tests/answer.vitest.ts` exited 0 with 4 files and 310 tests passed, `tsc --noEmit` exited 0. A command with `$` gets `not-listed`, and so do `git clean`, `printf` and `for`. The finding O2 was closed after the review with the change of 01:46.
- [x] T031 Run the design rounds: two strict reviewers hold the frames and the code against the drawings, then repairs. At most 8 rounds. A round that repairs no P0 and no P1 ends the loop and its findings become follow-ups (`specs/system-skilled-bots/008-live-run-view/008-design-perfection/scratch/rounds/`). Verify: `ls specs/system-skilled-bots/008-live-run-view/008-design-perfection/scratch/rounds | rg -c '^round-'` prints 1 to 8 and the last report names two verdicts or the exit without progress. Evidence: the Verify command counts 4 reports, `round-1.md` to `round-4.md`, and the last one names two verdicts, 8 and 9 of 10. The rounds before it had 7 and 7, 8 and 8, 8 and 8. Round 4 found one P1 on each side and no P0. Both were repaired after it with a test. The lead ended the rounds there, 4 of at most 8. So the loop did not end on two reviews without P0 and P1 or on a round without a repair, and no fifth round read the last repairs. AC-023 stays `Unmet` for that reason.
- [ ] T032 G1: Run the whole gate once with `LEAD_GATE=1` in front of the queue command and compare the counts with T002 (`RT/package.json`). Verify: `npm run typecheck`, `npm test`, `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings` and `cargo test --locked` each exit 0 with 0 failed tests. Open: the last gate has not run on the final state. Result: @@GATE@@. The last whole runtime run before it started on 2026-12-23 at 01:41 with 4,006 passed, 27 failed and 10 skipped. The 27 were repaired in runs of their own files.
- [x] T033 Answer one question in a real terminal at 80 by 24 and at 46 by 24 against the fake command: read, choose Yes, change, No with words, send and take back (`APP/tests/fixtures/bots`). Verify: `tmux capture-pane -p` shows `Enter Send No` before and `Ctrl+X Take back` after it at both sizes. Done on 2026-12-23 at both sizes with the release build of 03:26: read, Yes, change, No with words, sent and taken back. The call log holds the whole text. The check named twelve faults, one of them serious, and they went to a repair.
- [ ] T034 Fill the evidence of every row (`specs/system-skilled-bots/008-live-run-view/008-design-perfection/acceptance-criteria.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/008-live-run-view/008-design-perfection --strict --quiet` prints `RESULT: PASSED`. Open: each row names its proof by file and test. 18 of 25 are `Met`, 17 of them once the last gate is green: @@GATE@@. AC-001, AC-010, AC-011, AC-017, AC-022, AC-023 and AC-025 are `Unmet` and name what is missing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`. Open: T029, T032, T034 and T036 wait for the last gate: @@GATE@@
- [x] No `[B]` blocked tasks remaining
- [x] The last report in `scratch/rounds/` is named in `acceptance-criteria.md`. It is `round-4.md`, in AC-023
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Drawings**: See `design/drawings.md`
- **Items, files and order**: See `scratch/build-graph.md`
- **Fields and stores**: See `../shared-contract.md` section 6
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

- [x] CHK-001 [P0] The names in section 6 of the shared contract agree with the store as reviewed (T001) [EVIDENCE: T001, section 6.4 names each reason and refusal]
- [x] CHK-002 [P0] The live view stands in the worktree before the first app item (T003) [EVIDENCE: T003, `ls` lists both files]
- [x] CHK-003 [P1] The test counts before the first change are written down (T002) [EVIDENCE: T002, `scratch/baseline.md`]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Typecheck, format and lints pass with warnings denied (T032) Open: waits for the last gate. Result: @@GATE@@
- [x] CHK-011 [P0] The app reads no kind, place or command out of a question text [EVIDENCE: `card_sort` and `card_ask` in `APP/src/state/overlay.rs` read `asks`, `kindShown`, `clash`, `standing` and `where` and no question text. Read at 02:55]
- [ ] CHK-012 [P1] `git diff --stat` names no change of `Cargo.toml`, `Cargo.lock`, `package.json` or `package-lock.json` Open: not true as written. `git diff --stat origin/main HEAD` names `Cargo.toml` of the app with one line: `serde_json` has the feature `raw_value` now. `src/cli/parse.rs` reads each question alone with it, a repair of round 3. The other three files are unchanged against main and no crate or package was added. The lead has to accept it or change the row.
- [x] CHK-013 [P1] No comment names a spec path, a phase, a requirement or a task [EVIDENCE: on 2026-12-23 `check-comment-hygiene.sh` ran over the 248 code files that differ from main at 974819a754f, exit 0 and no finding. Files changed after that commit need the check again]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row of `acceptance-criteria.md` is `Met` Open: 18 of 25 rows are `Met`, 17 of them once the last gate is green: @@GATE@@. 7 are `Unmet`.
- [ ] CHK-021 [P0] Both suites pass from the final state (T032) Open: waits for the last gate. Result: @@GATE@@
- [x] CHK-022 [P1] A question was answered in a real terminal at two sizes (T033) Done on 2026-12-23 at 80x24 and 46x24.
- [ ] CHK-023 [P2] The operator tried `Ctrl+N` and `Ctrl+X` in his own terminals Open: waits for the operator.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each caller of `answerItem` and each reader of the action was looked at, by the two searches in `plan.md` [EVIDENCE: `scratch/answer-callers.md` has a row for each of the 18 callers, the two of the factory among them, and for each reader of the action. Read on 2026-12-23, no fault found]
- [x] CHK-FIX-002 [P0] The attacks of `scratch/build-graph.md` section 7 each have a result [EVIDENCE: `scratch/rounds/security.md` section 1 has 20 rows with a result each]
- [x] CHK-FIX-003 [P1] The axes of `plan.md` each have a test or a written reason why not [EVIDENCE: `scratch/axes.md` has each value of the five axes with its test or the reason why there is none. The result of these tests is that of the last gate]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The security review has no open P0 and no open P1 (T030) [EVIDENCE: T030, no P0 and no P1 is open]
- [x] CHK-031 [P0] No permission can be given from a chat, inside a bot run or without a yes on an open question [EVIDENCE: `tests/standing-permission.vitest.ts` refuses a linked chat with `grant-terminal-only`, `tests/cli-questions.vitest.ts` refuses each form inside a bot run and `tests/answer.vitest.ts` refuses a no and an answered item. All passed on 2026-12-23]
- [x] CHK-032 [P0] A masked action is never approved and never stored as a permission [EVIDENCE: `takes no yes and no permission for an action with a hidden part` in `tests/answer.vitest.ts`, passed with T030]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] `spec.md`, `plan.md`, `tasks.md` and the shared contract agree with the code as built Open: `spec.md`, `plan.md` and `tasks.md` were compared with the code on 2026-12-23 and corrected. Section 6 of the shared contract still has statements that are out of date: it calls its shapes planned and says that no code has a field marked "New", it gives the pass 1 to 24 hours where the code takes 1, and it leaves out `yesNo`, `proposal.expected` and five refusals.
- [ ] CHK-041 [P1] `DESIGN.md`, `mockups.md`, `chat-mockups.md` and their copies show the new frames Open: the copies of `mockups.md` and `chat-mockups.md` in packet 003 are the same byte for byte. The frame tests compare the documents with the app: @@GATE@@. The text of `design/chat-mockups.md` still says `Enter to type` in two places.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Notes and round reports stand in this phase's `scratch/` only Open: the round reports stand in this `scratch/`. `leftover-code.md` and the workflow files of this phase stand in the `scratch/` of the parent.
- [ ] CHK-051 [P1] No process, terminal session or temporary folder of this work is left Open: on 2026-12-23 at 05:55 nine `bots-ui` processes of the terminal checks still ran out of the temporary folders of two sessions. They were left alone. Other workers are still at work.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 11 | 8/11 |
| P1 Items | 9 | 4/9 |
| P2 Items | 1 | 0/1 |

**Verification Date**: not closed. Last read on 2026-12-23, the gate is pending: @@GATE@@
<!-- /ANCHOR:summary -->
