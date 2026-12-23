---
title: "Feature Specification: Phase 8: design-perfection"
description: "Finishes the design of the bots terminal app: an approve and reject card like that of Claude Code, permissions that end and can be taken back, visible thinking and the four approved design points."
trigger_phrases:
  - "design perfection"
  - "phase 8 design perfection"
  - "approve and reject card"
  - "standing permissions of bots"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 8: design-perfection

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-22 |
| **Branch** | `worktrees/795-live-run-view` |
| **Parent Spec** | ../spec.md |
| **Phase** | 8 of 8 |
| **Predecessor** | 007-step-search-and-depth |
| **Successor** | None |
| **Handoff Criteria** | Each row of `acceptance-criteria.md` is `Met`. Two reviewers found no P0 and no P1 or the round cap ended the loop and the rest is written down |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 8** of the Live view of what each bot does and a terminal app that works in small windows specification.

The operator asked on 22 December 2026: "Status of terminal app design work? The thinking visible, the claude code ux that wasnt there yet for approve reject etc? I want that perfected". Also: "Make sure designs are perfected".

`design/drawings.md` is the single source for what a person sees. Section 6 of `../shared-contract.md` is the single source for fields and stores. This file names the outcome and repeats neither.

**Scope Boundary**: The terminal app, the parts of the runtime that ask, answer, store and hand over and their documents. No new channel, no new runtime CLI and no change of the sandbox of a bot.

**Dependencies**:
- Phases 005 to 007 stand in the worktree before the first app item starts. The runtime items do not wait for them
- The permission store in `lib/state-root.ts` and `lib/standing-permission.ts` is the base. It is reviewed in the review rounds of this phase and not before them (L002 in `../decision-record.md`)
- The four approved points of 22 December are drawn in section 5 of the drawings

**Deliverables**:
- The card for permissions and questions with its other cards
- The permission store with `covers` and `actionDigest` and the page to take a permission back
- Thinking and steps as drawn, in the chat and in the steps view
- The four approved points and the repairs of section 6 of the drawings
- A security review and the reports of the design rounds in `scratch/rounds/`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The operator answers a bot's question without seeing what the bot will run and can only approve once or deny. A no with a reason does not reach the bot for a send, a merge, a deploy or a use of a secret. A bot's thinking is hard to tell from tool output and the narrow chat does not show it.

### Purpose
The operator sees what a yes would do, answers with yes, a permission that ends or a no with the next instruction and can follow what the bot thinks, in any window.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Run in the worktree on 2026-12-22 at 23:52, before this phase. The recorded frames say `Approve once`. `Ctrl+X` and `Ctrl+N` have no key row. The store refuses every question that shows its arguments. The prompt calls the arguments approved, also on the way of a no. No chat text reads the shown arguments.

```text
$ cd .skilled/skills/system-skilled-bots/runtime
$ rg -c "Approve once" bots-tui/tests/golden/panels.txt
59
$ rg -n "Ctrl\('(x|n)'\)" bots-tui/src/keys; echo "exit=$?"
exit=1
$ rg -n "refuse\('has-arguments'\)" lib/standing-permission.ts
153:  if (asked.args !== null) return refuse('has-arguments');
$ rg -n "Approved arguments" lib/needs-you.ts
898:    lines.push(`Approved arguments (use exactly these): ${item.approvedArgs}`);
$ rg -n "shownArgs" lib/delivery.ts lib/conversation.ts lib/request-drain.ts; echo "exit=$?"
exit=1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Draw the approve and reject card with its evidence, its three answers and its states after sending
- Store what a question asks for, bind each answer to it and tell the next run the truth about it
- Store permissions that end, offer them only where one check allows it and let the operator take them back
- Show thinking and steps as drawn in the chat, the steps view, the bots list and a finished run
- Build the four approved points: evidence inside a question, an answered bot not shown as done, Health that agrees with the list and an honest label in the footer
- Repair keys, header, footer, help and words of the rest of the app as section 6 of the drawings lists them

### Out of Scope
- A permission for a whole kind of action - drawn, but the operator has to choose it (section 10)
- A permission without an end or one given from a chat - nobody watches these runs
- A check that the bot does exactly what was approved - only the sandbox of the bot limits that and the card says so
- A row with test results as proof - nothing measures it for a question
- Word-by-word thinking - the recorder keeps whole steps only

### Files to Change

`scratch/build-graph.md` names each file with its one owner. Paths start at `.skilled/skills/system-skilled-bots/runtime/`. A new file stands here with what fails without it.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `lib/state-root.ts`, `lib/standing-permission.ts`, `lib/action-kind.ts` | Modify | The permission store, its one check and what it covers |
| `lib/command-kinds.ts` | Create | The table of command kinds and the list of safe commands. Without it the card cannot say what a command does |
| `lib/question-kind.ts` | Create | Approval or answer. Today the app would have to guess it from the text |
| `lib/needs-you.ts`, `lib/dispatch.ts`, `lib/runner.ts`, `lib/routine-state.ts` | Modify | What the question stores and what the next run is told |
| `lib/answer.ts`, `lib/request-queue.ts`, `lib/skill-proposal.ts`, `lib/memory.ts`, `lib/fixture-candidate.ts` | Modify | Answering, taking back and proposals |
| `lib/question-facts.ts` | Create | What a card draws beside the words of a question. Without it the command would work this out in `bots.cjs` |
| `lib/spend-window.ts` | Modify | A spend stop names itself, so its own card opens |
| `lib/approval-text.ts` | Create | The text of an approval in a chat, one for all channels |
| `lib/delivery.ts`, `lib/conversation.ts`, `lib/request-drain.ts`, `lib/channel-approval.ts`, `lib/channel.ts`, `lib/channel-telegram.ts`, `lib/channel-terminal.ts` | Modify | Every chat uses that text and can offer NO alone. A pass waits for a held answer |
| `lib/run-changes.ts` | Create | The measured change. Today's one line runs git inside the bot's tree and leaves new files out |
| `lib/run-steps-diff.ts`, `lib/run-steps.ts`, `lib/run-steps-recorder.ts`, `lib/run-control.ts`, `lib/status.ts`, `lib/activity.ts`, `lib/timeline.ts`, `lib/run-history.ts`, `.skilled/bin/bots.cjs` | Modify | The small fields and what the command prints |
| `bots-tui/src/state/card.rs`, `bots-tui/src/text/shown.rs`, `bots-tui/src/components/key_fit.rs` | Create | The card as a model, a bot's text drawn by name and the one rule of the footer |
| `bots-tui/src/state/permissions.rs` and its update, keys and component files, `bots-tui/src/components/elsewhere_page.rs` | Create | The two new pages |
| `bots-tui/src/`, `bots-tui/tests/` and `tests/` | Modify | The rest of the app, the tests and the recorded frames, item by item |
| `bots-tui/design/`, `USER-GUIDE.md`, `ARCHITECTURE.md`, `approval-ladder.md`, the contracts of packet 003, the feature catalog and the manual tests | Modify | The words agree with the code |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/lib/standing-permission.ts
.skilled/skills/system-skilled-bots/runtime/lib/state-root.ts
.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts
.skilled/skills/system-skilled-bots/runtime/lib/answer.ts
.skilled/skills/system-skilled-bots/runtime/lib/runner.ts
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/step_row.rs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. "Drawing" names the sections of `design/drawings.md` with the exact frames and words.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | **The card shows what a yes would do.** A question that carries an action opens as `PERMISSION`. From top to bottom it shows who wants what, the deadline, the question in the bot's words, the whole command, details or plan between two dashed rules, where it runs, the answers and one line on what happens next. The action comes from its own field and never from the question. Drawing: 2.1, 2.2, 2.7 and 2.8 |
| REQ-002 | **Three answers.** `Yes`, `Yes, and don't ask again for ... until ...` and `No, and tell <bot> what to do instead`. Nothing is chosen when the card opens. An answer takes at least two presses. `Enter` sends only what was drawn before it was pressed. A yes stays locked until the evidence was read to its end. Drawing: 2.2 to 2.5 and 2.8 |
| REQ-003 | **A no with a reason goes back to the bot** as its next instruction, for each kind of action. No line of the prompt of the new run calls the declined action approved. Drawing: 2.4 and 2.13 change 6 |
| REQ-004 | **Nothing is sent by accident.** On a card that opened by itself a letter, a paste or an arrow never chooses or sends. A sentence with `Enter` goes to the message box. Typed words are never a yes. `Esc` closes the card and the question waits. Drawing: 2.1 Keys |
| REQ-005 | **A permission is stored for exactly what its row says**: one exact command by its digest or one named place. It ends at the drawn time, after 20 answers, when it is taken back or when the bot changes. Pay, credentials, merge and deploy never get one. Where none can stand, row 2 says why. Drawing: 2.5 and 2.13 |
| REQ-006 | **A page lists every permission** with what it covers, its end and its last use. `x` and `Enter` take one back. A permission taken back answers no later question. Drawing: 3 |
| REQ-007 | **An older yes approves nothing.** In a chain of runs only the newest answer may hand over an action. Drawing: 2.13 |
| REQ-008 | **A chat approves only what it showed.** Its message holds the whole action. When it cannot, it offers only a no and a yes from there is refused. Drawing: 2.13 change 11 |
| REQ-009 | **A bot's text cannot lie about its shape.** Characters nobody can see are named, wrapped lines are marked and lines are numbered. An action with a hidden secret can get no yes. A command that does another thing than the question says has a warning row of its own. Drawing: 2.1, 2.5 and 2.8 |
| REQ-010 | **Thinking is visible.** While a run works, its newest thought stands in the chat. The steps view shows each thought the runtime shares with its own mark, a bar and italic words, as Markdown and without raw signs. When there is none, one line says what is known. Drawing: 4.1 to 4.8 |
| REQ-011 | **It works at each size.** Each state of the card, the page of permissions, the steps and the chat can be read and used at 120, 80, 60, 46 and 32 columns, the card also at 24 columns by 8 rows. The footer keeps a word at `Esc`, with the one exception the drawings name. Drawing: 1.5 and 1.7 |
| REQ-012 | **The security review** of the permissions has no open finding of weight P0 or P1. Drawing: 7.2 |
| REQ-024 | **The pass for every question stays narrow.** It stands in the menu only, ends after an hour or 20 answers and answers only what a yes can answer. Pay, send, merge, deploy, credentials and a masked or cut action still ask. Its bot shows `NO QUESTIONS`. Drawing: 2.13 change 5 and 3 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-013 | For ten seconds `Ctrl+X` takes back the newest answer given from this window, whatever bot is shown. After that it works until the new run starts. The question opens again and a permission given with the answer ends. Drawing: 1.4 and 2.11 |
| REQ-014 | A question of a run that changed files shows the measured change: names, new, deleted, executable and linked files and the first changed lines. A yes waits until each name was drawn. Drawing: 2.6 |
| REQ-015 | A question that asks for no action opens as `QUESTION` and its answer approves nothing. `MEMORY`, `SKILL`, `TEST`, `FAILED`, `STOPPED` and `WARNING` have cards of their own with the answers the runtime takes. Drawing: 2.9 and 2.10 |
| REQ-016 | A bot whose question was answered, expired or withdrawn is not shown as done. The list says what comes next. Drawing: 5.2 |
| REQ-017 | The Health page shows the same bots, marks and order as `NEEDS YOU` and `FAILED` in the bots list. Drawing: 5.3 |
| REQ-018 | The label in the footer names the place the keys act on and each word beside a key says what that key does there. Drawing: 1.5 and 5.4 |
| REQ-019 | An answer that was refused, came too late or got no reply says so in plain words. Several questions are counted, `Ctrl+N` walks through them and a question in another repository has a group and a page. Drawing: 2.12 |
| REQ-020 | A finished run can be read back: `Ctrl+T` on its line opens the steps, an older one opens from the menu. Reading, failed and nothing kept each have their words. Drawing: 4.5 and 6.3 |
| REQ-021 | A letter on the page is text. `Ctrl+C` asks before it stops a run. `Esc` is one step back on each screen. A run has one set of words everywhere. Drawing: 1.2, 1.3 and 6 |
| REQ-022 | `DESIGN.md`, the two mockup files, the guides, the contracts and the manual tests say what the code does. Drawing: 1.6 |
| REQ-023 | The design loop runs at most 8 rounds of build, review and refine, as the operator decided. It ends when two strict reviewers find nothing of weight P0 or P1. Decision D3 of `../goal.md` |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The recorded frames of the card, the permissions page, the steps and the chat equal the drawings at 120, 80, 60, 46 and 32 columns
- **SC-002**: In the tests no sequence of fast typing on a card that opened by itself sends an answer
- **SC-003**: `npm test` in the runtime and `cargo test --locked` for the crate exit 0 with 0 failed tests
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The live view screen, the step rows in the chat and the search of phases 005 to 007 | The app items cannot start | All runtime items and three new app files go first (`scratch/build-graph.md` section 5) |
| Dependency | The review of the permission store in the review rounds of this phase | A fault in the store is found after the app items use it | No store item waits for it. T030 and T031 carry the review (L002 in `../decision-record.md`) |
| Risk | The card promises more than the runtime does | High: a yes or a no means something else than it says | The app is not merged without the prompt, the answer and the security items |
| Risk | A permission answers a question that only looks the same | High | It is bound to a digest or to one named place. One check serves the card, the answer and the run |
| Risk | A bot does another thing than the approved one | High and it stays | The card and the page say `Nobody checks that it does.` The sandbox is the limit |
| Risk | Many builders in one worktree | Medium | One owner for each file at a time and a proof of its own for each item |
| Risk | Eight rounds do not end by 05:00 | Medium | A round that repairs no heavy finding ends the loop. The rest is written down as follow-ups |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: Measuring the change of a run takes at most 30 seconds and holds at most 200 names, 64 KB for one patch and 1 MB for all of them
- **NFR-P02**: The card opens at once and shows `Reading the change…` until the change is there. No refresh of the app starts a process that it does not start today

### Security
- **NFR-S01**: No permission is given from a chat, inside a bot run or without a yes on an open question
- **NFR-S02**: Every action, path and patch is cleaned of stored secrets before it is stored or shown. The change is measured without running git inside the bot's tree

### Reliability
- **NFR-R01**: A field that is missing, an older runtime or a failed read never opens a yes or a permission
- **NFR-R02**: When an answer cannot be written, a permission given with it is taken away again
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an action that is empty or missing draws `hello did not show what it will run.` and offers no permission
- Maximum input: an action that does not fit in the next prompt ends the run as failed with `action-too-long`. Words over 2,000 characters are not sent
- Above 200 changed files the card counts by folder
- Two answers at the same time: the second one sees `ANSWERED` with the name and the words of the first
- Taking back while the run starts: the runtime decides under one lock and says `already-started` or `reopened`
- Smallest window: 24 columns by 8 rows shows the question page by page
- Failure path: a send without a reply is read back before anything is offered again
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 25/25 | The app and the runtime, 29 build items and one gate |
| Risk | 22/25 | What a yes approves, a store of permissions and text from bots |
| Research | 8/20 | Four studies and three review rounds are done. What two runtimes send for thinking is not known |
| **Total** | **55/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

Each has a decision for the night, taken as recommended and none blocks the build. The operator may turn it around in one place (drawings section 7.1).

- Does "don't ask again" cover the whole kind of action? The operator's words were "this kind of action for this bot". Decision: this exact command or one named place for a message. A whole kind would allow a command nobody saw.
- May a command with a variable in it get a permission? Decision: as drawn, yes. The security review can refuse it.
- What do Codex and OpenCode send when their model thinks? UNKNOWN. In the one paid run each it did not think. The frames hold for any text that comes.
- Do the operator's terminals pass `Ctrl+N` and `Ctrl+X` through? UNKNOWN until he tries them. The menu has both actions.
<!-- /ANCHOR:questions -->
