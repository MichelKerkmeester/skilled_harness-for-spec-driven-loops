---
title: "Tasks: Phase 13: review-redesign-build"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "review redesign build tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 13: review-redesign-build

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

Every command runs from the worktree root. `C` is `.skilled/skills/system-skilled-bots/runtime/bots-tui`. `L` is `/Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/.state/openbot-build/suite-lock.sh`. `M` is this packet's `scratch/mockup-frames.md`. The gate is `cargo fmt --check --manifest-path $C/Cargo.toml`, `cargo clippy --locked --all-targets --manifest-path $C/Cargo.toml -- -D warnings` and `bash $L "$PWD" cargo test --locked --manifest-path $C/Cargo.toml`. A task tagged `(Mistral)` goes to Mistral 5 Flash max, and one tagged `(Astra)` to Astra 6.3 medium. Every implementation task ends with the gate green and the frames rewritten by `$C/design/write-frames.sh` and `BOTS_GOLDEN_WRITE=1`. A task that changes what the screen draws also retakes, once committed, every published screenshot under `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/` that shows the changed element, with the capture harness's `--only` (operator: "make sure screenshots get updated along the way").
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the crate baseline (`scratch/baseline-tests.txt`). Verify: the gate at `a4677d532ee` sums to 1,199 passed, 0 failed, 0 ignored. [VERIFIED_AT:a4677d532ee]
- [x] T002 Render the four mockups to plain-text target frames with their ink legend (`scratch/mockup-frames.md`). Verify: `rg -c '^### Mockup' $M` prints 4. [VERIFIED_AT:a4677d532ee]
- [x] T003 Record the release `pty_smoke` baseline (`scratch/baseline-tests.txt`). Verify: `cargo test --release --locked --manifest-path $C/Cargo.toml --test pty_smoke` exits 0 and its count is appended to the file. 35 passed, 0 failed. [VERIFIED_AT:dc0f3fddb44]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 (Mistral) A decision card opens with no row selected, so Enter with no cursor arms and sends nothing (`$C/src/state/overlay.rs`). Verify: a new `answer_flow` test pressing Enter twice on a fresh decision card asserts no answer written, and the gate is green. Test `a_fresh_card_ignores_two_enters` sits in `tests/render_keys.rs` beside the card harness. Gate 1,199 passed, 0 failed. [VERIFIED_AT:ab1977c92db]
- [x] T005 (Mistral) On the pinned card a digit, `y`, `n` or arrows then Enter pick an answer into a review state, Esc leaves review, and only Enter in review writes the reviewed answer. Repeated Enter while sending is ignored, and a refused answer keeps the pick (`$C/src/update/overlay.rs`, `$C/src/keys/overlay.rs`). Verify: `answer_flow` tests for pick-then-Enter (one answer written), `y` alone (nothing written), Esc in review (nothing written) and double Enter while sending (one answer written) pass. Tests sit in `tests/render_keys.rs` (`card_y_reviews_and_enter_sends_once`, `card_n_reviews_and_enter_sends_deny`, `card_esc_in_review_sends_nothing`, `card_second_enter_while_sending_is_ignored`). Gate 1,203 passed, 0 failed. [VERIFIED_AT:8442adc76bc]
- [x] T006 (Astra) Draw the card as mockup 2: the `DECISION  1 of N` top border, `<bot> asks` with the deadline at the right, the question in bold, `❯` and the selected-row band on the picked answer, then `REVIEW   <answer> for <bot>. Nothing sent yet.` and `Enter    Send <answer>    Esc    Change answer`, then `Sending <answer> to <bot>…` while sending and `✓ <answer> for <bot>` on landing (`$C/src/components/question_card.rs`, `$C/src/layout/overlay.rs`). Verify: the card's golden frame matches the card rows of mockup 2 in `$M`. The 120x36 armed card matches mockup 2 row for row; the sending line names the picked answer (`your answer` only when none is picked). Gate 1,208 passed, 0 failed. [VERIFIED_AT:75578d4a309]
- [x] T007 (Mistral) A deadline more than 24 hours away reads as a date (`Expires 24 Nov`) in the faint ink, one under 24 hours as `Expires in 12m` in the stale ink only within the last hour (`$C/src/text/age.rs`, `$C/src/components/question_card.rs`). Verify: unit tests for 26642 days, 23 hours and 12 minutes pass. Ran before T006 while Astra's usage limit reset. Gate 1,207 passed, 0 failed. [VERIFIED_AT:313c6dcda1f]
- [x] T008 (Mistral) While the card holds the keys the composer gives way to `Draft saved for <bot>. Close the question to resume writing.` in the faint ink, or `Close the question to write to <bot>.` with no draft, and the draft is back in the composer once the answer lands (`$C/src/screens/bot_page.rs`, `$C/src/components/composer.rs`). Verify: a `chat` test types a draft, opens a card, answers it and asserts the draft text is restored. The mode-keeping fix sits in `$C/src/update/lists.rs` (`open_card`), beyond the named files. Gate 1,210 passed, 0 failed. [VERIFIED_AT:be8e6a69975]
- [x] T009 (Mistral) After a failed read the page shows `Could not load <bot>`, the cause from the runtime's first stderr line through the printable filter, and `r Retry · d Technical details`, in place of `No messages yet`. A send from that page is refused with a note and writes nothing (`$C/src/components/empty_state.rs`, `$C/src/screens/bot_page.rs`, `$C/src/update/chat.rs`). Verify: `rg -c 'No messages yet. The last read failed' $C/src` prints nothing, and a `chat` test asserts a refused send writes no message. The notice row drops a read failure the page already states (`$C/src/layout/chat.rs`), so the cause is said once. Gate 1,212 passed, 0 failed. [VERIFIED_AT:6545b64e611]
- [x] T010 (Mistral) Add the question-chip band `#3a2a24`, the decision-card surface `#211e1d` and the error surface `#221a1a` to the sheet with 256-colour and sixteen-colour stand-ins, draw a failed run as `×` in the error ink with `x` for ASCII, and carry both into the token table (`$C/src/style/sheet.rs`, `$C/src/style/look.rs`, `$C/design/DESIGN.md`). Verify: the `design_md` test passes and `rg -n 'failed: glyph("×", "x")' $C/src/style/sheet.rs` prints one line (the bare pattern also matches the older `tab_close` glyph). The three fills are not painted yet; the gallery's reach sweep leaves them out until a role reads one. Gate 1,212 passed, 0 failed. Screenshots for the `×` glyph were retaken together with the T011 retake, since both change the same panel rows. [VERIFIED_AT:ec463186bf5]
- [x] T011 (Astra) Whatever holds the keys draws in bold primary ink with the `❯` marker, the selected bot row sits on the selected-row band, the open tab keeps its reverse video, and nothing else takes bold plus marker (`$C/src/style/sheet.rs`, `$C/src/components/selection_mark.rs`, `$C/src/components/pane_frame.rs`). Verify: the panel and page golden frames show `❯` on exactly one element per frame. Read per pane, because every mockup shows two `❯` (the selected bot row in the panel, the key holder on the page): the new test `open_question_has_one_selection_mark_in_each_pane` counts exactly one in each pane at 120x40 with a question open. Operator turns drop the `❯` and keep their band. The selected row now keeps its band and second line when the page holds the keys. Gate 1,213 passed, 0 failed. [VERIFIED_AT:30ebe2fc2ed]
- [x] T012 (Astra) The footer opens with a mode chip (`WRITE`, `REVIEW`, `BOTS`, `RUN`) in bold on the operator-message band, or the question band for `REVIEW`, then at most five keys for that mode with the primary key bold, and `? Help` where the mockup shows it (`$C/src/components/footer_keys.rs`, `$C/src/keys/shell.rs`, `$C/src/keys/chat.rs`, `$C/src/keys/overlay.rs`). Verify: each footer golden line matches the last line of its mockup in `$M`. Footer goldens open with `WRITE`, `REVIEW`, `BOTS` or `RUN` and hold at most five keys; `render_keys` draws each of the four modes at 100 columns. Astra started it and hit its usage limit, Mistral finished it. Five-key cap drops `n deny`, `Esc close` and `Ctrl+D exit` from the footer (keys still bound). Gate 1,223 passed, 0 failed. [VERIFIED_AT:6e5a3d58fcd]
- [x] T013 (Astra) The header reads `BOTS    Alt+N Next question   N need you` with `Updated Ns ago` at the right, the cue shown only while a question waits (`$C/src/components/header.rs`, `$C/src/components/status_line.rs`). Verify: the header golden line matches the first line of mockup 1 in `$M`. Header goldens read `BOTS    Alt+N Next question   N need you` with `Updated Ns ago` at the right; the cue and count show only while a question waits, and `Alt+N` appears only on the top line at 70 columns and up. Gate 1,224 passed, 0 failed. [VERIFIED_AT:53fd97b4cf3]
- [x] T014 (Astra) The panel heading reads `BOTS  4`, with `/   SELECT` while the panel holds the keys, and group headings read `NEEDS YOU  2`, `FAILED  1` and `DONE  1` in their state inks (`$C/src/screens/bot_panel.rs`, `$C/src/components/group_heading.rs`). Verify: the panel golden rows match the panel column of mockups 1 and 3 in `$M`. Panel goldens open with `BOTS  4` (plus `/   SELECT` while the panel holds the keys) and group headings read `NEEDS YOU  2`, `FAILED  1`, `DONE  1`; `panel_heading_names_selection_only_while_the_panel_holds_the_keys` holds the focus rule. Gate 1,225 passed, 0 failed. [VERIFIED_AT:3b61b9a6d63]
- [x] T015 (Astra) A needs-you, failed or done bot draws as two stable lines, selected or not: marker, glyph, name and a compact right-aligned age (`8m`, `1h`), then the question, failure reason or outcome on line two with no repeated group word, clipped with `…` before the age drops at 80 columns (`$C/src/components/sidebar.rs`, `$C/src/components/activity_row.rs`, `$C/src/text/age.rs`). Verify: the panel golden rows match mockup 1 and an 80-column frame keeps every age. Panel goldens draw two lines per bot with a compact age; a new `tabs.rs` test holds the 80-column clip with every age kept. Line two is blank when a bot has nothing to say, which also drops the idle row's former `no run yet`. Gate 1,226 passed, 0 failed. [VERIFIED_AT:9f933eb0a0f]
- [x] T016 (Astra) Tabs read `<glyph> <bot> ×` with the open tab in reverse video and the others secondary (`$C/src/components/tab_strip.rs`). Verify: the tab row matches mockups 1 and 2 in `$M`. Tab goldens read `<glyph> <bot> ×`, the open tab reversed with one space of padding and the rest in secondary ink; a new `tab_strip.rs` test holds both inks. Gate 1,227 passed, 0 failed. [VERIFIED_AT:2993f349bc2]
- [x] T017 (Mistral) The welcome page shows the shown bot's last run (when, outcome and summary) in place of the generic key list (`$C/src/components/welcome.rs`). Verify: a `panes` test asserts the last-run line and no `type + Enter` row. `dl_17_ready_welcome_draws_the_last_run_and_no_key_rows` holds both; the no-bot page keeps its key rows and the click test moved there. A 24-column loading page now clips its heading rather than folding to `? help`. Gate 1,214 passed, 0 failed. [VERIFIED_AT:62e80be7143]
- [x] T018 (Mistral) A transcript longer than its window fills every row with earlier lines before any padding, and the `PgUp  N earlier` marker counts only hidden lines (`$C/src/layout/chat.rs`, `$C/src/screens/bot_page.rs`). Verify: a `chat` test with 60 lines in a 20-row window asserts no blank padding row and the marker's count equals the hidden lines. `tx_26_a_long_transcript_at_rest_fills_every_row_before_any_padding` holds both. Deviation: while a question card is open on the shown page the window at rest keeps the whole-entry cut, so the card's question stays visible before Enter sends (the answer-flow tests rest on it). Gate 1,215 passed, 0 failed. [VERIFIED_AT:357da9782af]
- [x] T019 (Astra) The page's top line reads `Schedule   <schedule>   Next <when>` with `e Edit  p Pause` at the right, the day heading `Today` sits above the first turn, and turns read `09:14  You` with the time in its own column and the operator's turn on its band (`$C/src/components/schedule_line.rs`, `$C/src/components/turn.rs`, `$C/src/components/timeline_event.rs`). Verify: the page golden rows match mockup 1 in `$M`. Page goldens read `Schedule   <schedule>   Next <when>` with `e Edit  p Pause`, a day heading above the turns and `HH:MM  You` heads. Astra hit its usage limit at the start, so this ran as an A/B: Mistral in the worktree and DeepSeek V4.1 Flash 1214 max in a throwaway copy, same brief and base. Both passed their gates (1,230 and 1,229); Mistral kept, as DeepSeek deleted the reply facts-line test including its muted-ink check. Gate 1,230 passed, 0 failed. [VERIFIED_AT:171060a72b6]
- [x] T020 (Mistral) Derive the shown bot's outcome while the panel holds the keys: a waiting question or the last failed run with its reason, consequence, last-run steps and delivery, from the state already held (`$C/src/state/attention.rs`). Verify: unit tests cover a failed bot, a waiting bot and a bot with neither. Six unit tests in `attention.rs` hold them, plus held steps and every delivery variant. `crate::state::preview` returns `Preview` with `PreviewOutcome` (renamed on export: `Outcome` already names the answered-row word); steps come from held timeline events for the last run because a run detail has no step times; delivery comes from a held run detail. Gate 1,221 passed, 0 failed. [VERIFIED_AT:c0a1381b208]
- [x] T021 (Astra) While the panel holds the keys the page title reads `PREVIEW   <bot>` with `Enter Open tab` at the right, and a failed or waiting bot's page opens with the outcome block on the error or question surface, then `Schedule` and `Next run` lines, `Last run` steps, `Delivery` and the `a` line, as mockup 3 (`$C/src/screens/bot_page.rs`, `$C/src/layout/chat.rs`). Verify: the preview golden frame matches mockup 3's page column in `$M`. Built by Mistral (Astra limited). While the panel holds the keys the page draws `PREVIEW   <bot>` with `Enter Open tab`, the outcome block on its band, `Schedule`/`Next run`, `Last run` steps, `Delivery` and the `a` and `Enter` lines; a new `bot_page.rs` lib test holds that order at 100 columns. No golden drew a panel-holds-keys state, so the frame comparison against mockup 3 moves to T024's mockup frame and T028's diff list. Two residuals: the `Delivery` row reads the run detail that only the health sheet loads, so outside that sheet it is usually absent; `a   Answer <bot>` has no key binding yet. Four `tx_26` tests dropped a setup `Esc` that now hides the transcript, every assertion kept. Gate 1,231 passed, 0 failed. [VERIFIED_AT:3691e3b5a2d]
- [x] T022 (Astra) The run detail sheet leads with `× FAILED    <reason>`, the consequence, then `Local changes kept` and `Delivery sent`, then `WHAT HAPPENED`, `WHERE TO LOOK` and `RUN RECORD`, with the title line `RUN DETAIL    <bot>    /    <when>` and `Esc Back to <bot>` (`$C/src/components/detail_block.rs`, `$C/src/state/health.rs`). Verify: the run detail golden frame matches mockup 4 in `$M`. Built by Mistral (Astra limited). The sheet draws `RUN DETAIL    <bot>    /    <when>`, the diagnosis on the error band with the consequence and the kept and delivered fields, then `WHAT HAPPENED`, `WHERE TO LOOK` and `RUN RECORD`; a new `tests/panes/timeline.rs` test holds that order at 100 columns and the `withdrawn` golden carries the new sheet. The worker cut the run detail test to one 120-column size; the 80, 70 and 60 column sizes were put back for the headings and the Esc close, with every phrase and the no-cut check read at 120. Left for T028's list: the sheet's shared frame rule sits above the title, not under it, and `Esc Back to <bot>` gives way at 80 columns. Gate 1,232 passed, 0 failed, after one rerun past the known `tx_25` flake. [VERIFIED_AT:48d116fc60f]
- [x] T023 (Mistral) The health and settings sheets take the page's full height with no welcome content under them (`$C/src/components/health_page.rs`, `$C/src/components/pane_frame.rs`). Verify: a `panes` test asserts no welcome row in the health and settings frames. `health_and_settings_sheets_cover_the_welcome_block` holds it. The frame's top rule on untitled frames is now judged by the pane under the sheet (`src/screens/mod.rs`), which a full-height sheet otherwise erased. On short untitled frames a full sheet writes its last row over the bottom rule, as any sheet that fills the pane did before: listed for T028. Gate 1,222 passed, 0 failed. [VERIFIED_AT:c31353daf02]
- [x] T024 (Mistral) Add four 100-column golden frames drawn from fixture data that matches the mockups' bots, questions and runs, one per mockup (`$C/tests/golden.rs`, `$C/tests/fixtures/`). Verify: `rg -c '^=== Mockup' $C/tests/golden/*.txt` sums to 4. `tests/golden/mockups.txt` holds `=== Mockup 1` to `=== Mockup 4` from inline fixtures in `golden.rs`; `rg -c` prints 4. The worker's row-by-row difference list is kept in `scratch/t024-mockup-differences.md` and feeds the fidelity items of the finishing loop in `014-loop-finish-the-review-redesign`. Gate 1,233 passed, 0 failed, after one rerun past the `tx_25` flake. [VERIFIED_AT:214cae2c88e]
- [x] T025 (Mistral) Write the new keys and states into the operator reference: the review step, the draft notice, the failed-read state, the mode chip, the preview and the date-style deadline (`.skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md`). Verify: `rg -c 'REVIEW|Draft saved|Could not load|PREVIEW' <that file>` prints at least 4. Written by DeepSeek V4.1 Flash max in a detached checkout and applied here; `rg -c` prints 14. [VERIFIED_AT:9a5cc73e5b4]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T026 Run the crate gate from the final state. Verify: fmt and clippy exit 0, and the summed test count is at least 1,199 passed with 0 failed. Done 2026-12-20 on head `f245e30ed02`: `cargo fmt --check` and clippy with warnings denied exit 0, and the test targets sum to 1,238 passed, 0 failed.
- [x] T027 Run the release `pty_smoke`. Verify: `cargo test --release --locked --manifest-path $C/Cargo.toml --test pty_smoke` exits 0. Done 2026-12-20: the loop recorded the release `pty_smoke` run verified on head `f245e30ed02` with exit 0, after the harness flake fix passed 15 runs in a row.
- [x] T028 Compare each mockup golden frame with its target frame and list every remaining difference with its reason (`implementation-summary.md`). Carry in: the composer notice sits 2 columns further in than mockup 2; a full sheet on a short untitled frame uses the bottom rule row. Verify: a text diff of each of the four frames against `$M` shows only the listed differences. Done 2026-12-20: Known Limitations in `implementation-summary.md` lists every differing row under `### Mockup 1` to `### Mockup 4`, and the diff-list check passes all four frames with no uncited row.
- [x] T029 Retake the full desktop and phone capture sets into `assets/screenshots/terminal-screen/`, then rebuild the contact sheet and screenshot indexes. Verify: every published PNG is newer than the last crate commit, and shots 05, 10, 100, 105, 114, 118, 120, 122, 123 and 128 show the new states. Known before the final retake: shots 127 and 128 were raised from 80x24 to 80x32 (the taller card pushed the expired fold off screen, as with 45 and 51); shot 103 fails on this machine because its payload points the bot at `/home/ada/code/hello`, so the `@stat` file list reads `no files`. No crate change since the shot was last published touches the file list. Fix the payload path or record the gap, and update the index rows for all three. Done 2026-12-20: 125 desktop and 16 phone pictures retaken headless from head `f245e30ed02`, then the contact sheet and the index tables were rebuilt. All 143 published files are newer than the last crate commit. Shot 103 passes once the capture runs from its own folder, so the payload stays as it is. The panel-order fix opens digest's question first, so the shots that picture hello's card press `Alt+N` twice. Shots 35, 122, 128 and phone 11 and 12 wait on text the redesign still draws (decision 11 in the loop phase's `scratch/decisions.md`).
- [x] T030 Run the review: one Opus 5.5 medium dispatch through cli-claude-code with the CODE-REVIEW prompt, a narrow re-review per fix, at most 3 rounds, and a round whose P0 plus P1 count does not fall stops with its findings kept as follow-ups (`scratch/review-round-N.md`). Verify: the last round reports no P0 and no open P1. Done 2026-12-20: the review ran on cli-opencode DeepSeek with a Mistral Vibe second lens, not cli-claude-code, because cli-claude-code refuses to run inside a Claude Code session and native agents were ruled out overnight. Round 1 found 8 findings, fixed 7 in `f245e30ed02` and deferred the tab-glyph P2. `scratch/review-round-1.md` ends `RESULT: P0=0 P1=0`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed: the retaken captures sit beside the review's Current shots in `implementation-summary.md`
- [ ] Every row of `acceptance-criteria.md` is Met
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Target frames**: See `scratch/mockup-frames.md`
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

A blocked task is marked `[B]` with the reason beside it, and after three failed fixes for the same symptom it goes to the operator with options.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md: REQ-001 to REQ-015 exist (`rg -c '^\| REQ-0' spec.md` prints 15)
- [ ] CHK-002 [P0] Technical approach defined in plan.md: the architecture names each changed component and the executor per task
- [ ] CHK-003 [P1] Dependencies identified and available: the Mistral pool and cli-codex each answer one dispatch
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `cargo fmt --check` and clippy with `-D warnings` exit 0
- [ ] CHK-011 [P0] No test target prints a warning or a failed test through `$L`
- [ ] CHK-012 [P1] A refused answer and a failed read each keep the operator's pick or draft
- [ ] CHK-013 [P1] No code comment names a spec path, packet number or task id (`rg -n 'REQ-0|T0[0-9]{2}|specs/' $C/src` prints nothing new)
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met
- [ ] CHK-021 [P0] Manual testing complete: the retaken captures show the review, draft notice, failed-read and preview states
- [ ] CHK-022 [P1] Edge cases tested: no draft, 80 columns, a refused answer
- [ ] CHK-023 [P1] Error scenarios validated: a failed read refuses a send and writes nothing
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Each finding of the review maps to a requirement: findings 1 to 9 to REQ-001 to REQ-012, the four mockups to REQ-014 and REQ-015.
- [ ] CHK-FIX-002 [P0] Same-class producer inventory completed: `rg -n 'default_row|ApproveOnce|SendArmed' $C/src` lists only the paths T004 and T005 change.
- [ ] CHK-FIX-003 [P0] Consumer inventory completed for `CHAT_ERROR_NOTE`, the failed glyph and the footer rows.
- [ ] CHK-FIX-004 [P0] The answer-flow matrix of card state by key is covered by `answer_flow` tests, and no key writes an answer outside review.
- [ ] CHK-FIX-005 [P1] Matrix axes and row count are listed in `implementation-summary.md` before completion is claimed.
- [ ] CHK-FIX-006 [P1] N/A: no change reads process-wide state.
- [ ] CHK-FIX-007 [P1] Evidence is pinned to commit SHAs on `worktrees/785-bots-tui-review-redesign`.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No answer is written unless the review line named it and the next key was Enter (`answer_flow` tests)
- [ ] CHK-031 [P0] The failed-read cause prints through the printable filter, so no control sequence reaches the terminal
- [ ] CHK-032 [P1] N/A: the screen adds no auth surface
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same 15 requirements and the same executors
- [ ] CHK-041 [P1] `design/DESIGN.md` holds the three new bands and the `×` glyph
- [ ] CHK-042 [P2] `terminal-screen.md` names the new keys and states
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Briefs, logs and captures live in `scratch/` only
- [ ] CHK-051 [P1] `scratch/` holds no executor home or output folder before completion
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 13 | 1/13 |
| P1 Items | 14 | 0/14 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-19
<!-- /ANCHOR:summary -->
