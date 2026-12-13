---
title: "Acceptance Criteria: Phase 2: loop-runner-record-rows"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "loop runner record rows acceptance criteria"
  - "started row final verify acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/002-loop-runner-record-rows"
    last_updated_at: "2026-12-13T07:40:00Z"
    last_updated_by: "spec-writer"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-loop-runner-record-rows"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: loop-runner-record-rows

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/002-loop-runner-record-rows
**Level:** 2
**Status:** Draft
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a state log written before this phase with no rollback row, When `status` and `next` run, Then they print the same `stop`, `reason`, `items_done` and `open_items` as before, with empty `stalls`, `in_flight` and `stale`. Given a superseded line, Then that row no longer counts toward `items_done` or `findings`. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` passes the test from T007, proven under CHK-020. | Unmet | - |
| AC-002 | REQ-002 | Given a unit whose verify fails twice with output that differs only in a number, When `status` runs, Then `stalls` holds one entry naming the unit and its signature and `stop` stays `blocked`. Given two different failures or a failed row with no output tail, Then `stalls` is empty. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` passes the tests from T014 and T015, proven under CHK-021 and CHK-022. | Unmet | - |
| AC-003 | REQ-003 | Given a ready unit, When `loop.cjs start` runs, Then one `kind: "started"` row is appended, `status.in_flight` lists the unit with owner and start time and `items_done` is unchanged, and after `record --run` the unit leaves `in_flight`. Given a unit that is not ready, Then `start` exits 1 and the state file is unchanged. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` passes the tests from T017 and T018, and `rg -n 'loop.cjs start\|in_flight' .skilled/commands/deep/assets/deep-loop.yaml` prints both (T019), proven under CHK-021 and CHK-041. | Unmet | - |
| AC-004 | REQ-004 | Given a list loop with a `final verify:` line and every item verified, When `next` runs, Then it appends one `kind: "final"` row and `status` reports `done` when that run passed or `blocked` with `final verify failed` when it failed, and `no_progress` once failed final rows reach the failure cap. Given a loop without the line, Then `done` is reached as before. Given `final verify: true`, Then `check` refuses it. Given a failed final row, When an item is rolled back, Then `status` returns `continue` and `next` offers the item. Given a rotation loop with the line and a clean round, Then `done` waits for a passed final row. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` passes the tests from T024, T025 and T026, proven under CHK-021 and CHK-023. | Unmet | - |
| AC-005 | REQ-005 | Given an item with a `scope:` line, When `record --run` runs, Then the row carries `verify.duration_ms`, `producer`, `verify.source` and `tree`. When a scoped file then changes, Then `status.stale` lists the item, and when only an unrelated file changes, Then `stale` stays empty. Given a scope line for an unknown item, Then `check` refuses it. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` passes the tests from T009, T010 and T012, proven under CHK-021 and CHK-032. | Unmet | - |
| AC-006 | REQ-006 | Given a `done` list loop, When `rollback --line <n> --reason <text>` names its last verified row, Then a `kind: "rollback"` row is appended, `status` returns `continue` and `next` offers the item again. Given an item whose history is failed then verified, When the verified row is rolled back, Then `status` returns `continue` and `next` offers the item. Given a failed, baseline, rebind or already superseded line, Then `rollback` exits 1 and the state file is unchanged. Given a hand-edited superseded line, Then every runner command refuses and names the line. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` passes the tests from T021, T022 and T023, proven under CHK-031 and CHK-FIX-004. | Unmet | - |
| AC-007 | REQ-007 | Given the suite count recorded at T002, When the whole deep-loop node suite runs after the last work package, Then it prints `ℹ fail 0` and a test count above that count, and no existing test was deleted. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` at T032, proven under CHK-020. | Unmet | - |
| AC-008 | REQ-008 | Given the five rules are built, When a reader opens `loop-contract.md`, the mode skill, the mode README, the workflow asset, the presentation asset, the feature catalog or a new playbook scenario, Then each names the row kind, field, line or subcommand it relies on. | `rg -c 'started\|final verify\|rollback\|scope:\|failure_signature' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` prints 5 or more (T027), `rg -n 'stalls\|Final Verify Failed\|In Flight' .skilled/commands/deep/assets/deep-loop.yaml .skilled/commands/deep/assets/deep-loop-presentation.txt` prints a line in each file (T029) and the playbook validator prints `violations=0` (T031), proven under CHK-040 and CHK-042. | Unmet | - |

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

Nothing is built yet, so every criterion is open and the packet stays in planning.
<!-- /ANCHOR:closure -->
