---
title: "Acceptance Criteria: Phase 11: schedule-and-queue-guards"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "schedule and queue guards acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/011-schedule-and-queue-guards"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with observed evidence"
    next_safe_action: "Build the phase, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-011"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 11: schedule-and-queue-guards

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 011-schedule-and-queue-guards
**Level:** 1
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Run each verification from the build worktree root with the variables of `tasks.md` set.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given this phase, When its decision record is read, Then ADR-001 to ADR-003 exist | `rg -c '^### ADR-00[123]' $P/decision-record.md` prints 3. Observed: 3 | Met | - |
| AC-002 | REQ-002 | Given catch_up: skip and a fire 8 hours late, When it fires, Then the run is refused as misfire-skipped | `npx vitest run --no-coverage tests/slot-accounting.vitest.ts -t 'catch_up'` prints 0 failed. Observed: 4 passed, 0 failed; the skip case refuses `misfire-skipped` with lateness 28800 s and no child run | Met | - |
| AC-003 | REQ-002 | Given no catch_up setting, When a fire is late, Then it runs as today | The default case in the same test passes. Observed: `catch_up absent runs a fire 8 hours late as it always has` passed, run completed | Met | - |
| AC-004 | REQ-003 | Given a planted dead sidecar and two claimers, When both claim, Then the request runs once | `npx vitest run --no-coverage tests/race.vitest.ts -t 'sidecar'` prints 0 failed. Observed: 2 passed, 0 failed; both failed on the old code | Met | - |
| AC-005 | REQ-004 | Given the judge on and one tool error repeated past the threshold, When the run continues, Then it ends as stuck-repeating-error and is quarantined | `npx vitest run --no-coverage tests/runner-hardening.vitest.ts -t 'stuck'` prints 0 failed. Observed: 10 passed, 0 failed after the re-check fixes; the run ends `stuck-repeating-error`, `routeOutcome` returns quarantine, a vault secret in the error stays out of the record, and an error separated by successes does not trip it | Met | - |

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

Every criterion is Met with the evidence observed on 2026-12-13 in the build worktree.
<!-- /ANCHOR:closure -->
