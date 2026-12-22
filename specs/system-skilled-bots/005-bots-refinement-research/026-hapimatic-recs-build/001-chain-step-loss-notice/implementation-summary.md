---
title: "Implementation Summary: Phase 1: chain-step-loss-notice"
description: "A ready workflow chain step whose enqueue fails is now reported in one chain step lost notice line after the unchanged ran line, with four new cases, doc updates and verification evidence."
trigger_phrases:
  - "chain step loss notice implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build/001-chain-step-loss-notice"
    last_updated_at: "2026-12-17T23:35:00Z"
    last_updated_by: "build-026-001"
    recent_action: "Built and verified the chain step loss notice; acceptance criteria all met"
    next_safe_action: "Coordinator reviews and merges"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-chain-step-loss-notice"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 001-chain-step-loss-notice |
| **Completed** | 2026-12-17 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A ready workflow chain step whose enqueue is refused no longer vanishes silently. The drain keeps the unchanged `ran` line for the completed step and adds one `chain step lost: <workflowId>/<stepId> (<reason>)` notice line after it, joining several lost ready steps in plan order with `, `. The lost step stays unqueued, its seen marker stays in place, and a second drain does not retry it.

### Phase 1: chain-step-loss-notice

`queueReadySteps` now returns `{ queued, lost }` and records each ready step whose `enqueueRequest` result is not ok as `{ workflowId, stepId, reason }`. `followChain` keeps its `string[]` return of newly queued request ids and takes an optional fourth `lost` collector; losses are forwarded only after the chain lock callback returns, so a thrown fault still returns `[]` quietly. `DrainOutcome` gains `'chain-step-lost'`, `formatDrainLine` renders `chain step lost: <reason>`, and the drain done branch pushes the notice only when losses exist. The user guide, module README row and tests README row describe the notice.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts` | Modified | `ChainStepLoss` type, `'chain-step-lost'` outcome and formatter, `queueReadySteps` lost collection, optional `followChain` collector and done-branch notice line |
| `.skilled/skills/system-skilled-bots/runtime/tests/chain.vitest.ts` | Modified | Four cases: rename failure notice, normal enqueue quiet, real duplicate quiet and several lost steps in one notice line |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | Drain output paragraph and Recipe 7 sentence state the `chain step lost:` notice |
| `.skilled/skills/system-skilled-bots/runtime/lib/README.md` | Modified | `request-drain.ts` row names the lost-step notice line |
| `.skilled/skills/system-skilled-bots/runtime/tests/README.md` | Modified | `chain.vitest.ts` row describes the loss cases |
| `specs/system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build/001-chain-step-loss-notice/tasks.md`, `acceptance-criteria.md`, `implementation-summary.md`, `goal.md` | Modified | Task ticks, acceptance evidence, summary and baseline/failing-first log |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Ran the baseline chain suite before any edit, wrote the four new cases and confirmed the notice cases failed against the unchanged code (and typecheck failed on the missing collector), then implemented the reporting path and doc rows, ran the chain suite and typecheck, and ran four direct-importer single-file suites. The builder did not run the whole bots suite, because the operator restricted the build to single-file runs. The coordinator ran it on the integration branch on 2026-12-18 (`d6bbd981635`): 148 files, 3,521 passed, 1 skipped, 0 failed.

| Command (from `.skilled/skills/system-skilled-bots/runtime`) | Observed result |
|-------|-----------------|
| `npx vitest run --no-coverage tests/chain.vitest.ts` before edits | exit 0: 1 file passed, 26 passed (26), 0 failed |
| `npx vitest run --no-coverage tests/chain.vitest.ts` with new cases, before implementation | exit 1: 1 file failed (1), 2 failed \| 28 passed (30); both notice cases got 1 line instead of 2 |
| `npm run -s typecheck` before implementation | exit 2: `tests/chain.vitest.ts(26,29): error TS2305: Module '"../lib/request-drain.js"' has no exported member 'ChainStepLoss'.` and `tests/chain.vitest.ts(428,53): error TS2554: Expected 3 arguments, but got 4.` |
| `npx vitest run --no-coverage tests/chain.vitest.ts` after implementation | exit 0: 1 file passed (1), 30 passed (30), 0 failed |
| `npx vitest run --no-coverage tests/chain.vitest.ts -t 'keeps a real chain duplicate quiet'` | exit 0: 1 passed, 29 skipped (30) |
| `npx vitest run --no-coverage tests/chain.vitest.ts -t 'chain step lost'` | exit 0: 2 passed, 28 skipped (30) |
| `npm run -s typecheck` after implementation | exit 0, no output |
| `npx vitest run --no-coverage tests/request-queue.vitest.ts` | exit 0: 70 passed (70), 0 failed |
| `npx vitest run --no-coverage tests/race.vitest.ts` | exit 0: 6 passed (6), 0 failed |
| `npx vitest run --no-coverage tests/gateway.vitest.ts` | exit 0: 27 passed (27), 0 failed |
| `npx vitest run --no-coverage tests/host-deploy.vitest.ts` | exit 0: 22 passed (22), 0 failed |
| `rg -c 'chain step lost' .skilled/skills/system-skilled-bots/USER-GUIDE.md` | `2` |
| `rg -n 'nothing for the step it queues' .skilled/skills/system-skilled-bots/USER-GUIDE.md` | no match |
| `rg -c 'chain step lost' .skilled/skills/system-skilled-bots/runtime/lib/README.md` | `1` |
| `rg -c 'chain step lost' .skilled/skills/system-skilled-bots/runtime/tests/README.md` | `1` |
| `git diff --numstat -- .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts` | `38 13` (38 added, 13 removed) |
| `git diff --name-only -- .skilled/skills/system-skilled-bots/runtime/bots-tui` | no output |
| `git diff --name-only -- .skilled/skills/system-skilled-bots/runtime/lib/chain.ts .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts` | no output |

No Rust work was done, so `cargo test` and `cargo clippy` remain parent handoff gates.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Report only: keep the seen marker and never retry the lost step | The queue's marker is the replay defence that keeps a lost step from running twice; recovery belongs to the operator. |
| Optional fourth collector on `followChain` instead of changing its return | Existing three-argument callers and the `string[]` contract stay unchanged; the drain passes a fresh collector. |
| Push the notice after the `ran` line, sharing the request id | `bots drain` prints every line through `formatDrainLine`, while `bots chat` and the terminal channel read the first line for the request id, which stays the unchanged `ran` line. |
| Buffer plain-start losses locally and forward them after the loop | A thrown chain fault then returns `[]` without forwarding partial losses to the collector. |
| Keep the notice reason to workflow id, step id and enqueue refusal reason | Those values already exist in the workflow file and queue result; no prompt, secret, token, path or environment value enters the line. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline `npx vitest run --no-coverage tests/chain.vitest.ts` | PASS: 26 passed, 0 failed |
| Failing-first `npx vitest run --no-coverage tests/chain.vitest.ts` with new cases | FAIL as expected: 2 failed (both notice cases), 28 passed (30); after implementation PASS: 30 passed, 0 failed |
| Failing-first `npm run -s typecheck` | FAIL as expected: exit 2, missing `ChainStepLoss` and four-argument call; after implementation PASS: exit 0, no output |
| Extra direct-importer single-file suites | PASS: request-queue 70, race 6, gateway 27, host-deploy 22, all 0 failed |
| Doc searches | PASS: USER-GUIDE 2 lines, lib/README 1 line, tests/README 1 line, stale phrase 0 matches |
| Diff scope | `request-drain.ts` 38 added / 13 removed; no `bots-tui`, `chain.ts` or `request-queue.ts` changes; no code comment carries a spec path, phase number or task id |
| Whole bots suite `npx vitest run --no-coverage` | PASS on 2026-12-18 on the integration branch, run by the coordinator: 3,521 passed, 1 skipped, 0 failed. Not run by the builder |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The builder did not run the whole bots suite.** The operator restricted this build to `tests/chain.vitest.ts`, typecheck and single test files that import the changed module. The coordinator ran it at integration, see Verification.
2. **The `request-drain.ts` diff removed 13 lines against a plan target of under 10.** The extra removed lines are the updated `reason` doc, `queueReadySteps` return doc and lock-callback lines; added lines are 38, under the 50 target, and behavior outside the loss notice is unchanged.
3. **The CHK-022 grep reports 6 matching lines rather than 4.** The two extra matches are the explicit `chain step lost:` expected strings in the new assertions; the four test names and all edge cases are present and the chain suite passes.
<!-- /ANCHOR:limitations -->

---
