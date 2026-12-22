---
title: "Implementation Plan: Phase 2: retry-after-ceiling"
description: "Add one named ceiling on the provider's asked retry wait to the channel delivery queue's drain. A retryable send that asks for more ends failed as a dead letter. The change sits in one branch of drainQueue, so the in-flight Matrix and email merges stay easy."
trigger_phrases:
  - "retry after ceiling plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: retry-after-ceiling

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime under `.skilled/skills/system-skilled-bots/runtime` |
| **Framework** | The channel delivery queue (`lib/channel-queue.ts`) and its `drainQueue` pass |
| **Storage** | Queue entries as JSON files under the state root, unchanged in shape |
| **Testing** | vitest with `fakeTransport` (`tests/channel-support.ts:192`) and `botWorld` (`tests/runner-support.ts:47`) |

### Overview
The drain reads the provider's asked wait once, before it picks a branch. When the wait is above `RETRY_AFTER_CEILING_MS`, the retry branch is skipped and the existing `failed` branch runs with a ceiling error in place of the provider error. A new test file drives the drain with a fake transport that returns scripted waits and reads the entry back from disk.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The builder's worktree is off this branch, and the baseline pass count of `tests/channel-queue.vitest.ts` is written in `goal.md` section 4. Evidence: goal log rows `Baseline` (84 passed) and `Build`.
- [x] The new test file fails against the code before the change, recorded in `goal.md` section 4. Evidence: goal log row `Failing first`: 8 failed.

### Definition of Done
- [x] Every row of `acceptance-criteria.md` is Met. Evidence: every row in `acceptance-criteria.md` reads Met.
- [x] `(cd $R && npx vitest run tests/channel-queue-retry-ceiling.vitest.ts tests/channel-queue.vitest.ts tests/channel-transports.vitest.ts)` reports 0 failed and `npm --prefix $R run typecheck` exits 0. Evidence: goal log row `Verification`: 215 passed, 0 failed.
- [x] Spec, plan and tasks name the same four files. Evidence: the three docs name the same four files.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One guard on the existing retry branch. No new module, no new option, no new field on the entry.

### Key Components
- **`RETRY_AFTER_CEILING_MS`**: the one ceiling value, exported beside `MAX_ATTEMPTS` (`lib/channel-queue.ts:50`) so a test and the docs read the same number
- **`RETRY_AFTER_TOO_LONG_KIND`**: the error kind, exported beside `ITEM_ANSWERED_KIND` and the reconcile kinds (`lib/channel-queue.ts:1807-1813`)
- **The retry branch of `drainQueue`**: today at `lib/channel-queue.ts:1524-1531`

### Data Flow
Adapter send fails with `retryAfterMs`. The drain parses it as today (finite and not negative, else 0). If the error is retryable and the wait is above the ceiling, the entry goes to the `failed` branch with the ceiling error, `afterFailed` runs and the entry becomes a dead letter. Otherwise the retry branch runs unchanged.

### The exact seam
The edit is three small hunks in `channel-queue.ts`, so it rebases cleanly onto the Matrix and email merges:
1. After `MAX_ATTEMPTS` (line 50): the ceiling constant and its doc comment, which states it is an operator default and why one hour.
2. After `RECONCILE_INCOMPLETE_KIND` (line 1813): the new kind constant.
3. Around the branch chain that starts at `if (error.sentBeforeError)` (lines 1510-1531): lift the two lines that parse the wait (1525-1526) to just before line 1510, compute `tooLong` there as `error.retryable && retryAfterMs > RETRY_AFTER_CEILING_MS`, add `&& !tooLong` to the retry condition at 1524, and at the top of the final `else` (1529) set `entry.error` to the ceiling error when `tooLong` is true. The `failed` advance, the `report.failed` count and the `afterFailed` call stay as they are.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase fixes no reported finding. The table lists every surface that reads what it changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `drainQueue` retry branch (`lib/channel-queue.ts:1524-1531`) | Owns the wait and the `failed` move | update | The new test file prints 0 failed |
| Adapters that set `retryAfterMs` (Telegram, Slack, Discord, WhatsApp, Teams, SMS, ntfy, Web Push) | Produce the asked wait | unchanged | `rg -n 'retryAfterMs' $L` shows no adapter line in the diff |
| `isDeadLetter` and `listDeadLetters` (`lib/channel-queue.ts:1820`, `lib/channel-queue.ts:1856`) | Show failed entries to the operator | unchanged, the new kind is not `item-answered`, so it is listed | The REQ-001 case reads it from `listDeadLetters` |
| `resendDeadLetter` (`lib/channel-queue.ts:1993`) | The operator's resend | unchanged | The REQ-007 case |
| `afterFailed` hook in the approval index | Drops the prompt's index entry | unchanged, now also reached by the ceiling | The REQ-005 case |
| `messaging-channels.md:80` and the troubleshooting table | Promise the ladder as the longest wait | update | `rg -n 'retry-after-too-long' $S/skilled-bot-execution/references/messaging-channels.md` prints two lines |

Same-class producers: `rg -n 'retryAfterMs' .skilled/skills/system-skilled-bots/runtime/lib` lists the adapters above and the one queue reader at `channel-queue.ts:1525`. Consumers of the changed symbols: none outside the queue and the new test, since no other file enumerates error kinds (`rg -n 'RECONCILE_NOT_SENT_KIND'` finds only `channel-queue.ts`).
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and writes the new test file first, so it fails against the old code. Implementation adds the two constants and the guard in `channel-queue.ts`, then the two doc lines and the README row. Verification runs the new file, the existing queue and transport files and the typecheck.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Sibling seams from the completeness check

Every file below is also changed by the 024 siblings named in its row, per each sibling's spec.md Files to Change. Whichever child merges second rebases onto the first and keeps both changes. Doc files take appended rows or sections only.

| File | Also changed by |
|------|-----------------|
| `runtime/tests/README.md` | 024/004, 024/011 |

<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The constant's value, the stored error's five fields and exact message | vitest |
| Integration | `enqueueChannel` then `drainQueue` with a scripted `fakeTransport`: over, at and under the ceiling, two entries in one chat, an item entry with an `afterFailed` spy, then `resendDeadLetter` | vitest on a temp state root from `botWorld` |
| Regression | `tests/channel-queue.vitest.ts` (the ladder and the 9,000 ms case) and `tests/channel-transports.vitest.ts` | vitest |

The full bots suite is the coordinator's merge gate, not the builder's.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| None to start | Internal | Green | The phase starts at once |
| Matrix merge (`worktrees/711-r021-013`, `channel-queue.ts` and `channel-queue.vitest.ts`) | Internal, in flight | Yellow | A text conflict in `channel-queue.ts` if it lands first. The three-hunk seam keeps the rebase small |
| Email merge (`worktrees/720-r021-010`, `messaging-channels.md` and `tests/README.md`) | Internal, in flight | Yellow | A text conflict in the two doc files. Each edit here is one line |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A send that asked for a wait at or below one hour ends `failed`, or `tests/channel-queue.vitest.ts` fails after the change.
- **Procedure**: Revert the one commit with `git revert <sha>`. No stored entry needs migration, because an entry failed by the ceiling is an ordinary `failed` dead letter the old code still reads and resends.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing | Implementation |
| Implementation | The failing test file and the baseline | Verification |
| Verification | Implementation | The coordinator's merge |
<!-- /ANCHOR:phase-deps -->

---
