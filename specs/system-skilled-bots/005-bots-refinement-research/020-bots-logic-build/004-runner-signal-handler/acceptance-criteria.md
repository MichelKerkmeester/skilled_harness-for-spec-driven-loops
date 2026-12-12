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
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-004"
      parent_session_id: null
    completion_pct: 0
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
**Status:** Draft
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Run each verification from the build worktree root with the variables of `tasks.md` set.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a running runner, When it receives SIGTERM, Then its run record ends with reason runner-killed | `npx vitest run --no-coverage tests/runner-kill.vitest.ts` prints 0 failed, line 89 expecting runner-killed | Unmet | - |
| AC-002 | REQ-001 | Given a running runner, When it receives SIGHUP, Then the same record is written | `npx vitest run --no-coverage tests/runner-kill.vitest.ts -t 'SIGHUP'` prints 0 failed | Unmet | - |
| AC-003 | REQ-002 | Given a child that ignores SIGTERM, When the grace passes, Then no process of its group is alive | `npx vitest run --no-coverage tests/runner-kill.vitest.ts -t 'group'` prints 0 failed | Unmet | - |
| AC-004 | REQ-003 | Given a signalled run, When the next run starts, Then it takes the lease without the stale-lease path | `npx vitest run --no-coverage tests/runner-kill.vitest.ts -t 'lease'` prints 0 failed | Unmet | - |
| AC-005 | REQ-004 | Given a runner-killed outcome, When the drain routes it, Then the route is quarantine | `npx vitest run --no-coverage tests/request-queue.vitest.ts -t 'routeOutcome'` prints 0 failed with a runner-killed row | Unmet | - |
| AC-006 | REQ-005 | Given a finished run inside a long-lived CLI, When the run ends, Then no runner signal handler remains | `npx vitest run --no-coverage tests/runner-kill.vitest.ts -t 'handler removed'` prints 0 failed | Unmet | - |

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

Nothing is built yet, so every criterion is unmet until the phase lands and its checks run.
<!-- /ANCHOR:closure -->
