---
title: "Implementation Plan: Phase 1: chain-step-loss-notice"
description: "Report a ready workflow chain step whose enqueue fails in one extra drain notice line beside the unchanged ran line. The change stays in request-drain.ts: queueReadySteps collects failed enqueues, followChain takes an optional diagnostic collector, and the done branch pushes one chain-step-lost line only when losses exist."
trigger_phrases:
  - "chain step loss notice plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: chain-step-loss-notice

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime under `.skilled/skills/system-skilled-bots/runtime` |
| **Framework** | The bots queue drain (`lib/request-drain.ts`) and its declared workflow chain (`lib/chain.ts`) |
| **Storage** | Queue JSON files and chain progress JSON under the state root, unchanged in shape |
| **Testing** | vitest with `botWorld` from `tests/runner-support.ts` and `drain`, `entries`, `queueOf` from `tests/queue-support.ts` |

### Overview
`queueReadySteps` returns the queued ids beside a list of lost ready steps `{ workflowId, stepId, reason }`, collected where `enqueueRequest` returns not ok. `followChain` forwards that list through an optional diagnostic collector while keeping its `string[]` return and three-argument callers. The drain done branch pushes one `chain-step-lost` report line after the unchanged `ran` line only when the collector holds a loss, and `formatDrainLine` renders it as `chain step lost: <workflowId>/<stepId> (<reason>)`.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The builder's worktree is off `worktrees/679-bots-claude-code-dark-match`, and the baseline pass count of `tests/chain.vitest.ts` is written in `goal.md` section 4
- [ ] The new chain loss cases fail against the code before the change, recorded in `goal.md` section 4
- [ ] The scope, success criteria and dependencies in `spec.md` are reviewed

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` is `Met`
- [ ] `(cd $R && npx vitest run --no-coverage)` prints 0 failed for the whole bots suite, and `(cd $R && npx vitest run tests/chain.vitest.ts)` prints 0 failed
- [ ] `npm --prefix $R run typecheck` exits 0
- [ ] No Rust file changes, so `cargo test` and `cargo clippy` are N/A for this child and run at parent handoff
- [ ] `spec.md`, `plan.md` and `tasks.md` name the same five files, and the docs carry the notice
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One diagnostic collector on the existing chain seam. No new module, no new option, no new queue field and no marker change.

### Key Components
- **`queueReadySteps`** (`runtime/lib/request-drain.ts:561-582`): collects each ready step whose `enqueueRequest` result is not ok as `{ workflowId, stepId, reason }` and returns `{ queued, lost }`, while it still writes progress once, counts a duplicate as started and pushes only `enqueued` request ids to `queued`.
- **`followChain`** (`runtime/lib/request-drain.ts:592-619`): keeps returning `string[]` of newly queued request ids, takes an optional fourth `lost?: ChainStepLoss[]` collector, and forwards losses only after the lock callback returns so a thrown fault stays quiet.
- **The drain done branch** (`runtime/lib/request-drain.ts:830-840`): passes a local `lost` array to `followChain`, keeps `finishRequest` and the unchanged `ran` line, then pushes one `chain-step-lost` line when `lost` is non-empty.
- **`DrainOutcome`, `DrainLine` and `formatDrainLine`** (`runtime/lib/request-drain.ts:95`, `:98-109`, `:303-306`): add `'chain-step-lost'` to the outcome union, document the notice reason, and render it as `chain step lost: ${line.reason ?? 'unknown'}` before the existing quarantined and default branches.

### Data Flow
A completed run reaches `case 'done'`. The drain calls `followChain` with a fresh `lost` array. Inside `queueReadySteps`, each ready step calls `enqueueRequest`: an ok result behaves as today, a duplicate counts as started quietly, and a refused result pushes `{ workflowId, stepId, reason }` onto `lost` and does not touch `progress.started` or the kept seen marker. `followChain` returns the queued ids unchanged and fills the collector with any losses. The drain finishes the request, pushes the unchanged `ran` line, then when the collector is non-empty pushes one notice line whose reason joins each `<workflowId>/<stepId> (<reason>)` with `, ` in plan order. `.skilled/bin/bots.cjs:1458` prints every line through `formatDrainLine`, so the notice reaches stdout with no CLI change.

### The exact seam
Line numbers were read on the integration branch at HEAD `87e681cf31f`. They move with merges, so the builder re-reads these five symbols at build start. The edit is five small hunks in `request-drain.ts`:
1. `request-drain.ts:95` and `:98-109`: add a small exported `ChainStepLoss` type `{ workflowId, stepId, reason }` beside `ChainContext`, add `'chain-step-lost'` to `DrainOutcome`, and note in `DrainLine`'s `reason` doc that a `chain-step-lost` line carries the formatted lost-step list. Mention the notice in the module header paragraph on chain following.
2. `request-drain.ts:303-306`: in `formatDrainLine`, return `chain step lost: ${line.reason ?? 'unknown'}` when `line.outcome === 'chain-step-lost'`, before the existing quarantined and default branches.
3. `request-drain.ts:561-582`: `queueReadySteps` returns `{ queued: string[], lost: ChainStepLoss[] }`. At `:575` replace the bare `continue` with pushing `{ workflowId: read.workflow.id, stepId: step.id, reason: sent.reason }` onto `lost` and continuing. The `!built.ok` continue at `:573`, the started push at `:577`, the enqueued push at `:578` and the progress write at `:580` stay as they are.
4. `request-drain.ts:592-619`: `followChain(context, request, runId, lost: ChainStepLoss[] = []): string[]`. In the chain-request branch, the `withChainLock` callback returns `queueReadySteps(...)` with fallback `{ queued: [], lost: [] }`, then after the lock returns, push its losses onto `lost` and return its `queued`. In the plain-run start loop, capture each lock result the same way, push its `queued` ids and its losses only after the lock returns. The trailing `catch` stays, so a thrown fault returns `[]` without forwarding partial losses.
5. `request-drain.ts:830-840`: inside `case 'done'`, declare `const lost: ChainStepLoss[] = []` and pass it to `followChain` at `:835`. Keep `finishRequest` and the `ran` push at `:838`. Immediately after the `ran` push, when `lost.length > 0`, push one line `{ requestId: request.id, outcome: 'chain-step-lost', reason: lost.map((entry) => `${entry.workflowId}/${entry.stepId} (${entry.reason})`).join(', '), runId, run: null, reply: null }`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase fixes no reported finding. The table lists every surface that reads what it changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `queueReadySteps` (`request-drain.ts:561-582`) | Owns the ready-step enqueue loop and the loss point at `:575` | update | The new rename-failure case prints 0 failed |
| `followChain` (`request-drain.ts:592-619`) | Exported chain follow used by the drain, tests and the race driver | update with an additive optional collector, return unchanged | Existing three-argument callers in `tests/chain.vitest.ts` and `tests/fixtures/chain-race-driver.cjs:37` keep passing |
| Drain done branch (`request-drain.ts:830-840`) | Calls `followChain`, finishes the request and prints the `ran` line | update to push one notice line after `ran` only when losses exist | The new case asserts line order and the unchanged `ran` line |
| `DrainOutcome`, `DrainLine`, `formatDrainLine` (`request-drain.ts:95`, `:98-109`, `:303-306`) | Type of report lines and the one formatter | update | The new cases assert the exact `chain step lost:` text for one and several losses |
| `enqueueRequest` (`request-queue.ts:205-236`) | Writes the tmp file, kept seen marker and inbox rename | unchanged, the marker stays on a failed rename and a duplicate still returns ok | `request-queue.vitest.ts` stays green and the new case asserts the marker kept and no retry |
| `planChain` and chain progress (`chain.ts`) | Plans ready steps and stores started and completed ids | unchanged | Existing `WF-10` chain cases stay green |
| `bots drain` (`bots.cjs:1458`) | Prints each report line through `formatDrainLine` | unchanged, already prints the new line | The report line the case asserts is what this loop prints |
| `bots chat` and terminal channel request drains (`bots.cjs:2209`, `:3004`) | Find the first report line for the completed request id and read its reply | unchanged, the `ran` line stays first and the notice is appended after it | The new case asserts line zero is `ran` and line one is the notice |
| `USER-GUIDE.md:750`, `:2724` | Drain output and Recipe 7 sentences | update | `rg -n 'chain step lost' $S/USER-GUIDE.md` prints two lines |
| `runtime/lib/README.md:94` | `request-drain.ts` module row | update | `rg -n 'chain step lost' $L/README.md` prints one line |
| `runtime/tests/README.md:203` | `chain.vitest.ts` row | update | `rg -n 'chain step lost' $T/README.md` prints one line |

Same-class producers: `rg -n 'if \(!sent\.ok\) continue' $L/request-drain.ts` prints only line 575. The other `enqueueRequest` callers (`runner.ts`, `answer.ts`, `event-intake.ts`, `request-queue.ts`) return or log their own refusal and do not queue chain steps.

Consumers of changed symbols: `formatDrainLine` is called only at `.skilled/bin/bots.cjs:1458`. `followChain` is called by `request-drain.ts:835`, `tests/chain.vitest.ts` and `tests/fixtures/chain-race-driver.cjs:37`, all with three arguments. `DrainOutcome` has no other importer in `.skilled`, and `DrainLine` plus `DrainReport` are imported only as types by `tests/race.vitest.ts`, which parses report JSON and is unaffected by an added union member.

Matrix axes: loss count (zero, one, several ready steps), enqueue outcome (enqueued, duplicate, write or seen-marker failure, rename failure), chain entry path (plain first-step start through `workflowsStartedBy`, chain request continuation through `parseChainKey`). Required rows: the four new cases in `chain.vitest.ts` cover zero, one rename loss, several rename losses and duplicate quiet. The existing `queues step two exactly once after step one completes` covers a plain start with an enqueued step, and `waits for every step a step needs` covers chain request continuation. Write and seen-marker failures share the one `!sent.ok` branch and report `sent.reason`.

Algorithm invariant: whenever every enqueue returns ok or duplicate, the drain lines, `followChain` return ids, chain progress bytes and seen markers are identical to before the change. On a failed enqueue, only one reporting line is added and no stored state differs from today.

### Test files that import the changed module
Direct importers of `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts`:
- `tests/chain.vitest.ts` imports `followChain` and the types `ChainContext, DrainInput`
- `tests/gateway.vitest.ts` imports `routeOutcome`
- `tests/host-deploy.vitest.ts` imports `drainQueue`
- `tests/import-closure.vitest.ts` names `request-drain.ts` in its `HEAVY` list and never imports it
- `tests/installer.vitest.ts` imports `drainQueue` and the type `DrainInput` and mocks `../lib/request-drain.js` in one case
- `tests/orphan-live-child.vitest.ts` imports `CHILD_RUNNING_REASON, RECOVERED_CLAIM_REASON`
- `tests/orphan-race.vitest.ts` imports the type `DrainInput`
- `tests/orphan-recovery.vitest.ts` imports `ORPHANED_CLAIM_REASON, RECOVERED_CLAIM_REASON`
- `tests/orphan-triage.vitest.ts` imports `ORPHANED_CLAIM_REASON`
- `tests/race.vitest.ts` imports the types `DrainLine, DrainReport`
- `tests/request-queue.vitest.ts` imports `routeOutcome`
- `tests/runner-hardening.vitest.ts` imports `routeOutcome`

Support and drivers that import `request-drain.ts`:
- `tests/queue-support.ts` imports `drainQueue` and the type `DrainInput`, and these 42 suites import it: `answer.vitest.ts`, `approval.vitest.ts`, `board.vitest.ts`, `bot-identity.vitest.ts`, `busy-wait.vitest.ts`, `chain.vitest.ts`, `channel-approval.vitest.ts`, `channel-transports.vitest.ts`, `cli-chat.vitest.ts`, `cli-golden-output.vitest.ts`, `cli-logic.vitest.ts`, `cli-run.vitest.ts`, `dedupe.vitest.ts`, `delivery.vitest.ts`, `drain-lanes.vitest.ts`, `identity-refusal.vitest.ts`, `injection-scan.vitest.ts`, `installer.vitest.ts`, `orphan-live-child.vitest.ts`, `orphan-race.vitest.ts`, `orphan-recovery.vitest.ts`, `orphan-triage.vitest.ts`, `pid-reuse.vitest.ts`, `postcheck.vitest.ts`, `provider-wait.vitest.ts`, `quarantine.vitest.ts`, `queue-property.vitest.ts`, `queued-run.vitest.ts`, `race.vitest.ts`, `request-queue.vitest.ts`, `resume.vitest.ts`, `retry.vitest.ts`, `run-control.vitest.ts`, `run-logic-review.vitest.ts`, `run-record.vitest.ts`, `runner.vitest.ts`, `secrets.vitest.ts`, `slot-accounting.vitest.ts`, `status.vitest.ts`, `team-roles.vitest.ts`, `timeline.vitest.ts`, `until-continue.vitest.ts`
- `tests/fixtures/chain-race-driver.cjs` imports `request-drain.ts` and calls `followChain` with three arguments
- `tests/fixtures/drain-race-driver.cjs` imports `request-drain.ts`
- `tests/support/pr-signal-driver.cjs` imports `request-drain.ts`
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and writes the new cases first, so they fail against the old code. Implementation changes the outcome and formatter, the ready-step collector and the done branch in `request-drain.ts`, then the three doc lines. Verification runs the changed chain file, the whole bots suite and the typecheck.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Sibling seams from the completeness check

| File | Also changed by |
|------|-----------------|
| `runtime/lib/request-drain.ts` | 002-provider-reset-delay (its dispatch and defer route, a different function) |
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `formatDrainLine` notice rendering for one loss and several losses, and the optional `followChain` collector return shape | vitest |
| Integration | `drainQueue` with `botWorld`, an approved pair or fan workflow, a fake `completed` runner, `chmodSync` on the temp inbox restored in `finally`, then a second drain and a direct `followChain` duplicate call | vitest on a temp state root from `botWorld` and `drain` from `queue-support.ts` |
| Regression | `tests/chain.vitest.ts`, the whole bots suite `npx vitest run --no-coverage`, and the typecheck | vitest and tsc |
| Manual | N/A: the report lines the CLI prints through `formatDrainLine` are what the cases assert, and no interactive surface changes | None |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| None to start | Internal | Green | The phase starts at once |
| Sibling `002-provider-reset-delay` edits `request-drain.ts` in another function | Internal, in flight | Yellow | A text conflict in `request-drain.ts` if it lands first. The small seam keeps the rebase to the chain section, outcome and format lines, and done branch |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Any existing chain case or the whole bots suite fails after the change, or a normal enqueue or real duplicate prints a notice line.
- **Procedure**: Revert the one commit with `git revert <sha>`. No stored entry or progress file changes shape, because the notice is output only, so the old code reads all state unchanged.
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
| Implementation | The failing test cases and the baseline | Verification |
| Verification | Implementation | The parent handoff to 002 and the coordinator's merge |
<!-- /ANCHOR:phase-deps -->

---
