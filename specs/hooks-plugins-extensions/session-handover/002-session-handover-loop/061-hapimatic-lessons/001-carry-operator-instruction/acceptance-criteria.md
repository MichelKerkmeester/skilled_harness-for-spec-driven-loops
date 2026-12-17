---
title: "Acceptance Criteria: Phase 1: carry-operator-instruction"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "carry operator instruction acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/001-carry-operator-instruction"
    last_updated_at: "2026-12-17T06:16:26Z"
    last_updated_by: "planner"
    recent_action: "Filled the planned acceptance criteria for this packet"
    next_safe_action: "Meet each criterion after implementation"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-001-carry-operator-instruction"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: carry-operator-instruction

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 001-carry-operator-instruction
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
| AC-001 | REQ-001 | Given a session at hop 0 with `SKILLED_LOOP_HOPS=0`, When the first `prepare` runs, Then the operator's hop-0 instruction is stored once in the relaunch record created by `core.preparePending` | Test planned in `.skilled/hooks/session-handover/tests/relaunch-core.test.cjs`; the pending record carries the instruction field | Pending | - |
| AC-002 | REQ-002 | Given a stored hop-0 instruction, When `prepare` runs at a later hop, Then the relaunch record still carries the same instruction unchanged | Test planned in `.skilled/hooks/session-handover/tests/` compares the field at hop 1 and hop 2 | Pending | - |
| AC-003 | REQ-003 | Given a hop-2 claim, When the claim output is printed, Then the hop-0 instruction appears verbatim inside a boundary that differs per render, under a preamble that says it is history from the first session and not a standing instruction | Test planned in `.skilled/hooks/session-handover/tests/session-handover-cli.test.cjs`; two renders show different boundaries and the preamble | Pending | - |
| AC-004 | REQ-004 | Given an instruction longer than the character budget, When it is stored and printed, Then both are bounded to the budget | Test planned in `.skilled/hooks/session-handover/tests/` covers an over-budget prompt | Pending | - |
| AC-005 | REQ-005 | Given a hop-2 claim, When the test runs, Then the hop-0 text is printed exactly, character for character | `node --test .skilled/hooks/session-handover/tests/` includes the hop-2 carry case and exits 0 | Pending | - |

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
