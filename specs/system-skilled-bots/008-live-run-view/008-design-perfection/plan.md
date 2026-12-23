---
title: "Implementation Plan: Phase 8: design-perfection"
description: "How the finished design is built: the runtime first, then the card and the pages of the app, by parallel builders with one owner for each file, then at most eight rounds of review."
trigger_phrases:
  - "design perfection plan"
  - "approve card build plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 8: design-perfection

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node for the runtime, Rust 1.92 for the app |
| **Framework** | `ratatui` 0.30 and `crossterm` 0.29. No new dependency. `serde_json` has the feature `raw_value` on |
| **Storage** | The JSON files of the state folder: `needs-you/`, `grants/`, `grants-history.jsonl` and the inbox of requests |
| **Testing** | `vitest` for the runtime, `cargo test` with a fake command and recorded frames for the app |

### Overview
The runtime decides what a question is, what a yes hands over and what a permission covers. The app draws those answers and works out none of them. The runtime part has no app file in it, so it is built first and beside the last work on the live view.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `design/drawings.md` has no open P0 or P1 of its reviews
- [ ] Section 6 of `../shared-contract.md` holds each field a builder needs
- [ ] The three outside conditions in `scratch/build-graph.md` section 1 are known to have happened, each for the items that wait for it

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `npm run typecheck` and `npm test` in `system-skilled-bots/runtime` exit 0
- [ ] `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings` and `cargo test --locked` for the crate each exit 0
- [ ] `scratch/rounds/` holds 1 to 8 reports and the last one names two verdicts or the exit without progress
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One decider, thin screen. The runtime sends `asks`, `standing`, `clash` and `where`. The app never reads a kind, a place or a command out of a text.

### Key Components
- **`lib/command-kinds.ts`**: splits a command into parts and names its kinds from one table. Without it the card cannot tell a delete from a deploy
- **`lib/question-kind.ts`**: approval or answer, once, when the bot asks
- **`lib/standing-permission.ts`**: `standingReach` is the only check. The card, the answer and the run all ask it
- **`lib/state-root.ts`**: the files of the permissions, their lock and their history
- **`lib/needs-you.ts`**: the stored question and the prompt of the next run
- **`lib/question-facts.ts`**: what a card draws beside the words of a question
- **`lib/approval-text.ts`**: the text of an approval in a chat and whether one message holds it whole
- **`lib/run-changes.ts`**: the measured change of a run
- **`src/state/card.rs`**: the card as data: what is read, chosen, typed and sent. It draws nothing, so each rule has a test without a screen
- **`src/text/shown.rs`**: a bot's text as cells with names for what nobody can see
- **`src/components/key_fit.rs`**: the one rule that shortens a footer

### Data Flow
The bot ends its run with a question and `[ARGS]`. The runner removes secrets, works out `asks`, the digest and the kinds and stores the item. `bots inbox --json` adds what may be offered. The app draws the card. `bots answer` writes the permission and the answer and holds the new run for ten seconds. The run is built from `basePrompt`, the earlier questions and the newest answer. At a later question the runtime asks `standingReach` and compares the digest before it answers alone.

### What must not change
- The file `events.jsonl` keeps version 1. `ms` on `thinking` is an added field
- Older items, older permissions and an older app stay readable. An old permission grants nothing
- A bot's own run can never give, change or take back a permission
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `buildResumedPrompt` in `lib/needs-you.ts` | names the arguments as approved before it looks at the scope | update | tests of R2 |
| `useApproval` on the resume in `lib/runner.ts` | stops the run of a no for four kinds | update, skipped for a stored no | tests of R2 |
| `standingReach` in `lib/standing-permission.ts` | refuses each question that shows arguments | update, the other way round | tests of R1 |
| `deliveryMessage`, `needsYouText` and `openPrompts` | build a chat text from the question alone | update, one shared text | tests of R5, R6 and R9 |
| `keptTreeDiffStat` in `.skilled/bin/bots.cjs` | runs git inside the bot's tree | replace with `lib/run-changes.ts` | tests of R7 and R9 |
| `listStoredGrants`, `bots grants` and the page of permissions | read the store | update | tests of R1, R9 and A9 |
| `lib/channel-approval.ts`, `lib/channel.ts`, `lib/channel-telegram.ts`, `lib/channel-terminal.ts` | offer YES and NO as a pair or the bot's replies | update, NO can stand alone | tests of R6 |
| `revokeBotGrants`, `grantIdParts` and `readLiveGrant` in `lib/state-root.ts` | expect one permission for each kind | update, read the folder | tests of R1 |
| `validateNeedsYouItem` in `lib/needs-you.ts` | refuses an item with a key it does not know | update with each new field | tests of R2 |

Required inventories:
- Producers of an answer: `rg -n 'answerItem\(' .skilled/bin/bots.cjs .skilled/skills/system-skilled-bots/runtime/lib`.
- Readers of the action: `rg -n 'approvedArgs|shownArgs' .skilled/bin/bots.cjs .skilled/skills/system-skilled-bots/runtime`.
- Matrix axes: kind of action, what was shown (command, details, plan, change or nothing), scope (once, always or deny), where the answer came from (app, terminal or chat) and whether an older answer stands in the chain.
- Invariant: a run gets an approved action only from the newest answer, only when that answer is a yes and only the action whose digest the operator was shown.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the drawings, the contract and the state of the store and takes the test counts. Implementation builds the items of `scratch/build-graph.md`, the runtime first. Verification is the security review, the design rounds, one whole gate and a look at the real app. Follow the ordered tasks in `tasks.md`, which owns their state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

A builder writes the test of its rule first and runs only its own files, once. The normal case and one edge case for each public function, plus one case for each safety rule. The suites run once, in the gate.

| Item | What its tests must show |
|------|--------------------------|
| R1 | Each row of the table of kinds. The `not-listed` commands of drawing 2.5. Two permissions of one kind in the list, taken back one by one and ended together by `bots enable`. The pass on a masked action. Each reason of `because`. Same command, other command, other place, end reached, 20 answers, version 1 and no `covers` |
| R2 | Each row of the table "Which title" with the four questions that are no approval. A no with a reason for send, merge, deploy and credentials starts a run that holds it. Yes, then a plain question: the third prompt holds no `Approved action`. An action that does not fit. The pass leaves `Which channel should I use?` alone |
| R3 | `No, push it to a branch instead` with the scope `once` is refused. Take back before, during and after the start of the run and after the deadline. A failed write leaves no permission |
| R4 | A draft changed after it was shown. A zero-width and a tag character in a skill, a memory and a test |
| R5 and R6 | A whole action, one that is hidden, one that is too long and one beside a changed tree. A yes from a chat to the last three is refused, by a press, by a typed `yes` and by `1`. A held request runs in the same pass |
| R7 | New, changed, deleted, executable and linked files, one with a blank in its name, 201 files, a file over 1 MB, a bot that set git config in its tree |
| R8 and R9 | Each new field in the printed JSON and that no old field is gone. The clash row in its four forms |
| A1 and A7 | `↑ Enter`, `1 Enter` in one burst and a sentence with `Enter` two seconds after a card opened by itself, on a `PERMISSION` and on `Your answer`: nothing is sent. A yes before the end was read: nothing is sent. Typed `yes`, `ok` and `2`. Words are kept over `Esc`, `Tab` and `Ctrl+N` |
| A1 and A6 | The shape of the card stays the same through each choice and four rows of words. Each frame of drawing 2 at its drawn widths, 24 by 8 among them |
| A2 and A3 | Each row of the table "Text from a bot". Each footer of the drawings |
| A4 | A reply with each new field and one of an older runtime without them |
| A9 | The page at five widths, taking back with its three outcomes, none yet and a failed read |
| A10 and A11 | The five rows of drawing 5.2. Health and the list hold the same bots |
| A12 and A13 | A thought with a heading, bold words and a list shows no raw sign. The chat block at five widths. A run without thinking in its three forms |
| A14 | A letter on the page, `Ctrl+C` once and twice, `Ctrl+X` with a draft and `Ctrl+X Ctrl+E`, four ways to open a card |
| A15 | Each changed frame is held against its drawing |

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Tables, digests, the store, the card as a model, text of a bot and the footer rule | `vitest`, `cargo test --lib` |
| Integration | A question from the ask to the prompt of the next run, printed JSON and the flow of the app against the fake command | `vitest`, `cargo test --test answer_flow`, `--test permissions` and `--test live` |
| Frames | Each drawn state at its widths, in color, mono and ASCII | `cargo test --test golden` and `--test gallery` |
| Security | The attacks of `scratch/build-graph.md` section 7 | a reviewer who did not write the code |
| Manual | One question answered at 80 by 24 and at 46 by 24 in a real terminal against the fake command | `tmux` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phases 005 to 007 in the worktree | Internal | Green | None any more. They stand in the worktree |
| Review of the permission store | Internal | Green | None any more. T030 and T031 carried it (L002 in `../decision-record.md`) |
| The work on `lib/run-steps.ts` | Internal | Green | None any more. R8 is built |
| Other phases that edit `USER-GUIDE.md` and `ARCHITECTURE.md` | Internal | Green | None any more. R10 is done |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: An answer is sent that nobody chose, a permission answers a question it does not cover or the gate stays red.
- **Procedure**: Before the merge: leave the changes of the item out. After it: `git revert` of the merge commit and a new build of the app. `bots grants revoke <id>` ends a permission at once. An older runtime reads no file of version 2 as a permission, so after a revert every bot asks again. It refuses each question that holds a new field (`unknown-key`) as well, so answer or dismiss the open questions before a revert.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Runtime R1 to R9 ──► Security S1 ──────────┐
Setup ──► Live view landed ──► App A0 to A16 ──► Rounds ──► Gate
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Runtime | Setup and the review of the store | Security, the documents and the gate |
| App | The live view of phases 005 to 007 | The rounds and the gate |
| Security | R9 | The gate |
| Rounds | A15, A16 and R9 | The gate |
| Gate | Everything above | Merge |
<!-- /ANCHOR:phase-deps -->
