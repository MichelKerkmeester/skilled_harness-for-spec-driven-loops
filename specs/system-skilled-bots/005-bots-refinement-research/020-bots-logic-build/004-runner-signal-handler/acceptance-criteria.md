---
title: "Acceptance Criteria: Phase 4: runner-signal-handler"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "runner signal handler acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/004-runner-signal-handler"
    last_updated_at: "2026-12-13T02:40:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Re-marked every criterion after the review fixes"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-004"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: runner-signal-handler

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 004-runner-signal-handler
**Level:** 2
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Run each verification from the build worktree root with the variables of `tasks.md` set.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a running runner, When it receives SIGTERM, Then its run record ends with reason runner-killed | `npx vitest run --no-coverage tests/runner-kill.vitest.ts -t 'records SIGTERM'` prints 0 failed, the SIGTERM case expecting runner-killed. The SIGKILL case (line 126, line 89 when the spec was written) keeps `unknown`, since SIGKILL cannot be caught. Observed: 1 passed, 5 skipped, 0 failed, and the whole file 6 passed (6); the case `records SIGTERM as runner-killed, leaves no child group and frees the lease for the next run` reads reason `runner-killed`, class `environment`, detail `SIGTERM`, and the CLI exits by SIGTERM | Met | - |
| AC-002 | REQ-001 | Given a running runner, When it receives SIGHUP, Then the same record is written | `npx vitest run --no-coverage tests/runner-kill.vitest.ts -t 'SIGHUP'` prints 0 failed. Observed: 1 passed, 5 skipped, 0 failed; same record with detail `SIGHUP` | Met | - |
| AC-003 | REQ-002 | Given a child that ignores SIGTERM, When the grace passes, Then no process of its group is alive | `npx vitest run --no-coverage tests/runner-kill.vitest.ts -t 'group'` prints 0 failed. Observed: 3 passed, 3 skipped, 0 failed; the SIGTERM-ignoring stub's group is gone, the process ended no sooner than the 5 s grace, and a second SIGTERM inside the grace changed nothing | Met | - |
| AC-004 | REQ-003 | Given a signalled run, When the next run starts, Then it takes the lease without the stale-lease path | `npx vitest run --no-coverage tests/runner-kill.vitest.ts -t 'lease'` prints 0 failed. Observed: 3 passed, 3 skipped, 0 failed; the lease folder is empty after the signal, and the next run completes while the killed record keeps `runner-killed` | Met | - |
| AC-005 | REQ-004 | Given a runner-killed outcome, When the drain routes it, Then the route is quarantine | `npx vitest run --no-coverage tests/request-queue.vitest.ts -t 'routeOutcome'` prints 0 failed with a runner-killed row. Observed: 35 passed, 20 skipped, 0 failed; the row `runner-killed` routes to quarantine, and every `FAILED_RUN_REASONS` entry has a row | Met | - |
| AC-006 | REQ-005 | Given a finished run inside a long-lived CLI, When the run ends, Then no runner signal handler remains | `npx vitest run --no-coverage tests/runner-kill.vitest.ts -t 'handler removed'` prints 0 failed. Observed: 1 passed, 5 skipped, 0 failed; one handler per signal while the run lives, none after; a process listener of its own keeps SIGTERM and the run completes | Met | - |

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

Every criterion is Met with the output observed in worktree `704-r020-004` on 2026-12-13. AC-001's SIGKILL case (line 89 when the spec was written, now line 126) still expects `unknown`, because that test sends SIGKILL, which cannot be caught. The SIGTERM case in the same file carries the `runner-killed` expectation of the Given/When/Then.
<!-- /ANCHOR:closure -->
