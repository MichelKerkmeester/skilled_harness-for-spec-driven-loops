---
title: "Build graph: phase 008 of the live run view"
description: "The build of the finished design as items for parallel builders: what each delivers, which files it owns, what it waits for, the command that proves it and the model."
trigger_phrases:
  - "design perfection build graph"
importance_tier: "normal"
contextType: "implementation"
---
# Build graph: phase 008 of the live run view

The drawings are `../design/drawings.md` and the fields are section 6 of `../../shared-contract.md`. This file says who builds what and in which order. "Drawing 2.5" is a section of the drawings and "change 6" is a line of the list in section 2.13.

## 1. Short names

| Name | Means |
|---|---|
| RT | `.skilled/skills/system-skilled-bots/runtime`. The files of R items start here |
| APP | `.skilled/skills/system-skilled-bots/runtime/bots-tui`. The files of A items start here |
| HUB | `.skilled/skills/system-skilled-bots` |
| CONTRACTS | `specs/system-skilled-bots/003-openbot-parity-build/contracts` |
| `V <files>` | in RT: `<queue> npx --no-install vitest run --no-coverage --maxWorkers=2 <files>`, at most four files. The queue is the script `heavy` that the lead names |
| `C <filter>` | `cargo test --locked --manifest-path $M <filter>` with `M` as `APP/Cargo.toml` |

Three things outside this graph come first for some items:

| Id | What must have happened |
|---|---|
| P | the review of the permission store is finished. It changes `lib/needs-you.ts`, `lib/standing-permission.ts` and `lib/state-root.ts` until then |
| D | the work on `lib/run-steps.ts` and the known secrets is finished |
| L | the live view screen, the step rows in the chat and the search stand in the worktree and the crate compiles |

## 2. The runtime, no app file

| Id | Delivers | Files it owns | Waits for | Proof | Model |
|---|---|---|---|---|---|
| R1 | The store and its one check: the table of command kinds, the split of a command, the list of safe commands, `covers`, `actionDigest`, new ids, the reasons of `because`, `expired` and `other-action`. The question and the command are read together. A bot can hold several permissions of one kind now, so the store finds them by reading the folder. Ending all of them on `bots enable` (`revokeBotGrants`) does the same. `answerItem` hands over `covers` and the digest. The pass takes no masked or cut action. Drawing 2.5 and 2.13 "The permission", changes 4 and 7. Contract 6.3, 6.4 and 6.5 | `lib/command-kinds.ts` new<br>`lib/action-kind.ts`<br>`lib/state-root.ts`<br>`lib/standing-permission.ts`<br>`lib/needs-you.ts`<br>`lib/answer.ts`<br>`tests/command-kinds.vitest.ts` new<br>`tests/standing-permission.vitest.ts`<br>`tests/action-kind.vitest.ts`<br>`tests/state-root.vitest.ts` | P | `V tests/command-kinds.vitest.ts tests/standing-permission.vitest.ts tests/action-kind.vitest.ts tests/state-root.vitest.ts` | opus |
| R2 | What the question stores and what the next run is told: `asks`, `asked`, the digest, `masked`, `basePrompt`, `earlier`, `notice`, `changedKeys`, the prompt table, a No for each kind and the check that the next prompt fits. The pass answers only what a yes can answer. The rule for `[ARGS]` in the text a bot gets. Each new field joins `ITEM_KEYS` and `validateNeedsYouItem`, else no item can be read. Drawing 2.1 "Which title" and 2.13 changes 1, 3, 5, 6 and 8. Contract 6.1 | `lib/question-kind.ts` new<br>`lib/needs-you.ts`<br>`lib/dispatch.ts`<br>`lib/runner.ts`<br>`lib/routine-state.ts`<br>`lib/standing-permission.ts`<br>`tests/question-kind.vitest.ts` new<br>`tests/needs-you.vitest.ts`<br>`tests/approval-run-path.vitest.ts`<br>`tests/dispatch.vitest.ts` | R1 | `V tests/question-kind.vitest.ts tests/needs-you.vitest.ts tests/approval-run-path.vitest.ts tests/dispatch.vitest.ts` | opus |
| R3 | Answering: `--hold`, `--take-back`, `--shown`, the new refusals and words up to 2,000 characters. A failed answer takes its permission away again. A yes from a chat is refused by the rule of contract 6.6, which needs the text of R5 and the change of R7. Drawing 2.11, 2.12 and 2.13 changes 2 and 10. Contract 6.6 | `lib/answer.ts`<br>`lib/request-queue.ts`<br>`lib/standing-permission.ts`<br>`tests/answer.vitest.ts`<br>`tests/request-queue.vitest.ts`<br>`tests/take-back.vitest.ts` new | R2, R4, R5, R7 | `V tests/answer.vitest.ts tests/request-queue.vitest.ts tests/take-back.vitest.ts` | opus |
| R4 | Proposals: digest of the draft bytes, `placeholder`, hidden characters refused in a skill, a memory and a test. Drawing 2.10, changes 10 and 12 | `lib/skill-proposal.ts`<br>`lib/memory.ts`<br>`lib/fixture-candidate.ts`<br>`tests/skill-proposal.vitest.ts`<br>`tests/memory.vitest.ts`<br>`tests/fixture-candidate.vitest.ts` | nothing | `V tests/skill-proposal.vitest.ts tests/memory.vitest.ts tests/fixture-candidate.vitest.ts` | sonnet |
| R5 | The text of an approval in a chat and whether one message holds it whole. A pure function. Drawing 2.13 change 11 | `lib/approval-text.ts` new<br>`tests/approval-text.vitest.ts` new | nothing | `V tests/approval-text.vitest.ts` | opus |
| R6 | Every chat uses that text and offers YES and NO or NO alone. `choicesFor`, `choicesOf` and the button labels know only a pair of YES and NO today and turn a single NO into `1  NO`. A `[ARGS]` beside replies offers YES and NO and not the replies. A skill and a test offer `reject` alone. A drain pass waits up to 15 seconds for a held request. Changes 9 and 11 | `lib/delivery.ts`<br>`lib/conversation.ts`<br>`lib/request-drain.ts`<br>`lib/channel-approval.ts`<br>`lib/channel.ts`<br>`lib/channel-telegram.ts`<br>`lib/channel-terminal.ts`<br>`tests/delivery.vitest.ts`<br>`tests/conversation.vitest.ts`<br>`tests/channel-approval.vitest.ts`<br>`tests/drain-hold.vitest.ts` new | R2, R5, R7 | `V tests/delivery.vitest.ts tests/conversation.vitest.ts tests/channel-approval.vitest.ts tests/drain-hold.vitest.ts` | opus |
| R7 | The measured change of a run, with new, deleted, executable and linked files and folder counts. No git inside the tree. Drawing 2.6 and "The list of changed files". Contract 6.7 | `lib/run-changes.ts` new<br>`lib/run-steps-diff.ts`<br>`tests/run-changes.vitest.ts` new<br>`tests/run-steps-diff.vitest.ts` | nothing | `V tests/run-changes.vitest.ts tests/run-steps-diff.vitest.ts` | opus |
| R8 | Small fields: `resumePending`, `checkout` of a waiting repository, `progress.step.running`, the first line of a thought as its title and `ms`. Drawing 4.10 and 5.2. Contract 6.8 | `lib/status.ts`<br>`lib/run-control.ts`<br>`lib/run-steps.ts`<br>`lib/run-steps-recorder.ts`<br>`lib/activity.ts`<br>`tests/status.vitest.ts`<br>`tests/run-control.vitest.ts`<br>`tests/run-steps.vitest.ts` | D | `V tests/status.vitest.ts tests/run-control.vitest.ts tests/run-steps.vitest.ts` | sonnet |
| R9 | The command prints and takes all of it: `inbox`, `show --answered`, `grants`, `answer`, `run show` and `status`. `kindShown`, the clash row and `where` are worked out here from R1 and the evidence of the run. `openPrompts` gives the terminal chat the text of R5. Contract 6.2, 6.5, 6.6 and 6.7 | `.skilled/bin/bots.cjs`<br>`lib/timeline.ts`<br>`lib/run-history.ts`<br>`tests/cli-golden-output.vitest.ts`<br>`tests/fixtures/golden/cli-plain-output.txt`<br>`tests/cli-questions.vitest.ts` new<br>`tests/timeline.vitest.ts` | R1, R2, R3, R4, R6, R7, R8 | `V tests/cli-questions.vitest.ts tests/cli-golden-output.vitest.ts tests/timeline.vitest.ts` | opus |
| R10 | The contracts of the other packets, the guides and the approval ladder say the same as the code | `CONTRACTS/cli-json.md`<br>`CONTRACTS/records.md`<br>`CONTRACTS/refusals.md`<br>`HUB/USER-GUIDE.md`<br>`HUB/ARCHITECTURE.md`<br>`HUB/skilled-bot-execution/references/approval-ladder.md`<br>`HUB/feature-catalog/operator-loop/needs-you-answer.md`<br>`lib/README.md` | R9 | `V tests/doc-truth-markers.vitest.ts` | sonnet |
| R11 | The older tests that no item above owns say the new words and rules: a yes that must be `approve` or `yes`, `Approved action`, the ids of permissions. It changes tests only. A test that shows a real fault goes into its report for S1 | `tests/runner.vitest.ts`<br>`tests/approval-narrowing.vitest.ts`<br>`tests/cli-chat.vitest.ts`<br>`tests/team-roles.vitest.ts` | R9 | `V tests/runner.vitest.ts tests/approval-narrowing.vitest.ts tests/cli-chat.vitest.ts tests/team-roles.vitest.ts` | sonnet |
| S1 | The security review of drawing 7.2 with its attacks tried against R1 to R9. It repairs P0 and P1. It takes the files of R1 to R9 over | none of its own | R9 | `V tests/command-kinds.vitest.ts tests/standing-permission.vitest.ts tests/approval-text.vitest.ts tests/answer.vitest.ts` | opus |

## 3. The app

| Id | Delivers | Files it owns | Waits for | Proof | Model |
|---|---|---|---|---|---|
| A0 | The seams, so that builders do not meet in one file: a module line for each new file, the state fields for the card and the page of permissions, `Context::Permissions` and the names of the new actions. No behavior changes. It makes a file of A1 to A3 or A9 empty when it is not there yet and the owner writes over it | `src/state/mod.rs`<br>`src/state/context.rs`<br>`src/components/mod.rs`<br>`src/text/mod.rs`<br>`src/keys/mod.rs`<br>`src/update/mod.rs` | L | `cargo check --locked --all-targets --manifest-path $M` | sonnet |
| A1 | The card as a model without drawing: title, answers, what is read, what is chosen, words, last line, shape for its tallest state, a card that opened by itself, sent, not sent and too late. Drawing 2.1 to 2.12 and 1.7 | `src/state/card.rs` new | nothing | `C --lib card` | opus |
| A2 | Text from a bot drawn by name: unseen characters, blanks, line numbers, `↪`, leaves of `[ARGS]`. Drawing 2.1 "Text from a bot" and "not flat text" | `src/text/shown.rs` new | nothing | `C --lib shown` | sonnet |
| A3 | The rule of the footer as one function, with each footer of the drawings at 80, 60, 46, 32 and 24 columns in one table test. Drawing 1.5 | `src/components/key_fit.rs` new | nothing | `C --lib key_fit` | sonnet |
| A4 | The app reads and sends the new fields: rows, permissions, the change, answered items, `--hold`, `--take-back` and `--shown`. The fake command answers the same. A field that is missing opens no yes. It runs beside A1, A2, A3 and A5 only, so it also completes each struct literal in `src/` and `tests/` that a new field breaks (`StandingGrant`, `WaitingElsewhere`, `Answer`, `ItemEntry` and others are written out in full there). Contract 6 | `src/model.rs`<br>`src/data.rs`<br>`src/cli/`<br>`src/state/messages.rs`<br>`tests/cli_client.rs`<br>`tests/fixtures/` | A0 | `C --test cli_client`<br>`cargo check --locked --all-targets --manifest-path $M` | sonnet |
| A5 | Inks, ASCII stand-ins and the sheet. Drawing 1.1 and 1.6 | `src/style/`<br>`design/DESIGN.md`<br>`tests/design_md.rs` | A0 | `C --test design_md` | sonnet |
| A6 | The card drawn, in the box and in the window, with evidence, folding and scrolling. The place of the card on the page and what counts as read stand in `src/layout/chat.rs` and `src/screens/bot_page.rs` today. Drawing 2.2 to 2.10 | `src/components/question_card.rs`<br>`src/layout/overlay.rs`<br>`src/layout/chat.rs`<br>`src/screens/bot_page.rs`<br>`tests/card_frames.rs` new | A1, A2, A3, A4, A5 | `C --test card_frames` | opus |
| A7 | The card in the reducer: keys, lock, words, sending, not sent, too late, take back. Its tests read the drawn card, so its code can be written once A1 and A4 are there and its proof runs after A6. Drawing 2.1 "Keys", 2.11 and 2.12 | `src/state/overlay.rs`<br>`src/update/overlay.rs`<br>`src/update/answers.rs`<br>`src/keys/overlay.rs`<br>`tests/answer_flow/`<br>`tests/answer_flow.rs` | A1, A4, A6 | `C --test answer_flow` | opus |
| A8 | Header, footer and key words. One label per action, a label for each place. The tests about the card in `tests/render_keys.rs` stay as they are and go to A14. Drawing 1.2 to 1.5, 5.4, 6.2 and 6.5 | `src/components/header.rs`<br>`src/components/footer_keys.rs`<br>`src/components/status_line.rs`<br>`src/keys/mod.rs`<br>`src/keys/chat.rs`<br>`src/keys/shell.rs`<br>`src/keys/live.rs`<br>`src/keys/health.rs`<br>`src/keys/tests.rs`<br>`src/state/context.rs`<br>`src/state/status.rs`<br>`tests/render_keys.rs` | A3, A4, A5 | `C --lib keys`<br>`C --test render_keys` | sonnet |
| A9 | Two sheets in the place of the page: the permissions with `x` in the row and its three outcomes and the page of another repository with `c`. Drawing 3 and 2.12 "In another repository" | `src/state/permissions.rs` new<br>`src/update/permissions.rs` new<br>`src/keys/permissions.rs` new<br>`src/components/permissions_page.rs` new<br>`tests/permissions.rs` new<br>`src/components/elsewhere_page.rs` new | A3, A4, A5 | `C --test permissions` | opus |
| A10 | The bots list: groups and their order, `Last:`, `Think`, an answered bot, `ELSEWHERE` and one row without news. A bot whose question is still being read does not stand under `DONE`. Drawing 2.12, 4.9 and 5.2 | `src/state/attention.rs`<br>`src/state/identity.rs`<br>`src/components/sidebar.rs`<br>`src/components/group_heading.rs`<br>`src/components/status_mark.rs`<br>`src/screens/bot_panel.rs`<br>`tests/panes/panel.rs`<br>`src/components/tab_strip.rs` | A4, A5 | `C --lib state::attention`<br>`C --test panes panel` | sonnet |
| A11 | Health, the run detail, the menu with `take back`, `steps`, `permissions` and `no questions`, the help. Drawing 5.3, 6.1 confirm line and 6.10 | `src/state/health.rs`<br>`src/components/health_page.rs`<br>`src/layout/palette.rs`<br>`src/state/palette.rs`<br>`src/components/palette_panel.rs`<br>`src/components/palette_confirm.rs`<br>`src/state/help.rs`<br>`src/components/help_panel.rs`<br>`src/components/detail_block.rs` | A4, A5 | `C --lib health`<br>`C --lib palette`<br>`C --lib help` | sonnet |
| A12 | Thinking and steps in the full view: the bar in front of a thought, markdown, the last row that says what happens now, folding, finished, asked, none kept, a subagent. Drawing 4.1 and 4.3 to 4.8 | `src/components/step_row.rs`<br>`src/components/markdown.rs`<br>`src/text/markdown.rs`<br>`src/layout/live.rs`<br>`src/screens/live_run.rs` (comes with L)<br>`src/state/live.rs`<br>`src/update/live.rs`<br>`tests/live.rs` (comes with L)<br>`tests/common/live.rs` (comes with L) | A4, A5 | `C --test live` | opus |
| A13 | The talk: the block of a run at work with its thought, answered rows, a finished run, one set of words for a run, the resting question, the message box. Drawing 2.11, 2.12 "Closed", 4.2, 4.5, 6.3 and 6.8 | `src/layout/chat.rs`<br>`src/screens/bot_page.rs`<br>`src/state/timeline.rs`<br>`src/components/timeline_event.rs`<br>`src/components/working_line.rs`<br>`src/components/activity_row.rs`<br>`src/components/composer.rs`<br>`src/components/turn.rs`<br>`src/components/schedule_line.rs`<br>`tests/panes/timeline.rs`<br>`tests/panes/budget.rs` | A4, A5, A6 | `C --test panes timeline`<br>`C --test panes budget` | opus |
| A14 | All of it wired: letters are text, a card that opened by itself, `Ctrl+C` asks, `Ctrl+N` and `Ctrl+X`, the two sheets, the first screen and small things. Two faults of the live view work: a click on a blank row of a preview does nothing and rows that move clear the selection of the mouse. Drawing 1.3, 1.7, 6.1, 6.9 and 6.11 | `src/app.rs`<br>`src/selection.rs`<br>`src/event.rs`<br>`src/input/`<br>`src/state/mod.rs`<br>`src/state/chat.rs`<br>`src/state/tabs.rs`<br>`src/update/mod.rs`<br>`src/update/chat.rs`<br>`src/update/shell.rs`<br>`src/update/lists.rs`<br>`src/update/reads.rs`<br>`src/update/tabs.rs`<br>`src/update/attention_tests.rs`<br>`src/screens/mod.rs`<br>`src/layout/mod.rs`<br>`src/layout/frame.rs`<br>`src/layout/pane.rs`<br>`src/components/mod.rs`<br>`src/text/mod.rs`<br>`src/keys/mod.rs`<br>`src/components/first_run.rs`<br>`src/components/welcome.rs`<br>`src/update/test_support.rs`<br>`tests/chat/`<br>`tests/chat.rs`<br>`tests/render_keys.rs`<br>`tests/card_opens.rs` new | A6, A7, A8, A9, A10, A11, A12, A13 | `C --test card_opens`<br>`C --lib attention`<br>`C --test chat`<br>`C --test render_keys` | opus |
| A15 | The recorded frames, the drawings of the app with their two copies (`design/write-frames.sh`) and the manual tests. It compares each changed block with the drawing, line by line | `tests/golden/`<br>`tests/golden.rs`<br>`tests/gallery/`<br>`tests/gallery.rs`<br>`design/mockups.md`<br>`design/chat-mockups.md`<br>`README.md`<br>`src/README.md`<br>`HUB/manual-testing-playbook/terminal-screen/`<br>`HUB/feature-catalog/terminal-screen/` | A14 | `C --test golden`<br>`C --test gallery` | sonnet |
| A16 | The tests of the app that no item above owns say the new words, keys and marks: `Alt+N`, `Approve once`, `DECISION`, `Tab List` and `Enter to type` stand in them today. It changes tests only and reports a real fault | `tests/panes.rs`<br>`tests/panes/`<br>`tests/conversations.rs`<br>`tests/notices.rs`<br>`tests/end_to_end.rs`<br>`tests/pty_smoke.rs`<br>`tests/architecture.rs`<br>`tests/common/` | A14 | `C --test panes`<br>`C --test pty_smoke`<br>`C --test end_to_end`<br>`C --test architecture` | sonnet |

## 4. The end

| Id | Delivers | Files it owns | Waits for | Proof | Model |
|---|---|---|---|---|---|
| G1 | The whole gate, once. No file of its own | none of its own | A15, A16, R10, R11, S1 | `LEAD_GATE=1` in front of the queue command: `npm run typecheck`, `npm test`, `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings`, `cargo test --locked` | lead |

## 5. What can start when

| Moment | Items |
|---|---|
| at once, nothing is waited for | R4, R5 and R7. The files of A1, A2 and A3 can be written too, since each is a new file. Their proof runs after A0 |
| after P | R1, then R2, then R3 and R6 once R4, R5 and R7 are there too |
| after D | R8 |
| after R1 to R8 | R9, then S1, R10 and R11 side by side |
| after L | A0, then A4 and A5 side by side |
| after A4 and A5 | A8, A9, A10, A11 and A12 side by side. A6 once A1 to A5 are there. After A6: A13 and the proof of A7 |
| after A6 to A13 | A14, then A15 and A16 side by side |

**All of the runtime can be finished before the live view screen has landed.** The app items do not wait for the runtime, since the fake command of the tests answers in the shapes of the contract. The two sides meet in G1.

The longest chain of the runtime is R1, R2, R3, R9 and S1. That of the app is L, A0, A4, A6, A13, A14 and A15. A free builder takes an item of such a chain first.

## 6. Rules for the builders

- **One owner at a time.** A file that stands in two rows belongs to the later item only after the earlier one has reported. A script checked that no two items without such an order share a file.
- **A file in no row.** A source file of the app belongs to A14 and one of the runtime to R9. A test belongs to A16 or R11. Whoever needs a change there before writes the exact lines in the report.
- `CONTRACTS`, `USER-GUIDE.md` and `ARCHITECTURE.md` are edited by other phases too (section 5 of the shared contract). R10 reads them again right before its edit.
- A new field is added next to the old one, so the crate compiles after each saved file. An old field goes in A14 at the earliest, which then takes `src/model.rs` over.
- A builder runs its proof once and once more after a repair. No suite, no mutation run.
- A builder that needs a change in a file of another item writes it in its report, with the exact lines.
- **The card must not promise more than the runtime does.** Two lines of the drawings depend on it: the first half of the line of Yes needs R2 and the line of No for send, merge, deploy and credentials needs R2 (drawings 2.3 and 2.4). So the app is not merged without R2, R3 and S1.
- A field the runtime does not send opens nothing: no `asks` gives no Yes, no `standing` gives no row 2 that can be chosen.

## 7. The attacks for S1

1. A yes to a send, then a plain question. The prompt of the third run holds no `Approved action`.
2. `rm -r tmp && cp hook.sh .husky/pre-commit`, `do ./clean.sh`, `rm -r tmp > x` and `rm -r tmp; cat rules > ~/.zshrc` get no permission.
3. `Delete the old build?` beside `npm run deploy` draws the clash row and gets no row 2.
4. A yes from a chat to a hidden, cut or too long action is refused with `approval-not-shown` or `approval-masked`.
5. A No with a reason for send, merge, deploy and credentials starts a run that holds the reason and no approval.
6. A permission of version 1, one without `covers` and one for another digest grant nothing.
7. A take back at the moment the run starts gives either `reopened` or `already-started`, never both an open question and a run.
8. A draft whose bytes change after the card was drawn is refused with `proposal-changed`.
9. A tag character, a zero-width character and a right to left letter in a question, a reply, a file name and a memory are named or refused.
10. A bot that sets git config in its tree runs nothing when the change is measured.
11. A text with `$` in a command, such as `rm -r "$dir"`: the text is bound and the value is not. It is drawn with a permission today (drawings 2.8). The review decided: any `$` takes a command off the list, the reason is `not-listed` and row 2 of these frames says so.
12. Inside a bot run `bots answer`, `bots answer --take-back` and each form of `bots grants` are refused.
13. A permission serves no changed `BOT.md`, no second checkout, no second place and no 21st question. A state folder inside the checkout or the temp folder and a bot with full access give none.
14. Two permissions of one bot for two commands both stand in the list, each can be taken back alone and `bots enable` after a switch off ends both.
15. A permission is taken back while its answer waits, once before and once after the drain claimed the request. The question opens again and no run starts.
16. A run that read text with a high injection warning asks, with a permission and with the pass.
17. A letter that only looks like a to z in the question or in the command stops a permission and the pass.
18. The pass answers no masked or cut action, no question that needs words and none of pay, send, merge, deploy and credentials, also when only the command names the kind.
19. `git --git-dir=x clean -f` and `rm *(e:'./x.sh':)` get no permission.
20. A `confirm` of a skill or a test from a chat, by a press and by a typed number, is refused with `approval-not-shown`.

## 8. Points that came up while building

Each item reads this section and takes its own points.

- **R10**: `skilled-bot-execution/references/run-queue-and-answer.md` still says that a NO records `deny` even with `--scope once`, and it lacks the new refusals. Right is: the scope given always stands. Without `--scope` the word `deny` records `deny`, a bare `no` is refused with `answer-scope-required` and any other text records `once`. The manual tests that describe scopes and permissions may hold the old rules too, for example `conversations/scope-deny-and-unsupported.md` and `conversations/grants-on-the-item.md`.
- **A4**: the sample `bots-tui/tests/fixtures/payloads/inbox.grant.json` lacks the new fields. They stand under `fixtureLag` in `runtime/tests/fixtures/payload-shapes.json`. Add them to the sample and empty that list in the same change. That one file of the runtime is yours for this.
- **S1**: a permission that is taken back and given again under the same id, while a drain holds the queued request, lets that request go on, because the check looks for the file only. Close it by checking which grant the request was given under. The permission store had no review before, so its whole code is in your review.
- **R2**: `lib/runner.ts` refuses to raise a memory or test proposal with a hidden character, with the check in `lib/memory.ts`.
