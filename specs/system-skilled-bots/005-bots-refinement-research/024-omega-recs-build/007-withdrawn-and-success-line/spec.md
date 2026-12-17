---
title: "Feature Specification: Phase 7: withdrawn-and-success-line"
description: "A question whose bot was removed, disabled or re-approved under other files still reads open, still holds the bot and still takes an answer, and no read says how often a bot has succeeded since its definition was approved. This phase derives a withdrawn needs-you state with its answer and resume refused, folds it beside expired on the screen, and adds a success line keyed on the approval."
trigger_phrases:
  - "withdrawn and success line"
  - "phase 7 withdrawn and success line"
  - "withdrawn needs-you state"
  - "success line since approval"
  - "omega rank 6 rank 7"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 7: withdrawn-and-success-line

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Implemented |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 7 of 12 |
| **Predecessor** | 006-tool-result-scan |
| **Successor** | 008-run-end-time-and-output-ceiling |
| **Handoff Criteria** | A removed, disabled or re-approved bot's open question reads `withdrawn` in `bots status`, `bots inbox --json` and on the screen, its answer and resume are refused, and `bots status` prints a success line keyed on the approval, with the bots vitest suite, typecheck, the crate suite and clippy green |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of the Omega recommendations build. It carries Omega research ranks 6 and 7 (sections 2.6 and 2.7 of `../../023-omega-research/research/research.md`), both effort S, risk Low, both CONFIRMED gaps. The research names 020/014 as their build home. 020/014 is already built in its own worktree, so these two ranks land here on top of it.

**Scope Boundary**: The needs-you state derivation, the answer and resume refusals, a per-run approval key, the success line in `bots status` and `runs show`, and the one-screen terminal UI's folded group, question card and run-detail sheet. No new CLI verb and no new needs-you item kind.

**Dependencies**:
- `020-bots-logic-build/014-screen-grants-and-runs` merged into this branch. It owns the run-detail sheet and the folded `expired` group this phase extends.
- The one-screen redesign's screen phases (019 002 to 006), already Complete.

**Deliverables**:
- A derived `withdrawn` state with one of three causes, shown by every read that shows item state
- `item-withdrawn` refusals on `bots answer` and on a resume run
- An approval key on every run record, and a success line since the current approval in `bots status` text and JSON and in `runs show`
- The screen's folded group holding withdrawn beside expired, a withdrawn card that takes no answer, and the success line on the run-detail sheet, with golden frames and headless pictures retaken
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`R` below is `.skilled/skills/system-skilled-bots/runtime`, `L` is `$R/lib`, `C` is `$R/bots-tui` and `B` is `.skilled/bin/bots.cjs`. Lines are as of `3dde91c9091`.

An item's state is `open`, `answered` or `expired` only (`$L/needs-you.ts:140`), derived from its own fields (`$L/needs-you.ts:320-323`). Nothing marks a question whose bot is gone or switched off. So the board counts an open item for a bot no longer on disk, which makes a row for it (`$L/board.ts:171-172`). `bots answer` checks only expiry before it takes an answer (`$L/answer.ts:436-437`). An open decision item holds its bot (`$L/needs-you.ts:503-512`). And a resume is refused only for an invalid item (`$L/runner.ts:1694-1697`) or a moved tree (`$L/runner.ts:1102-1112`). A resume of a bot whose definition was edited and then approved again proceeds. The approval it checks (`$L/runner.ts:1624-1627`) is the new one, and the parked run worked under the old files.

No read says how often a bot has succeeded under the definition the operator approved. The run summary keeps `definitionDigest` and `exitClass` (`$L/status-index.ts:84`, `:92`, filled at `:372` and `:388`). But that digest covers BOT.md only, while the approval also pins `bots/config.json`, the bot's AGENTS.md and its pinned skill references (`$L/approval.ts:242-247`). A run record keeps no approval digest at all (`$L/run-record.ts:112-119`). And a manual run rewrites the approval and its `approvedAt` every time (`$L/runner.ts:1647`), so the time of the approval cannot key the window either.

Omega models the first fact directly. An approval there is pending, resolved, withdrawn or expired, and withdrawn means the run ended or moved on before anyone decided (`docs/public-docs/deploy/approvals.md:34`, REPORTED). For the second, Omega judges a release against a window of finished runs by count, pass rate and freshness (`packages/core/src/online-evals.ts:1-10`, REPORTED).

### Purpose
A question that can no longer be acted on reads `withdrawn` everywhere, takes no answer, holds no bot and never resumes. And an operator can see how many runs succeeded since the approval now in force.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "export type NeedsYouState" .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts
140:export type NeedsYouState = 'open' | 'answered' | 'expired';
$ rg -c "withdrawn" .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts .skilled/skills/system-skilled-bots/runtime/lib/status.ts .skilled/skills/system-skilled-bots/runtime/lib/answer.ts .skilled/skills/system-skilled-bots/runtime/bots-tui/src
exit 1
$ rg -c "approvalKey|sinceApproval" .skilled/skills/system-skilled-bots/runtime/lib .skilled/bin/bots.cjs
exit 1
$ rg -n "const ordered = " .skilled/bin/bots.cjs
3758:    const ordered = [...inState('open'), ...inState('expired'), ...(all ? inState('answered') : [])];
```

Measured on `3dde91c9091`, 2026-12-13, from the checkout root. The last line shows that `bots inbox --json` drops any state it does not list, so a new state word left out of it would vanish from the JSON and from `bots show`. The builder re-measures on its base after 020/014 merges.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Derive `withdrawn` for an unanswered, unexpired decision item from three facts only. The bot's BOT.md is gone from a checkout that exists (`bot-removed`). Its `disabled` switch is set (`bot-disabled`). Or its current approval no longer matches the approval the parked run ran under (`approval-changed`).
- Refuse `bots answer` on a withdrawn item as `item-withdrawn`, and refuse the resume of a withdrawn item as a new refusal cause `item-withdrawn` with no failure class.
- Stamp every run record with an approval key, a SHA-256 over the approval digests the run ran under, and carry it into the status index summary.
- Add a success line, `since approval <approvedAt>: <done> of <n> runs done`, to the `bots status` bot row in text and JSON and to `runs show`.
- Extend the screen. Withdrawn items fold into 020/014's collapsed group beside expired. A withdrawn card says why and takes no answer. The run-detail sheet shows the success line. Golden frames are re-recorded, and the affected pictures are retaken headless.

### Out of Scope
- Withdrawing memory proposals, skill proposals or failure notices - they resume no parked run, and a failure notice holds no bot already.
- A paused bot - a pause is temporary and its items stay open, as today.
- Retracting or editing a chat prompt already sent for an item that is later withdrawn - the answer it carries is refused here, and the prompt lifecycle belongs to the channel children.
- Storing the withdrawn state - it stays derived, so re-enabling a bot or restoring its approval turns its unexpired items back to open.
- A light theme, a new key or a new palette command - the screen is dark only and the existing `expired` command opens the group.
- A payload contract bump - the new state word and fields are additive, and the screen already keeps an unknown state word (`$C/src/model.rs:766-774`).

### Files to Change

`T` is `$R/tests` and `K` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$L/approval.ts` | Modify | `approvalKeyOf(approval)`: SHA-256 over the definition, config and AGENTS digests and the sorted reference pins |
| `$L/run-record.ts` | Modify | Optional `identity.approvalKey: string \| null`, accepted by the record check |
| `$L/runner.ts` | Modify | Stamp the approval key after the approval step, refuse a withdrawn resume as `item-withdrawn` |
| `$L/run-context.ts` | Modify | The `item-withdrawn` refusal cause, class null |
| `$L/needs-you.ts` | Modify | `withdrawnCause()`, `'withdrawn'` in `NeedsYouState`, the listing derivation, and the holds skipping it |
| `$L/answer.ts` | Modify | Refuse `item-withdrawn` after the expiry check |
| `$L/status-index.ts` | Modify | `approvalKey` in `RunSummary` |
| `$L/status.ts` | Modify | Withdrawn item rows, the `held` flag and the waiting count, the bot row's `sinceApproval`, the text parts |
| `$L/activity.ts` | Modify | Export the run grouping so the success line counts done and failed the way the activity read does |
| `$L/run-history.ts` | Modify | `sinceApproval` on the run detail and one text line |
| `$B` | Modify | Inbox JSON lists withdrawn after expired with its cause, the answer refusal line, `runs show` passes the line |
| `$T/approval.vitest.ts`, `needs-you.vitest.ts`, `answer.vitest.ts`, `resume.vitest.ts`, `board.vitest.ts`, `status.vitest.ts`, `status-index.vitest.ts`, `run-history.vitest.ts`, `cli-logic.vitest.ts` | Modify | One case per requirement, each failing on the code before the change |
| `$C/src/model.rs` | Modify | `ItemState::Withdrawn`, the item's `withdrawn_cause`, the run detail's `since_approval` |
| `$C/src/state/timeline.rs` | Modify | Fold withdrawn items into the group 020/014 added |
| `$C/src/components/timeline_event.rs` | Modify | The group line counts both kinds |
| `$C/src/state/palette.rs` | Modify | The `expired` command's description counts both kinds |
| `$C/src/layout/overlay.rs`, `$C/src/update/overlay.rs` | Modify | The `Withdrawn` card word and cause, `item-withdrawn` takes the card gone |
| `$C/src/state/health.rs` | Modify | The success line row on the run-detail sheet |
| `$C/tests/panes/timeline.rs`, `$C/tests/answer_flow/card.rs`, `$C/tests/golden.rs`, `$C/tests/golden/`, `$C/tests/fixtures/payloads/` | Modify | Fold, card, sheet and frame cases at 80x24, 70x16 and 60x14 |
| `$K/assets/screenshots/terminal-screen/` | Modify | The retaken headless pictures, index and contact sheet |
| `$K/USER-GUIDE.md`, `$C/design/DESIGN.md` | Modify | The withdrawn state, its causes and the success line |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `listNeedsYouItems` reads an unanswered, unexpired decision item as `withdrawn` with `withdrawnCause` set, in this order: `bot-removed` when the caller passed a checkout root that exists and `bots/<id>/BOT.md` is missing there, `bot-disabled` when the bot's `disabled` switch is set, `approval-changed` when the current approval's key differs from the parked run record's `approvalKey`, or, for a record with no key, when the approval's `definitionDigest` differs from the record's, or when no approval reads. `needsYouState()` itself is unchanged. |
| REQ-002 | `bots answer` on a withdrawn item exits refused with `item-withdrawn` and the cause as detail, writes no answer, no grant and no resume request. An item both expired and withdrawn still refuses `item-expired`. |
| REQ-003 | A resume run whose item is withdrawn is refused with cause `item-withdrawn` and no failure class, writes a refusal record, and the drain quarantines its request. On the code before the change, the resume of an item whose bot was edited and then approved again runs. |
| REQ-004 | A withdrawn item holds nothing. `holdForBot` and `openItemForBot` skip it. `bots list` makes no row for a bot whose only item is withdrawn and whose BOT.md is gone. The `bots status` bot row gets no `held` flag from it, and `waitingElsewhere` does not count it. |
| REQ-005 | Every run record written after the change carries `identity.approvalKey`, equal to `approvalKeyOf` of the approval in force when the run passed its approval step, or null when none reads. The status index summary carries the same key. A record without the field still reads. |
| REQ-006 | The `bots status --json` bot row carries `sinceApproval: { approvedAt, done, failed }`, counting only runs whose `approvalKey` equals the current approval's key. A run grouped `done` by the activity read counts as done, one grouped `failed` as failed, and stopped and parked runs count as neither. It is null when the bot has no readable approval. The text row appends `since approval <approvedAt>: <done> of <done+failed> runs done`, or `since approval <approvedAt>: no runs yet`, after every existing part. |
| REQ-007 | A withdrawn item shows as `withdrawn` with its cause in every read: the `bots status` item row (state `withdrawn` and `withdrawnCause`, text first column `withdrawn` with `withdrawn <cause>` appended last), `bots inbox` text, and `bots inbox --json` and `bots show --json`, which list withdrawn items after expired ones. |
| REQ-008 | The screen reads `withdrawn` as `ItemState::Withdrawn` and folds those items into 020/014's collapsed group beside expired ones. The group line reads `N expired questions` with expired items only, `N withdrawn questions` with withdrawn only, and `E expired, W withdrawn` with both. The `Ctrl+P expired` hint is drawn only when the chat pane can hold it: the golden frames show the short `· Ctrl+P expired` hint at 80x24 and the heading alone at 70x16 and 60x14. A pane that holds the command-only `Ctrl+P expired` tier but not the short hint draws that. The `expired` palette command opens and folds both kinds. |
| REQ-009 | A withdrawn question card draws the state word `Withdrawn` and its cause in words (`bot removed`, `bot disabled` or `approval changed`). Enter never arms it, its hint row names only `Esc leaves the card`, and an `item-withdrawn` refusal takes an open card to gone, as `item-expired` does. |
| REQ-010 | The group line, the withdrawn card and the success line row draw with nothing clipped at 80x24, 70x16 and 60x14, in the dark sheet and in the 16-colour and mono tiers, and the changed golden frames are re-recorded only after an eye review. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-011 | `runs show --json` carries `run.sinceApproval` for the run's bot in the same shape, `runs show` text prints one `since approval` line, and the screen's run-detail sheet draws it as a `since approval` row. |
| REQ-012 | Every terminal-screen picture that shows the bot page's folded group, a question card or the run-detail sheet is retaken by the capture harness with `--no-window`, none from a real window, and the index and contact sheet are bumped. The user guide and DESIGN.md name the withdrawn state, its three causes and the success line. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A removed bot's open question reads `withdrawn` in a test, matching the research's phase 2 exit check.
- **SC-002**: `(cd $R && npx vitest run --no-coverage)` reports 0 failed, `npm --prefix $R run typecheck` exits 0, `cargo test --locked` in `$C` prints no FAILED line and clippy exits 0.
- **SC-003**: The success line in `bots status` resets when the approval changes and not when a manual run re-approves the same files.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 020/014 merged into this branch | It adds the folded group, the `expired` command and the run-detail sheet this phase extends | The build starts only once its merge commit is an ancestor of the base, the setup task checks it |
| Dependency | Sibling builds on the same files (plan.md seams) | Merge conflicts in `status.ts`, `runner.ts`, `needs-you.ts`, `run-history.ts` and `$B` | Append-only text parts and small, named seams, the coordinator merges in order |
| Risk | Behaviour change: a re-approved bot's parked question no longer resumes | Med | Deliberate, per the research's correction. It is named in the user guide, and the operator runs the bot again by hand |
| Risk | One `bots/config.json` edit followed by a re-approval withdraws that bot's parked items | Low | The config shapes every run, so the parked work did run under other settings. Approval is per bot, so only re-approved bots are affected |
| Risk | A damaged approval file reads as `approval-changed` | Low | Such a resume is already refused `definition-unapproved`. A later `bots enable` that writes the same digests turns the item open again |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: One listing reads each bot's approval and disabled switch at most once and each parked run record at most once, pinned by a call-count case over 50 items of 3 bots.
- **NFR-P02**: The success line reads only the status index snapshot it already holds and opens no run record.

### Security
- **NFR-S01**: No new field, refusal line or log line carries question text, answer text, a prompt, a secret value or a file path from the approval pins. The approval key is a digest of digests, and status prints `approvedAt`, never the key's inputs.
- **NFR-S02**: Withdrawal only ever takes an answer away. No fact turns a withdrawn or expired item into an answerable one except the bot coming back under the same approval key.

### Reliability
- **NFR-R01**: The withdrawn state is derived on every read and never stored, so no write is added to any item file and a read that cannot judge a fact leaves the item as it would read today.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A bot with an approval and no runs since it: `sinceApproval` is `{ approvedAt, done: 0, failed: 0 }` and the text reads `no runs yet`. A bot with no readable approval: `sinceApproval` is null and no text part is added.
- Maximum input: Run summaries written before the field have no `approvalKey` and are never counted, so the window starts empty after the upgrade. An item whose parked record has no key falls back to the definition digest alone.
- Failure path: The checkout root is missing or not passed (a relinked or moved checkout): removal is not judged, and only the switch and the approval are. A parked run record that does not read falls back to the approval's existence alone, so it reads `approval-changed` only when no approval reads.
- Precedence: answered wins, then expired, then withdrawn, then open. An item past expiry and withdrawn reads `expired`, and `bots answer` says `item-expired`.
- Kinds: Memory proposals, skill proposals and failure notices are never withdrawn.
- Reversal: A disabled bot re-enabled under the same files reads its unexpired items `open` again, and they hold it again.
- Manual run: A manual run that re-approves unchanged files keeps the same approval key, so the window and the parked items are untouched. One that approves drifted files starts a new key.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 17/25 | About 20 files in TypeScript and Rust, about 500 LOC, runtime reads plus the screen |
| Risk | 12/25 | A deliberate resume behaviour change and a hold change, no auth, no breaking payload change |
| Research | 6/20 | Both ranks CONFIRMED, the open question is decided here |
| **Total** | **35/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Research open question 6, the success line's key, is decided: key it on the approval digests through `approvalKey`, not "since this BOT.md". The BOT.md digest misses a config, AGENTS.md or skill change the approval pins (`$L/approval.ts:242-247`). A window keyed on it would mix runs of two different approved setups under one number. The same key decides `approval-changed`, so one fact drives both ranks. Recorded as D2 in `goal.md`.
- None blocking once 020/014 is merged.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Source research**: `../../023-omega-research/research/research.md`, sections 2.6, 2.7, 4 and 5
