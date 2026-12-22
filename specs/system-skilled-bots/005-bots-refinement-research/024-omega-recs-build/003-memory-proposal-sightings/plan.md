---
title: "Implementation Plan: Phase 3: memory-proposal-sightings"
description: "Count each repeat of an open memory proposal on the item itself, under the item lock every answer takes, name the last run and its source, and show the count in bots inbox. Nothing is ever promoted."
trigger_phrases:
  - "memory proposal sightings plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: memory-proposal-sightings

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime (`runtime/lib`), the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The needs-you item store and its item lock, the runner's post-run step |
| **Storage** | The item JSON file under `<state root>/<identity>/needs-you/`, written by temp file and rename |
| **Testing** | vitest with the codex stub executor and a throwaway state root. No paid API, no real credential, no real message, no real host |

### Overview
The runner already finds the open item a repeated fact matches. This phase makes that check return the item's id and hands it to a new `recordProposalSighting`, which takes the item lock, re-reads the item and raises its count only while it is still an open memory proposal. `bots inbox` prints the count when an item has one. Tests pin the count, the lock, the no-promotion rule and the inbox row.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The build runs in its own numbered worktree off `worktrees/679-bots-claude-code-dark-match`, never in the coordinator's checkout. Evidence: `review/review.md` names it, `740-r024-003`.
- [x] The targeted suites' baseline passed counts are recorded in `goal.md` section 4 before any edit. Evidence: goal log row `Baseline`: 248 passed.

### Definition of Done
- [x] Every row of `acceptance-criteria.md` reads `Met`. Evidence: every row in `acceptance-criteria.md` reads Met.
- [x] `(cd $R && npx vitest run --no-coverage tests/needs-you.vitest.ts tests/runner.vitest.ts tests/cli-run.vitest.ts tests/answer.vitest.ts tests/payload-contract.vitest.ts)` prints 0 failed. Evidence: goal log row `Verification`: 258 passed, 0 failed.
- [x] `npm --prefix $R run typecheck` exits 0. Evidence: goal log row `Verification`: exit 0.
- [x] The full bots suite is left to the coordinator's merge gate. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Locked read-modify-write on one item file.

### Key Components
- **`memoryProposalBlock`** (`runtime/lib/runner.ts:568-598`): already finds the open item. It now returns that item's id with `fact-proposed`.
- **`recordProposalSighting`** (new, `runtime/lib/needs-you.ts`): takes `acquireItemLock` (`:763`), re-reads the item with `readNeedsYouItem` (`:380`), checks it is an open `memory-proposal` of the same bot and fact and does not already name this run, writes `sightings`, `lastSightingRunId` and `lastSightingSource` through `writeNeedsYouItem` (`:344`), and releases the lock with `releaseItemLock` (`:854`). It returns the new count or a skip reason: `item-busy`, `item-closed`, `already-counted` or the write's refusal.
- **The runner's repeat branch** (`runtime/lib/runner.ts:2531-2536`): calls the helper with `runId` and `seed.source` and adds the item id as `detail` with the new count as `count`, or the word that stopped it as `reason`, to the event it already writes. Those three are keys the shared sink already keeps, so the phase changes no file of another skill.
- **`inboxVerb`** (`.skilled/bin/bots.cjs:3748-3810`): adds the three keys to a row whose item has them and prints one count line in text.

### Data Flow
Run reply to `parseRememberMarker` to the secret check to `memoryProposalBlock`, which finds the open item. Then `recordProposalSighting` takes the lock, re-reads, checks state, writes the count and releases. The runner writes the skip event with the item id and count. Later `bots inbox` reads the item file and prints the count. An operator's `bots answer <item> confirm` takes the same lock and writes the fact under the first run's source, as today.

### Design choices
- The count lives on the item, not in a side file, so the one file the operator answers is the one that tells the repeats.
- The keys are absent until the first repeat. An absent count reads as one, so old items stay valid and the frozen inbox payload shape (`runtime/tests/fixtures/payload-shapes.json:81`) does not move.
- The source recorded is `seed.source` (`runtime/lib/runner.ts:1545`), the run's requesting source. The definition's trigger kind would say only what the bot declares, not what started this run.
- The question, the grant and the expiry are never touched, so the classified action and a channel's earlier delivery stay as they were.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase fixes no reported finding. The table lists every surface that reads what it changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `needs-you.ts` item validator and `ITEM_KEYS` | Refuses unknown keys | update | `tests/needs-you.vitest.ts` validation case |
| `runner.ts` `memoryProposalBlock` and repeat branch | Producer of the skip | update | `tests/runner.vitest.ts` repeat case |
| `answer.ts` confirm and its idempotence check | Writes the entry from `item.runId` | unchanged | `tests/answer.vitest.ts` confirm-on-counted case |
| `bots.cjs` `inboxVerb` JSON and text | Prints a fixed key list | update | `tests/cli-run.vitest.ts` inbox case |
| `payload-contract.vitest.ts` frozen inbox shape | Fails on any new always-present key | unchanged | `(cd $R && npx vitest run tests/payload-contract.vitest.ts)` prints 0 failed |
| `bots-tui` `InboxItem` | Reads `inbox --json` | not a consumer of the new keys (unknown keys ignored, `model.rs:237-261`) | No crate file changes. No cargo run by the builder |
| `status-index.ts` item rows | Ids and times only | not a consumer | `rg -n 'sightings' $L/status-index.ts` prints nothing |
| `skill-proposal.ts`, `raiseListenerRejection` | Write other item kinds | unchanged, and the validator refuses the fields on their kinds | validation case |
| `channel-approval.ts`, `delivery.ts` | Deliver an item once | unchanged, and a sighting sends nothing | `git diff --stat` lists neither file |

Required inventories:
- Same-class producers: `rg -n "kind: 'memory-proposal'" $L` lists the runner as the one writer of the kind.
- Consumers of the new fields: `rg -n 'sightings|lastSightingRunId|lastSightingSource' $L ../../../bin/bots.cjs` after the change lists only `needs-you.ts`, `runner.ts` and `bots.cjs`.
- Matrix axes: item state (open, answered, expired) by lock (free, held) by run (new, already counted). Rows: open, free, new counts. Open, held skips `item-busy`. Answered or expired skips `item-closed`. Open, free, already counted skips `already-counted`.
- Algorithm invariant: a count write never happens without the item lock and a fresh read showing `answer === null` and a time before `expiresAt`.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baselines and reads the five seams. Implementation adds the fields and validation, the locked helper, the runner call, the inbox row and the docs. Verification runs the targeted suites, the payload contract, typecheck and the diff checks.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Sibling seams from the completeness check

Every file below is also changed by the 024 siblings named in its row, per each sibling's spec.md Files to Change. Whichever child merges second rebases onto the first and keeps both changes. Doc files take appended rows or sections only.

| File | Also changed by |
|------|-----------------|
| `USER-GUIDE.md` | 024/001, 024/004, 024/006, 024/007, 024/008, 024/009, 024/010, 024/011, 024/012 |
| `answer.vitest.ts` | 024/007 |
| `bots.cjs` | 024/004, 024/007, 024/009, 024/010, 024/012 |
| `cli-run.vitest.ts` | 024/010 |
| `needs-you.ts` | 024/007, 024/012 |
| `needs-you.vitest.ts` | 024/007 |
| `runner.ts` | 024/004, 024/005, 024/006, 024/007, 024/008, 024/010 |
| `runner.vitest.ts` | 024/006, 024/008 |

<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Field validation, the locked helper with a held lock, a closed item and the same run twice | vitest, `tests/needs-you.vitest.ts` |
| Integration | Three stub runs naming one fact, the event fields, no promotion | vitest, `tests/runner.vitest.ts` with the codex stub |
| Integration | Confirm on a counted item writes one entry naming the first run | vitest, `tests/answer.vitest.ts` |
| CLI | `bots inbox --json` and text on a counted item, and no new key on an uncounted one | vitest, `tests/cli-run.vitest.ts` |
| Contract | The frozen inbox shape is unchanged | vitest, `tests/payload-contract.vitest.ts` |

Each new case must fail on the code at the phase's start commit. The builder runs every new case once before the source edit and records the failure in `goal.md` section 4.

### Shared files and in-flight siblings

| File | Siblings that plan edits to it | Seam |
|------|--------------------------------|------|
| `runtime/lib/runner.ts` | 024/006 tool-result scan, 024/008 run end time and output ceiling, 024/010 spend window, 020/011 schedule guards, 020/012 grants (all Draft) | This phase edits only `memoryProposalBlock` and the `fact-proposed` branch inside the post-run remember step. Rebase on whichever lands first. The remember step is far from the dispatch and stream code the others touch |
| `runtime/lib/needs-you.ts` | 024/007 withdrawn state (Draft) | 007 adds a derived state on read. This phase adds stored fields and one new export. Both edit `ITEM_KEYS` or the state code, so the second to merge rebases by hand |
| `.skilled/bin/bots.cjs` | 024/001 pushed status line, 024/007 withdrawn and success line (Draft) | This phase edits `inboxVerb` only. A `withdrawn` state from 007 adds a group to the same function, so merge order matters there |
| `USER-GUIDE.md` | Most siblings | One paragraph beside the memory proposal example in the chat recipe |
| `bots-tui` crate | 020/014 screen grants and runs (Draft) | Not touched here |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The item lock (`acquireItemLock`, `releaseItemLock`) | Internal | Green, merged | None |
| The duplicate check in `memoryProposalBlock` | Internal | Green, merged (020/001 Complete) | None |
| The codex stub executor for runner tests | Internal | Green | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: An answer is lost or overwritten on a memory proposal, a second item appears for a repeated fact, or the payload contract suite fails.
- **Procedure**: Revert the phase's commit with `git revert <sha>`. Items written with the three fields would then fail validation as unknown keys, so the revert also needs a one-line cleanup the runbook names: drop the three keys from open memory proposal items under the state root, or let them expire. The fields are additive, so nothing else reads them.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing, start at once | Implementation |
| Implementation | Setup baselines and the recorded failing cases | Verification |
| Verification | Implementation | The coordinator's merge gate |
<!-- /ANCHOR:phase-deps -->

---

## AI EXECUTION PROTOCOL

### Pre-Task Checklist
1. Confirm the build runs in this phase's own numbered worktree, never in the coordinator's checkout.
2. Read `spec.md`, this plan and `tasks.md`, and find the first open task.
3. Confirm no task needs a real account, credential, message or host. Every run uses the codex stub.

### Execution Rules

| Rule | Description |
|------|-------------|
| TASK-SEQ | Run tasks in the order `tasks.md` lists them |
| TASK-SCOPE | Change only the files in spec.md's Files to Change, and note anything else as a follow-up |
| TASK-VERIFY | Mark a task `[x]` only after its Verify command printed the stated result |
| TASK-NO-PROMOTE | Never add a path that writes a memory entry without an operator's confirm |

### Status Reporting Format
One line per task in `goal.md` section 4: the task id, Done or Blocked, and the verify command's observed output.

### Blocked Task Protocol
A task that cannot pass is marked `[B]` with its failing output, and the phase reports the block instead of working around it.
