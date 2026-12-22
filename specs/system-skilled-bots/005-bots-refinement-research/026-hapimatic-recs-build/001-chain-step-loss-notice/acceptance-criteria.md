---
title: "Acceptance Criteria: Phase 1: chain-step-loss-notice"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "chain step loss notice acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build/001-chain-step-loss-notice"
    last_updated_at: "2026-12-17T23:35:00Z"
    last_updated_by: "build-026-001"
    recent_action: "Built and verified the phase; every criterion met with observed evidence"
    next_safe_action: "Coordinator reviews and merges"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-026-001"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: chain-step-loss-notice

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 001-chain-step-loss-notice
**Level:** 2
**Status:** Complete
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

`$R` is `.skilled/skills/system-skilled-bots/runtime`, `$L` is `$R/lib`, `$T` is `$R/tests` and `$S` is `.skilled/skills/system-skilled-bots`. The cases named below are the four added to `$T/chain.vitest.ts` by T002 and do not exist yet. Each `Unmet` row turns `Met` only when the build worktree records the command and its observed result.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given an approved `pair` workflow with step one queued, a fake `completed` runner, and the inbox folder mode 0500 only while the drain follows step one, When one `drainQueue` pass runs, Then the report has two lines, line one is the `ran` line for step one and line two has `outcome: 'chain-step-lost'` with reason `pair/two (enqueue-rename-failed)`, and the inbox holds no chain request for step two | `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/chain.vitest.ts)` exited 0: 1 file passed, 30 passed, 0 failed; case `reports one chain step lost notice when step two rename fails` passed. Before the change the same command exited 1: 2 failed, 28 passed (30), with this case failing because the report had 1 line instead of 2. Evidence citation: `.skilled/skills/system-skilled-bots/runtime/tests/chain.vitest.ts:361`. | Met | - |
| AC-002 | REQ-002 | Given the failed-enqueue pass from AC-001, When its lines, chain progress, seen marker and a second drain are inspected, Then line one keeps its fields unchanged, progress `started` gains no `two`, the seen marker for step two still exists, and the second drain returns `lines: []` with no step-two request in the inbox (no retry) | The same passing case asserts line one unchanged, progress `started` equals `['one']`, the step-two seen marker exists, and the second drain returns `lines: []` with no chain request; `npx vitest run --no-coverage tests/chain.vitest.ts` exited 0: 30 passed, 0 failed. Evidence citation: `.skilled/skills/system-skilled-bots/runtime/tests/chain.vitest.ts:361`. | Met | - |
| AC-003 | REQ-003 | Given an approved `pair` workflow with step one queued and normal inbox permissions, When one drain runs, Then the report has one line whose outcome is `ran`, the inbox holds one chain request for step two, progress `started` holds `one` and `two`, and no `chain-step-lost` line appears | Case `keeps a normal chain enqueue quiet` passed in the same `npx vitest run --no-coverage tests/chain.vitest.ts` run: 30 passed, 0 failed (before the change it passed inside the 28 passed, 2 failed run). Evidence citation: `.skilled/skills/system-skilled-bots/runtime/tests/chain.vitest.ts:395`. | Met | - |
| AC-004 | REQ-004 | Given an approved `pair` workflow whose step two request and seen marker already exist, When `followChain` runs with a fresh `lost` collector, Then it returns no queued ids, the collector stays empty, the inbox still holds one step-two request, and no notice line is produced | Case `keeps a real chain duplicate quiet` passed in the 30 passed, 0 failed run; `npx vitest run --no-coverage tests/chain.vitest.ts -t 'keeps a real chain duplicate quiet'` exited 0: 1 passed, 29 skipped (30). Before the change `npm run -s typecheck` exited 2 with `TS2305 ... no exported member 'ChainStepLoss'` and `TS2554: Expected 3 arguments, but got 4`; after the change typecheck exited 0. Evidence citation: `.skilled/skills/system-skilled-bots/runtime/tests/chain.vitest.ts:411`. | Met | - |
| AC-005 | REQ-005 | Given a `chain-step-lost` line with reason `pair/two (enqueue-rename-failed)`, When `formatDrainLine` renders it, Then it prints `chain step lost: pair/two (enqueue-rename-failed)`. Given a small fan workflow with two ready steps failing enqueue in one pass, When one drain runs, Then exactly one notice line is added and `formatDrainLine` prints `chain step lost: ` followed by both `<workflowId>/<stepId> (enqueue-rename-failed)` entries in plan order separated by `, ` | Cases `reports one chain step lost notice when step two rename fails` and `lists every lost step in one chain step lost notice line` passed in the 30 passed, 0 failed run; `-t 'chain step lost'` exited 0: 2 passed, 28 skipped (30). The `formatDrainLine` assertions matched `chain step lost: pair/two (enqueue-rename-failed)` and `chain step lost: split/left (enqueue-rename-failed), split/right (enqueue-rename-failed)`. Evidence citation: `.skilled/skills/system-skilled-bots/runtime/tests/chain.vitest.ts:434`. | Met | - |
| AC-006 | REQ-006 | Given the existing three-argument callers of `followChain`, a fresh collector at a loss, and a thrown chain fault, When the chain file, the race driver and typecheck run, Then `followChain` still returns `string[]`, existing three-argument calls pass, the collector receives `{ workflowId, stepId, reason }` on a loss, and a thrown fault returns `[]` with no notice added to the drain route | `npm run -s typecheck` exited 0 in `.skilled/skills/system-skilled-bots/runtime`; `npx vitest run --no-coverage tests/chain.vitest.ts` exited 0: 30 passed, 0 failed, including the race case through three-argument `chain-race-driver.cjs`. Extra direct-importer single-file suites passed: `tests/request-queue.vitest.ts` 70 passed, `tests/race.vitest.ts` 6 passed, `tests/gateway.vitest.ts` 27 passed, `tests/host-deploy.vitest.ts` 22 passed. Evidence citation: `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:608`. | Met | - |
| AC-007 | REQ-007 | Given the docs after the change, When they are searched, Then `chain step lost` appears on 2 lines of `$S/USER-GUIDE.md`, 1 line of `$L/README.md` and 1 line of `$T/README.md`, and the stale phrase `nothing for the step it queues` appears on no line of `$S/USER-GUIDE.md` | `rg -c 'chain step lost' .skilled/skills/system-skilled-bots/USER-GUIDE.md` printed 2; `rg -c 'chain step lost' .skilled/skills/system-skilled-bots/runtime/lib/README.md` printed 1; `rg -c 'chain step lost' .skilled/skills/system-skilled-bots/runtime/tests/README.md` printed 1; `rg -n 'nothing for the step it queues' .skilled/skills/system-skilled-bots/USER-GUIDE.md` printed no match. Evidence citation: `.skilled/skills/system-skilled-bots/USER-GUIDE.md:754`. | Met | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

Every row is `Met` with observed evidence: chain tests, typecheck, direct-importer single-file suites and the doc searches passed. The builder did not run the whole bots suite. The coordinator ran it on the integration branch on 2026-12-18 (`d6bbd981635`): 148 files, 3,521 passed, 1 skipped, 0 failed.
<!-- /ANCHOR:closure -->
