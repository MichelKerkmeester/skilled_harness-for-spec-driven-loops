---
title: "Acceptance Criteria: Phase 2: recovery-decider-and-retry-ladder"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "recovery decider and retry ladder acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/002-recovery-decider-and-retry-ladder"
    last_updated_at: "2026-12-17T07:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-recovery-decider-and-retry-ladder"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: recovery-decider-and-retry-ladder

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/002-recovery-decider-and-retry-ladder
**Level:** 2
**Status:** Complete
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a `rate_limit` failure with no reset and an empty registry, When `decideQuotaAction` runs for attempts one to four in one hour, Then it returns 60000, 300000 and 900000 ms delays and then `fail` | `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-recovery.vitest.ts:19` ladder rows and `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-recovery.vitest.ts:30` cap row | Met | - |
| AC-002 | REQ-002 | Given `reset_at` 2 hours out and 7 hours out, When it runs, Then it returns `wait_until_reset` and `fail` naming the reset time | `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-recovery.vitest.ts:46` and `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-recovery.vitest.ts:53` reset rows | Met | - |
| AC-003 | REQ-003 | Given `exit`, `needs_input`, an unknown class, and `quota` with an empty registry, When it runs, Then each returns `fail` with no retry and the last names `no separate pool` | `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-recovery.vitest.ts:69` and `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-recovery.vitest.ts:77` final-class rows | Met | - |
| AC-004 | REQ-004 | Given a delayed lineage and a fake clock, When the pool dequeues before the delay ends, Then the lineage is not started | `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-pool.vitest.ts:1615` fake-clock case | Met | - |
| AC-005 | REQ-005 | Given a registry with a separate-pool target, When a `quota` failure is decided, Then it returns `reroute` naming that target | `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-recovery.vitest.ts:90` reroute row | Met | - |
| AC-006 | REQ-006 | Given a delayed retry, When the pool emits `retry_scheduled`, Then the event carries `quota_action` and `delay_ms` | `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-pool.vitest.ts:1638` asserts `quota_action` and `delay_ms` on `retry_scheduled` | Met | - |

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

Every criterion is met by the cited tests and command output.
<!-- /ANCHOR:closure -->
