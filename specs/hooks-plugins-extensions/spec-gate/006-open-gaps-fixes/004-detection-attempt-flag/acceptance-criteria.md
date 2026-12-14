---
title: "Acceptance Criteria: Phase 4: detection-attempt-flag"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "detection attempt flag acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/006-open-gaps-fixes/004-detection-attempt-flag"
    last_updated_at: "2026-12-13T15:30:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Authored the acceptance criteria for gap 2"
    next_safe_action: "Dispatch the code change after child 003 commits"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-detection-attempt-flag"
      parent_session_id: null
    completion_pct: 15
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: detection-attempt-flag

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 006-open-gaps-fixes/004-detection-attempt-flag
**Level:** 2
**Status:** Complete
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a linked worktree with one changed packet and a `classify-deferral` marker on an open gate, When the first Write runs, Then it returns `autoBound: true` and binds that packet with source `detected` | `TEST:3700` passes; against the pre-change core it fails with `autoBound` undefined, expected true | Met | - |
| AC-002 | REQ-002 | Given no candidate, When the first Write runs and a packet appears before the second Write, Then the second Write does not bind it | `TEST:3728` passes; the reviewer made detection run on every write and this test then failed | Met | - |
| AC-003 | REQ-003 | Given the deferral marker, When the two Writes run, Then `questionDeliveredCount` is unchanged | `TEST:3728` asserts `questionDeliveredCount` unchanged after both Writes | Met | - |
| AC-004 | REQ-004 | Given the suite baseline, When the whole suite runs, Then no new failure appears | Whole suite: 172 tests, 169 pass, 0 fail, 3 skipped (167 pass, 3 skipped before) | Met | - |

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

Every criterion is Met with observed evidence, and the code review returned APPROVED.
<!-- /ANCHOR:closure -->
