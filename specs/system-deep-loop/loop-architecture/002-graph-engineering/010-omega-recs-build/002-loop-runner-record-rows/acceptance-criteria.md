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
    last_updated_at: "2026-12-14T00:00:00Z"
    last_updated_by: "close-out-worker"
    recent_action: "Marked every criterion Met against the close-out run"
    next_safe_action: "None: the packet is closeable"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "closeout-002-loop-runner-record-rows"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Complete
**Date:** 2026-12-14
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a state log written before this phase with no rollback row, When `status` and `next` run, Then they print the same `stop`, `reason`, `items_done` and `open_items` as before, with empty `stalls`, `in_flight` and `stale`. Given a superseded line, Then that row no longer counts toward `items_done` or `findings`. | `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2879` (`a log without rollback rows keeps its status`) and `:2907` (`a rollback row drops the verified line it supersedes from items_done`) pass in the close-out run, under CHK-020's `ℹ tests 222` and `ℹ fail 0`. | Met | - |
| AC-002 | REQ-002 | Given a unit whose verify fails twice with output that differs only in a number, When `status` runs, Then `stalls` holds one entry naming the unit and its signature and `stop` stays `blocked`. Given two different failures or a failed row with no output tail, Then `stalls` is empty. | `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:3708` (`a failed run row stores its failure signature`), `:3732` (`the same failure twice is a stall and stays blocked`, asserting `stop` is `blocked`), `:3761` (`two different failures give no stall`) and `:3785` (`a failed row recorded without a verify tail gives no stall`) pass, under CHK-021 and CHK-022. | Met | - |
| AC-003 | REQ-003 | Given a ready unit, When `loop.cjs start` runs, Then one `kind: "started"` row is appended, `status.in_flight` lists the unit with owner and start time and `items_done` is unchanged, and after `record --run` the unit leaves `in_flight`. Given a unit that is not ready, Then `start` exits 1 and the state file is unchanged. | `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:3805` (`start appends a started row for a ready unit`), `:3915` (`a started unit is in flight until it is recorded`), `:3885` (`a second start takes over the open started row`) and `:3872` (`start on a unit that is not ready is refused`, state file byte-compared) pass; `.skilled/commands/deep/assets/deep-loop.yaml:20` reads `in_flight` and `:140` calls `loop.cjs start`, under CHK-021 and CHK-041. | Met | - |
| AC-004 | REQ-004 | Given a list loop with a `final verify:` line and every item verified, When `next` runs, Then it appends one `kind: "final"` row and `status` reports `done` when that run passed or `blocked` with `final verify failed` when it failed, and `no_progress` once failed final rows reach the failure cap. Given a loop without the line, Then `done` is reached as before. Given `final verify: true`, Then `check` refuses it. Given a failed final row, When an item is rolled back, Then `status` returns `continue` and `next` offers the item. Given a rotation loop with the line and a clean round, Then `done` waits for a passed final row. | `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:605` (`check accepts a final verify with a pipe and refuses an always-true one`), `:3141` (`a failing final verify blocks and then caps`), `:3358` (`after a failed final, rolling back an item returns continue and next offers the item`), `:3380` (`a loop without a final verify reaches done as before`), `:3396` (`a rotation loop with a final verify reaches done only after it passes`), `:3219` (`next runs the final verify and status reaches done`) and `:3431` (`rolling back a passed final row returns continue and the next next reruns the final verify`) pass, under CHK-021 and CHK-023. | Met | - |
| AC-005 | REQ-005 | Given an item with a `scope:` line, When `record --run` runs, Then the row carries `verify.duration_ms`, `producer`, `verify.source` and `tree`. When a scoped file then changes, Then `status.stale` lists the item, and when only an unrelated file changes, Then `stale` stays empty. Given a scope line for an unknown item, Then `check` refuses it. | `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:3484` (`a run row carries duration, producer and verify source`), `:3619` (`editing a scoped file marks its item stale`), `:3642` (`editing an unrelated file leaves stale empty`), `:3546` (`check rejects a scope line for an unknown item`), `:3560` (`check rejects a repeated scope line for the same item`) and `:3574` (`check rejects an absolute scope path`) pass, under CHK-021 and CHK-032. | Met | - |
| AC-006 | REQ-006 | Given a `done` list loop, When `rollback --line <n> --reason <text>` names its last verified row, Then a `kind: "rollback"` row is appended, `status` returns `continue` and `next` offers the item again. Given an item whose history is failed then verified, When the verified row is rolled back, Then `status` returns `continue` and `next` offers the item. Given a failed, baseline, rebind or already superseded line, Then `rollback` exits 1 and the state file is unchanged. Given a hand-edited superseded line, Then every runner command refuses and names the line. | `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2936` (`rolling back the last verified row reopens a done list loop`), `:2983` (`rolling back a verified row with an earlier failure reopens the item`), `:3014` (`rollback refuses rows it may not supersede`, lines 1 to 8 and 10 refusing into a byte-unchanged state file) and `:3095` (`a hand-edited superseded line is refused`) pass, under CHK-031 and CHK-FIX-004. | Met | - |
| AC-007 | REQ-007 | Given the suite count recorded at T002, When the whole deep-loop node suite runs after the last work package, Then it prints `ℹ fail 0` and a test count above that count, and no existing test was deleted. | `tasks.md:102` records T032's close-out run: `ℹ tests 222`, `ℹ pass 222` and `ℹ fail 0` against the 113 recorded at T002, under CHK-020; `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2879` is one of the tests that run, and the test file grew from 121 declared tests at the phase's base commit to 154 in the feature commit, so no test case was removed. | Met | - |
| AC-008 | REQ-008 | Given the five rules are built, When a reader opens `loop-contract.md`, the mode skill, the mode README, the workflow asset, the presentation asset, the feature catalog or a new playbook scenario, Then each names the row kind, field, line or subcommand it relies on. | `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:233` and `:235` describe the final and rollback rows, and T027's count prints `44`; T028's counts print `3` in both `SKILL.md` and `README.md`; `.skilled/commands/deep/assets/deep-loop.yaml:185` carries the stall rule and `.skilled/commands/deep/assets/deep-loop-presentation.txt:70`, `:90` and `:126` hold the In Flight, stall and Final Verify Failed displays; T030's catalog count prints `2`; T031's playbook validator printed `violations=0`, under CHK-040 and CHK-042. | Met | - |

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

Every criterion is met with observed evidence from the close-out run. The one open checklist item is the P2 commit pin, which cannot be satisfied until the closing commit exists.
<!-- /ANCHOR:closure -->
