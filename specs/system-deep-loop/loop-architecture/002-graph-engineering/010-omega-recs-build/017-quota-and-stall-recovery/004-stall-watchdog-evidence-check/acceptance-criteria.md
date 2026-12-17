---
title: "Acceptance Criteria: Phase 4: stall-watchdog-evidence-check"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "stall watchdog evidence check acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/004-stall-watchdog-evidence-check"
    last_updated_at: "2026-12-17T07:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-stall-watchdog-evidence-check"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: stall-watchdog-evidence-check

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/004-stall-watchdog-evidence-check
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
| AC-001 | REQ-001 | Given the ledgers under `specs/`, When the join runs, Then its warning total equals the T001 `rg` total | `evidence/stall-report.md:22` totals line: `warnings=264`, the T001 total | Met | - |
| AC-002 | REQ-002 | Given every warning, When it is joined, Then it lands in exactly one of completed, failed, stopped or no terminal row, and the buckets sum to the total | `evidence/stall-report.md:33` buckets: 160, 86, 2 and 16 sum to 264 | Met | - |
| AC-003 | REQ-003 | Given the buckets, When the report is written, Then its Decision section states Go or No-go and the counts behind it | `evidence/stall-report.md:58` Decision states No-go with 16 against 160 | Met | - |
| AC-004 | REQ-004 | Given the completed bucket, When timing is computed, Then the report gives the median and 90th-percentile time from warning to terminal row | `evidence/stall-report.md:48` timing: completed median 24.5 min, p90 68.0 min | Met | - |
| AC-005 | REQ-005 | Given the finished phase, When `git status --short` runs, Then every listed path is inside this packet | `tasks.md:56` records `git status --short` listing only this packet besides `.cursor/` and `.dsh/` | Met | - |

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

Every criterion is met by the observed report and command output.
<!-- /ANCHOR:closure -->
