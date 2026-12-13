---
title: "Implementation Plan: Phase 10: cross-run-spend-window"
description: "A per-bot rolling spend window over metered run records and the credential gateway's ledger. A post-run check sets the existing paused switch with one inbox notice, and bots resume lifts it with a floor."
trigger_phrases:
  - "cross run spend window plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 10: cross-run-spend-window

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime under `runtime/lib`, the CommonJS CLI at `.skilled/bin/bots.cjs` |
| **Framework** | The runner's post-run seam, the switch files, the needs-you inbox and the status rows |
| **Storage** | One owner-only JSON per bot under a new `spend-windows` identity folder. No dollar figure is stored |
| **Testing** | vitest with fixture run records, a fake gateway ledger and an injected clock |

### Overview
A new module sums a bot's spend inside a rolling window from two sources that already exist: run records whose basis is metered, and the 022/010 gateway ledger once per request. The runner calls it after every run record is written, beside the fatigue check. Over the cap, it writes a notice, a state record and the `paused` switch, in that order. `bots resume` dismisses the notice and sets a floor, and status shows the pause.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] gate-022-010 is verified: `grep -q -F '"item":"merge-010","area":null,"status":"verified"' specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/loop-state.jsonl` exits 0
- [ ] `test -f .skilled/skills/system-skilled-bots/runtime/lib/gateway.ts` exits 0 in the build worktree
- [ ] The baseline vitest count and typecheck exit are in `goal.md` section 4

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` reads `Met`
- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/spend-window.vitest.ts tests/status.vitest.ts tests/cli-run.vitest.ts tests/definition.vitest.ts tests/run-cost.vitest.ts)` prints 0 failed
- [ ] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0
- [ ] `validate.sh --strict` on this folder prints `RESULT: PASSED`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Post-run threshold stop, the same shape as fatigue (`runtime/lib/routine-state.ts:479-549`): read, then notice, then record, then switch, each step safe to repeat.

### Key Components
- **`spend-window.ts`**: `windowSpend` sums the window, `evaluateSpendWindow` pauses, `recordSpendResume` sets the floor. Without it no code adds spend across runs.
- **Basis reader in `run-cost.ts`**: names `metered`, `subscription`, `unknown` or `gateway` from a `costSource`. It sits beside the producer at `:381-400` so a format change meets its reader in one file.
- **`spendWindows` folder in `state-root.ts`**: holds `{ schemaVersion, pausedAt, itemId, floorAt }` per bot. Without it a resume has nowhere to keep its floor, and the next run would pause again at once. It is not kept in the routine state file, because that reader refuses unknown keys (`runtime/lib/routine-state.ts:137-139`) and a rolled-back runtime would read the file as damaged.
- **Runner seam**: one call after `writeTerminal`, outside the `if (counted)` block at `runtime/lib/runner.ts:2734`, because a completed run spends too.
- **`bots resume` step**: before the switch clears at `.skilled/bin/bots.cjs:5004-5006`, dismiss the notice and record the floor, the same order `bots enable` uses for fatigue at `:4973-5002`.
- **Status rows**: `spend-paused` and `paused` join `BOT_ROW_STATES` ahead of `held` (`runtime/lib/status.ts:74-86`), so the open notice does not hide the reason.

### Data Flow
Run record written, then `evaluateSpendWindow` reads the bot's window keys. No keys: return. Else read records and the gateway ledger, sum from `max(now - windowHours, floorAt)`. Under the cap: return. At or over: write the notice, the state record and the switch. Next fire: `readSwitch(... 'paused')` at `runtime/lib/runner.ts:1872` refuses it. `bots resume`: dismiss, floor, clear.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `switches.ts` | Owns the three switch kinds | unchanged: the window sets `paused` through `setSwitch` | `git diff --stat` lists no change to `runtime/lib/switches.ts` |
| `request-drain.ts` | Quarantines a request refused `paused` (`:266-272`) | unchanged | `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/request-queue.vitest.ts)` prints 0 failed |
| `routine-state.ts` | Owns fatigue and `raiseFailureNotice` | unchanged: the window calls `raiseFailureNotice` with its own `noticeId` and `question` (`:561-584`) | `git diff --stat` lists no change to it |
| `gateway.ts` | Owns the per-request spend ledger after 022/010 | read only, or one added read export | The ledger case prints 0 failed, and `git diff` of the file adds no write path |
| `bots-tui` | Reads the row state as a string (`runtime/bots-tui/src/model.rs:665-667`) | unchanged: a new word reads as not calm, so a paused bot shows | `cargo test --locked` in the crate stays the coordinator's merge gate |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baselines, reads the merged 022/010 ledger and pins its read. Implementation adds the parser keys, the basis reader, the folder, the module, the runner call, the resume step, the status states and the guide section. Verification runs the targeted suites, the typecheck, the secret grep and the comment-label grep.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Seams in Shared Files

| File | Seam | Other work on the same file |
|------|------|-----------------------------|
| `runtime/lib/definition.ts` | `Budget` and `parseBudget` | 022/010 adds `maxCostUsd` to the same parser. This phase builds after it merges and follows its number rule |
| `runtime/lib/runner.ts` | After `writeTerminal`, beside `evaluateFatigue` | 024/003 edits `:576-588`, 024/006 edits `:1710-1724`, 024/008 waits for 020/011's runner changes. None touches the post-run block |
| `runtime/lib/status.ts` | `BOT_ROW_STATES` and the flag list | 024/003 adds a proposal sighting read here. Rebase on whichever merges first, and keep both state lists |
| `.skilled/bin/bots.cjs` | The pause and resume branch | Many 021 and 022 children edit other verbs. This phase touches only the `resume` branch |
| `runtime/lib/state-root.ts` | `identityStatePaths` | No other 024 child names it |
| `USER-GUIDE.md` | Section 5.3 and a new subsection | 024/011 adds doc markers across the guide. Edit only the pause section and the new subsection |

### Sibling seams from the completeness check

Every file below is also changed by the 024 siblings named in its row, per each sibling's spec.md Files to Change. Whichever child merges second rebases onto the first and keeps both changes. Doc files take appended rows or sections only.

| File | Also changed by |
|------|-----------------|
| `USER-GUIDE.md` | 024/001, 024/003, 024/004, 024/006, 024/007, 024/008, 024/009, 024/011, 024/012 |
| `bots.cjs` | 024/003, 024/004, 024/007, 024/009, 024/012 |
| `cli-run.vitest.ts` | 024/003 |
| `definition.ts` | 024/008 |
| `definition.vitest.ts` | 024/008 |
| `runner.ts` | 024/003, 024/004, 024/005, 024/006, 024/007, 024/008 |
| `status.ts` | 024/007 |
| `status.vitest.ts` | 024/007 |

<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Parser keys and refusals, the basis reader on every producer form, the window sum with dedupe and floor | vitest |
| Integration | A fixture bot run through the runner seam with a fake ledger reaches `paused`, one notice, and the next run is refused `paused` | vitest with the runner support helpers |
| CLI | `bots resume` on a window-paused bot prints `no longer paused`, dismisses the notice and writes `floorAt` | vitest through `cli-run.vitest.ts` |
| Security | A fake key in the env and the ledger never appears in any file the window wrote | vitest grep case |

Each acceptance row names a case that fails on the code before the change, because the keys, the module, the folder and the row states do not exist at HEAD.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 022/010 credential gateway, amended | Internal | Red: Draft, building now | No gateway ledger to read. The build does not start |
| 022/003 run cost capture | Internal | Green: Complete | None |
| No new package | External | Green | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A bot with no window changes behaviour, or a subscription-billed bot is paused by its window.
- **Procedure**: `git revert <sha>` of the merge. Paused switches the window set stay set and read as an ordinary pause, which `bots resume` clears. The `spend-windows` folder is left unread by the old runtime.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | gate-022-010 verified | Implementation |
| Implementation | The ledger read pinned in Setup | Verification |
| Verification | Implementation | review-010 and merge-010 in the parent loop |
<!-- /ANCHOR:phase-deps -->

---

## AI EXECUTION PROTOCOL

### Pre-Task Checklist
1. Build in this phase's own worktree, `*-r024-010`, never in the coordinator's checkout.
2. Read `spec.md`, this plan and `tasks.md`, and find the first open task.
3. Confirm gate-022-010 is verified before any edit.
4. Use fakes only: fixture records, a fake ledger file and an injected clock. No paid API, real credential, real message or real host.

### Execution Rules

| Rule | Description |
|------|-------------|
| TASK-SEQ | Run tasks in the order `tasks.md` lists them |
| TASK-SCOPE | Change only the files in spec.md's Files to Change. Note anything else as a follow-up |
| TASK-VERIFY | Mark a task `[x]` only after its Verify command printed the stated result |
| TASK-HALT | If the merged ledger lacks a bot id, request id, dollars or a time per entry, stop and write a LOGIC-SYNC line in `goal.md` section 4 |

### Status Reporting Format
One line per task in `goal.md` section 4: the task id, Done or Blocked, and the verify command's observed output.
