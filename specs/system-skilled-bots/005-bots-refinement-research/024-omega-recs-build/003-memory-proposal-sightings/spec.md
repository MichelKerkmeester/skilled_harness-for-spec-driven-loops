---
title: "Feature Specification: Phase 3: memory-proposal-sightings"
description: "A run that proposes a fact already waiting in an open memory proposal is skipped and leaves no trace on the item, so the operator cannot tell a fact one run named once from one every run keeps naming. This phase counts each repeat on the open item, with the last run and its source, and never promotes the fact."
trigger_phrases:
  - "memory proposal sightings"
  - "phase 3 memory proposal sightings"
  - "sighting count memory proposal"
  - "repeated remember fact count"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: memory-proposal-sightings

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
| **Phase** | 3 of 12 |
| **Predecessor** | 002-retry-after-ceiling |
| **Successor** | 004-recipe-smoke-and-acceptance |
| **Handoff Criteria** | With fakes only, a second and a third run that propose the same fact leave one open item whose `sightings` reads 3 and names the last run and its source, the fact is in no memory file, and `bots inbox` shows the count |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Omega recommendations build. It builds Omega research rank 10 (`023-omega-research/research/research.md` section 2.10): a sighting count on an open memory proposal. The research places it in adoption phase 1, the small runtime fixes with no dependency (section 4), and its exit check is "a repeated proposal raises the count on the open item". Omega's own form, `evidenceCount` raised on a repeat and promoted after `promoteAfter` (`packages/core/src/learning.ts:1422-1437`, `omega.agent.json:18-23`, REPORTED in the research), is taken for the count only. Automatic promotion is on the research's do-not-take list.

**Scope Boundary**: The repeat branch of the runner's memory proposal step, three optional fields on a memory proposal item, the item lock around the count, and the `bots inbox` read. No promotion, no new item kind, no status index column and no terminal screen change.

**Dependencies**:
- None. The duplicate refusal this phase extends is built and merged (020/001 is Complete).

**Deliverables**:
- `recordProposalSighting` in `lib/needs-you.ts`, which raises the count on the open item under the item lock
- The runner's `fact-proposed` branch calling it with the run's id and source
- `sightings`, `lastSightingRunId` and `lastSightingSource` on the `bots inbox` JSON row and one count line in its text form
- The user guide and the lib README naming the count and the rule that only the operator confirms
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
When a run's reply proposes a fact that an open memory proposal of the same bot already holds, `memoryProposalBlock` returns `fact-proposed` (`runtime/lib/runner.ts:585-588`) and the runner only records a skip event on that run (`runtime/lib/runner.ts:2531-2536`). Nothing is written to the open item, which keeps only the first run's id and the fact (`runtime/lib/runner.ts:2545-2571`), so an operator reading `bots inbox` cannot tell a fact one run named once from a fact ten runs keep naming, and cannot see which kind of run keeps asking.

### Purpose
A repeated proposal of the same fact raises a count on the existing open item and names the last run and its source, so the operator weighs repeats when deciding, while confirming the fact stays the operator's act alone.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i 'sighting' .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts .skilled/skills/system-skilled-bots/runtime/lib/runner.ts .skilled/bin/bots.cjs
exit 1
$ rg -n "reason: 'fact-proposed'" .skilled/skills/system-skilled-bots/runtime/lib/runner.ts
588:    if (waiting) return { reason: 'fact-proposed', detail: null };
exit 0
```

Read at HEAD `3dde91c9091`. The existing test `memory proposal: a fact already stored or already proposed raises no second item` (`runtime/tests/runner.vitest.ts:1565-1582`) pins one item and a `fact-proposed` event, and asserts nothing on the item after the repeat. No vitest was run for this plan.
<!-- /ANCHOR:measured-behavior -->

### Evidence at HEAD

| Fact | Where |
|------|-------|
| The repeat check matches an open `memory-proposal` of the same bot by collapsed, lower-cased fact, and returns no item id | `runtime/lib/runner.ts:568-598`, the match at `:585-587` |
| The repeat branch records `skippedProposal` and one observability event, and writes nothing to the item | `runtime/lib/runner.ts:2528-2536` |
| A new proposal item is keyed by its run id, carries `options: ['confirm', 'reject']` and the fact | `runtime/lib/runner.ts:2545-2571` |
| The run's requesting source is `seed.source`: `manual`, `schedule`, `resume`, or a queued request's own source such as `continue` | `runtime/lib/runner.ts:1545`, `:244`, `:247` |
| A queued source is held to `/^[a-z][a-z0-9-]*$/` | `runtime/lib/request-record.ts:134`, `:291` |
| The item validator refuses any key outside `ITEM_KEYS` | `runtime/lib/needs-you.ts:142-164`, `:226-227` |
| Every answer takes the item lock and re-reads the item before it writes | `runtime/lib/needs-you.ts:763`, `:854`, `runtime/lib/answer.ts:373` |
| A confirmed proposal writes an entry whose source names the item's run, and the confirm's idempotence check reads that source | `runtime/lib/answer.ts:159-176` |
| `bots inbox --json` builds each row from a fixed key list, and the text form prints the question and options | `.skilled/bin/bots.cjs:3775-3787`, `:3794-3806` |
| The screen's inbox item struct ignores unknown keys (no `deny_unknown_fields`) | `runtime/bots-tui/src/model.rs:237-261` |
| The payload contract test freezes the inbox shape printed by a world with decision items only | `runtime/tests/payload-contract.vitest.ts:83-110`, `runtime/tests/fixtures/payload-shapes.json:81` |
| The status index keeps only ids and times of an item | `runtime/lib/status-index.ts:430-437` |

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add three optional fields to a memory proposal item: `sightings` (an integer of 2 or more, absent reads as one), `lastSightingRunId` and `lastSightingSource`, with validation in `validateNeedsYouItem`.
- Add `recordProposalSighting` to `needs-you.ts`, which takes the item lock, re-reads the item, raises the count only while the item is still an open memory proposal, and refuses a second count from the run it already names last.
- Return the matched item's id from `memoryProposalBlock` and call `recordProposalSighting` from the runner's `fact-proposed` branch with the run's id and `seed.source`, adding the item id, the new count or the skip reason to the existing skip event.
- Print the three fields on a `bots inbox --json` row that carries them, and one `proposed <n> times, last by run <run-id> from <source>` line under the question in the text form.
- Describe the count, and that confirm stays the operator's, in `USER-GUIDE.md` and the `needs-you.ts` row of `runtime/lib/README.md`.

### Out of Scope
- Promoting a fact after any number of sightings - the research puts automatic memory writes on its do-not-take list, and confirm stays mandatory.
- Extending an item's expiry on a sighting - an expired proposal keeps its date, and a repeat after expiry raises a fresh item as it does today.
- Re-delivering the item to a channel on a sighting - the open item was already sent, and a count is not a new question.
- A sightings column in the status index or a draw in the terminal screen - the index keeps ids and times only, and the crate already ignores the new keys. A later screen child can draw the count.
- Counting repeats on skill proposals or decisions - neither kind has a repeat check today.
- The race where two runs propose a new fact at the same instant and raise two items - it exists today and this phase leaves it as it is.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts | Modify | The three item fields, their validation and `recordProposalSighting` under the item lock |
| .skilled/skills/system-skilled-bots/runtime/lib/runner.ts | Modify | `memoryProposalBlock` returns the item id, and the `fact-proposed` branch records the sighting and names it in the skip event |
| .skilled/bin/bots.cjs | Modify | `inboxVerb` prints the three fields on a JSON row that has them and one count line in text |
| .skilled/skills/system-skilled-bots/runtime/tests/needs-you.vitest.ts | Modify | Validation, lock, closed-item and same-run cases |
| .skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts | Modify | Repeat count, no promotion and the event fields |
| .skilled/skills/system-skilled-bots/runtime/tests/cli-run.vitest.ts | Modify | The inbox JSON row and text line of a repeated proposal |
| .skilled/skills/system-skilled-bots/runtime/tests/answer.vitest.ts | Modify | Confirm on a counted item writes one entry naming the first run |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md | Modify | One paragraph on repeats beside the memory proposal inbox example |
| .skilled/skills/system-skilled-bots/runtime/lib/README.md | Modify | The `needs-you.ts` row names the sighting fields and the lock |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | With the codex stub, a first manual run that prints `[REMEMBER] user Prefers ISO dates.` and a second that prints `[REMEMBER] user Prefers  ISO dates.` leave exactly one item, keyed by the first run, whose `sightings` is 2, `lastSightingRunId` is the second run's id and `lastSightingSource` is `manual`. A third repeat makes `sightings` 3. |
| REQ-002 | Sightings never promote. After three repeats the shared memory file and the bot's own file hold no entry for the fact, the item's `answer` is null, its `options` are `['confirm', 'reject']` and its `question` is unchanged. A later `bots answer <item> confirm` appends exactly one entry whose source is `bot:<id> (run <first run id>)`. |
| REQ-003 | The count is written only under the item lock and only on a still-open memory proposal. When an answer lands between the runner's check and the count, the stored answer is kept byte for byte and no count is added. When another process holds the lock past the wait, no count is added, no second item is raised, the run still completes, and its skip event names `item-busy`. |
| REQ-004 | `validateNeedsYouItem` accepts an item without the three fields as before, accepts all three together on a `memory-proposal`, and refuses with `item-field-invalid` and the field's name: any of them on another kind, only one or two of them, a `sightings` that is not an integer of 2 or more, a `lastSightingRunId` that is not a safe segment, and a `lastSightingSource` that does not match `/^[a-z][a-z0-9-]*$/` or is longer than 64 characters. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | `bots inbox --json` prints `sightings`, `lastSightingRunId` and `lastSightingSource` on a row whose item carries them and omits all three otherwise, so the frozen payload shape and every existing inbox golden stay unchanged. The text form prints `\tproposed <n> times, last by run <run-id> from <source>` after the question line of such an item. |
| REQ-006 | The repeat run's `memory-proposal` `skipped` event carries the matched item id as `detail`. When the count landed, its `reason` is `fact-proposed` and it carries the new count as `count`. When no count was written, it carries no `count` and its `reason` is the word that stopped the sighting: `item-busy`, `item-closed`, `already-counted`, `not-a-proposal`, `item-unknown`, `item-missing`, `item-unreadable`, `item-invalid`, `item-field-invalid`, `unknown-key`, `item-id-not-run-id`, `item-id-invalid`, `identity-invalid`, `source-invalid` or `item-unwritable`. Every field is a key the shared observability sink already keeps, so the phase changes no sink it does not own; the narrowed event contract is recorded in ADR-001 of `decision-record.md`. The fact text appears in no field this phase adds to an event, an item or a run record. |
| REQ-007 | A second call of `recordProposalSighting` for the run id the item already names in `lastSightingRunId` leaves `sightings` unchanged and reports `already-counted`. |
| REQ-008 | `USER-GUIDE.md` and the `needs-you.ts` row of `runtime/lib/README.md` say that a repeated proposal raises the count on the open item and that only an operator's confirm writes the fact. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The research's phase 1 exit check holds: a repeated proposal raises the count on the open item, pinned by a runner test that fails on the code before the change.
- **SC-002**: No test or code path writes a fact to memory without an operator's `confirm`, after any number of sightings.
- **SC-003**: The targeted suites (`needs-you`, `runner`, `cli-run`, `answer`, `payload-contract`) each print 0 failed and `npm --prefix $R run typecheck` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | None to wait for. The item lock and the duplicate check are merged | Low | Start at once |
| Risk | The count's write overwrites an answer given between the check and the write | High | The count takes the same item lock every answer takes, re-reads the item and writes only while it is open (REQ-003) |
| Risk | In-flight siblings edit the same files (`runner.ts`, `needs-you.ts`, `bots.cjs`) | Med | Each edit is local to one function. plan.md names the siblings and the merge order |
| Risk | A new always-present JSON key moves the frozen inbox payload shape and the screen's fixture lag | Med | The keys are printed only when the item carries them (REQ-005), and the payload contract suite runs as a gate |
| Risk | A changed `source` on the confirmed entry breaks confirm's idempotence check | Med | The entry keeps naming the item's first run (REQ-002). The last run lives only on the item |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: A sighting adds one item read and one atomic write to a run that already lists the needs-you folder. The lock wait is bounded by the existing `LOCK_WAIT_MS` of 2,000 ms (`runtime/lib/needs-you.ts:681`).

### Security
- **NFR-S01**: The fact, the question and the reply are never logged or written by this change. The added event fields are the item id, a count and a fixed reason word. The fact reaches the item only through the path that already ran `findSecretLiteral` on it (`runtime/lib/runner.ts:2527-2531`).
- **NFR-S02**: No credential, token or secret value is read, written or logged. `lastSightingSource` is pattern-checked, so request text cannot reach the item through it.
- **NFR-S03**: The change adds no approval path. A sighting never answers, grants or confirms an item.

### Reliability
- **NFR-R01**: A sighting that cannot be written, for a busy lock, a closed item or a failed write, never changes the run's outcome or exit code and never raises a second item.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an item written before this phase carries none of the three fields. It validates, reads as one sighting, prints no count line and no new JSON key.
- Maximum input: a bot on a one-minute schedule repeats the fact for the 30-day default expiry, about 43,200 sightings. The count is a plain integer with no ceiling, and the validator accepts any safe integer of 2 or more.
- Failure path: the item lock is held past the wait. The runner writes no count, raises no second item, completes the run with its own exit, and the skip event carries the item id as `detail` with `item-busy` as its `reason`, because the word that stopped the count is the more specific of the two.
- Closed between check and count: the item is answered or expires after `memoryProposalBlock` saw it open. The count is skipped as `item-closed` and the answer is untouched. The next repeat follows today's rule for a closed item.
- Same run twice: a re-entry for the run already named last is refused `already-counted` and the count stays.
- Different bots: the same fact from another bot matches no open item, because the check keys on `proposalBotId`, and raises that bot's own item as today.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | 3 source files and 4 test files, about 220 LOC, one runtime |
| Risk | 9/25 | A shared item file written under a lock, an additive JSON contract, no auth |
| Research | 3/20 | Done in the Omega research. This phase rechecked every line at HEAD |
| **Total** | **20/70** | **Level 2** |

`recommend-level.sh --loc 220 --files 7 --api` printed Level 1 (score 37/100). The parent scaffolded this child at Level 2, and the lock and the JSON contract earn the verification checklist, so it stays Level 2.
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Should the first item also carry its run's source, so the source of every sighting is on the item? Decision for this phase: no. The first run's source is in its run record, found by the item's `runId`.
- Should the terminal screen draw the count? Not in this phase. The crate ignores the new keys today, and a later screen child owns the draw.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Research**: `../../023-omega-research/research/research.md` sections 2.10, 3 and 4
