---
title: "Acceptance Criteria: Phase 2: decide-arm-truth-table"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "decide arm truth table acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/002-decide-arm-truth-table"
    last_updated_at: "2026-12-17T06:16:26Z"
    last_updated_by: "planner"
    recent_action: "Filled the planned acceptance criteria for this packet"
    next_safe_action: "Meet each criterion after implementation"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-002-decide-arm-truth-table"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: decide-arm-truth-table

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 002-decide-arm-truth-table
**Level:** 2
**Status:** Planned
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the four arm-time gate facts, When `decideArm(facts)` is called, Then it returns `armed` or one named refusal reason for runtime conflict, live shell child, running workers or hop cap | Test planned in `.skilled/hooks/session-handover/tests/relaunch-core.test.cjs`; the truth table calls `decideArm` for each refusal reason and the armed outcome | Pending | - |
| AC-002 | REQ-002 | Given a gate that trips, When `prepare` runs, Then it exits with the same code and writes the same stderr reason as before the change | Existing `node --test .skilled/hooks/session-handover/tests/session-handover-cli.test.cjs` runs unchanged, and the truth table records each refusal's exit code and stderr reason | Pending | - |
| AC-003 | REQ-003 | Given the truth-table test runs, When each refusal reason and the armed row are exercised, Then one row per reason passes and the existing session-handover suites pass | `node --test .skilled/hooks/session-handover/tests/` includes the truth table and exits 0 | Pending | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Pending` | Not yet built or not yet verified. Blocks closure. |
| `Unmet` | Checked and not satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met`, `Pending` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

Implementation has not started, so no criterion is satisfied yet.
<!-- /ANCHOR:closure -->

---
