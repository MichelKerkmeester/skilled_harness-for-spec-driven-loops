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
    last_updated_at: "2026-12-17T08:45:00Z"
    last_updated_by: "planning-author"
    recent_action: "Authored the acceptance criteria from research recommendation R1"
    next_safe_action: "Meet each criterion in the build worktree"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-026-001"
      parent_session_id: null
    completion_pct: 0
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
**Status:** Draft
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

`$R` is `.skilled/skills/system-skilled-bots/runtime`, `$L` is `$R/lib`, `$T` is `$R/tests` and `$S` is `.skilled/skills/system-skilled-bots`. The cases named below are the four added to `$T/chain.vitest.ts` by T002 and do not exist yet. Each `Unmet` row turns `Met` only when the build worktree records the command and its observed result.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given an approved `pair` workflow with step one queued, a fake `completed` runner, and the inbox folder mode 0500 only while the drain follows step one, When one `drainQueue` pass runs, Then the report has two lines, line one is the `ran` line for step one and line two has `outcome: 'chain-step-lost'` with reason `pair/two (enqueue-rename-failed)`, and the inbox holds no chain request for step two | Case `reports one chain step lost notice when step two rename fails` in `$T/chain.vitest.ts`. Before the change the report has only the `ran` line, so the case fails. After T005, `(cd $R && npx vitest run tests/chain.vitest.ts)` prints 0 failed | Unmet | - |
| AC-002 | REQ-002 | Given the failed-enqueue pass from AC-001, When its lines, chain progress, seen marker and a second drain are inspected, Then line one keeps its fields unchanged, progress `started` gains no `two`, the seen marker for step two still exists, and the second drain returns `lines: []` with no step-two request in the inbox (no retry) | Case `reports one chain step lost notice when step two rename fails` asserts these invariants beside the notice, so it fails before the change on the missing notice and passes after T005. `(cd $R && npx vitest run tests/chain.vitest.ts)` prints 0 failed | Unmet | - |
| AC-003 | REQ-003 | Given an approved `pair` workflow with step one queued and normal inbox permissions, When one drain runs, Then the report has one line whose outcome is `ran`, the inbox holds one chain request for step two, progress `started` holds `one` and `two`, and no `chain-step-lost` line appears | Case `keeps a normal chain enqueue quiet` in `$T/chain.vitest.ts` pins quiet behavior that must survive the change. It passes before the change and must still pass after T005 with `(cd $R && npx vitest run tests/chain.vitest.ts)` printing 0 failed | Unmet | - |
| AC-004 | REQ-004 | Given an approved `pair` workflow whose step two request and seen marker already exist, When `followChain` runs with a fresh `lost` collector, Then it returns no queued ids, the collector stays empty, the inbox still holds one step-two request, and no notice line is produced | Case `keeps a real chain duplicate quiet` in `$T/chain.vitest.ts`. Before the change the fourth collector argument fails typecheck, and the case pins the quiet duplicate result after T004. `(cd $R && npx vitest run tests/chain.vitest.ts)` prints 0 failed after T005 | Unmet | - |
| AC-005 | REQ-005 | Given a `chain-step-lost` line with reason `pair/two (enqueue-rename-failed)`, When `formatDrainLine` renders it, Then it prints `chain step lost: pair/two (enqueue-rename-failed)`. Given a small fan workflow with two ready steps failing enqueue in one pass, When one drain runs, Then exactly one notice line is added and `formatDrainLine` prints `chain step lost: ` followed by both `<workflowId>/<stepId> (enqueue-rename-failed)` entries in plan order separated by `, ` | Cases `reports one chain step lost notice when step two rename fails` and `lists every lost step in one chain step lost notice line` in `$T/chain.vitest.ts`. Before the change no notice line exists and `formatDrainLine` has no `chain-step-lost` branch, so both fail. After T005, `(cd $R && npx vitest run tests/chain.vitest.ts)` prints 0 failed | Unmet | - |
| AC-006 | REQ-006 | Given the existing three-argument callers of `followChain`, a fresh collector at a loss, and a thrown chain fault, When the chain file, the race driver and typecheck run, Then `followChain` still returns `string[]`, existing three-argument calls pass, the collector receives `{ workflowId, stepId, reason }` on a loss, and a thrown fault returns `[]` with no notice added to the drain route | `npm --prefix $R run typecheck` exits 0 after T004 and T005, the existing `WF-10` cases in `$T/chain.vitest.ts` and `$T/fixtures/chain-race-driver.cjs` keep their three-argument calls, and `(cd $R && npx vitest run tests/chain.vitest.ts)` prints 0 failed | Unmet | - |
| AC-007 | REQ-007 | Given the docs after the change, When they are searched, Then `chain step lost` appears on 2 lines of `$S/USER-GUIDE.md`, 1 line of `$L/README.md` and 1 line of `$T/README.md`, and the stale phrase `nothing for the step it queues` appears on no line of `$S/USER-GUIDE.md` | `rg -c 'chain step lost' $S/USER-GUIDE.md` prints 2, `rg -c 'chain step lost' $L/README.md` prints 1, `rg -c 'chain step lost' $T/README.md` prints 1 and `rg -n 'nothing for the step it queues' $S/USER-GUIDE.md` prints nothing. All three searches print no match before the change. After T006 to T008 these counts hold | Unmet | - |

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

**Closeable:** No

The packet is planned and not built, so AC-001 is unmet. Each row turns `Met` only when the build worktree records the command and the pass count it observed.
<!-- /ANCHOR:closure -->
