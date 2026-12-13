---
title: "Acceptance Criteria: Phase 7: stale-limitation-records"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "stale limitation records acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/006-open-gaps-fixes/007-stale-limitation-records"
    last_updated_at: "2026-12-13T14:01:22Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-007-stale-limitation-records"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 7: stale-limitation-records

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 006-open-gaps-fixes/007-stale-limitation-records
**Level:** [2/3/3+]
**Status:** Complete
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the final branch, When both registration tests run, Then they pass and packet 002 limitation 12 names 124 bindings and 10 SessionStart entries | `hook-registration-sync.vitest.ts` 12/12 and `settings-driven-invocation-parity.vitest.ts` 41/41 on 2026-12-13; packet 002 limitation 12 names 124 and 10 | Met | - |
| AC-002 | REQ-002 | Given packet 002 limitations 5, 8 and 13 and packet 004 limitation 1, When a reader opens them, Then each names the resolving child, its commit and what still holds | Packet 002 limitations 5, 8 and 13 and packet 004 limitation 1 each name the child, its commit and what still holds | Met | - |
| AC-003 | REQ-003 | Given the edits, When `validate.sh --strict` runs on packets 002 and 004, Then each prints `RESULT: PASSED` | `validate.sh --strict` prints `RESULT: PASSED` on packet 002 and on packet 004 | Met | - |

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

Every criterion is Met with observed evidence.
<!-- /ANCHOR:closure -->
