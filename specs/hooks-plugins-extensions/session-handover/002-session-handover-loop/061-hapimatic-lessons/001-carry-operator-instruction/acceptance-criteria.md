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
    last_updated_at: "2026-12-17T11:19:11Z"
    last_updated_by: "implementer"
    recent_action: "Met every criterion and recorded the evidence in its row"
    next_safe_action: "Close the packet, or start the sibling arm-decision phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "implement-001-carry-operator-instruction"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Complete
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a session at hop 0 with `SKILLED_LOOP_HOPS=0`, When the first `prepare` runs, Then the operator's hop-0 instruction is stored once in the relaunch record created by `core.preparePending` | Observed. `session-handover-cli.test.cjs`, "prepare captures the operator turn and a hop-2 claim prints it exactly": a hop-0 `prepare` reads the session's first user turn and the written record's `operatorInstruction` equals that text. `relaunch-core.test.cjs`, "preparePending writes the instruction field only when one was resolved": the field appears with the text and is absent when none was resolved | Met | - |
| AC-002 | REQ-002 | Given a stored hop-0 instruction, When `prepare` runs at a later hop, Then the relaunch record still carries the same instruction unchanged | Observed. The same CLI case claims the hop-0 note as a second session, prepares a new note at `SKILLED_LOOP_HOPS=1` and asserts the new note and the new record both hold the hop-0 text character for character, while that session's own first turn was the claim seed. `relaunch-core.test.cjs`, "a later hop copies the instruction off the note it claimed, never its own log" reads the same result at hop 2 | Met | - |
| AC-003 | REQ-003 | Given a hop-2 claim, When the claim output is printed, Then the hop-0 instruction appears verbatim inside a boundary that differs per render, under a preamble that says it is history from the first session and not a standing instruction | Observed. The hop-2 claim case asserts the text between the fences equals the hop-0 text plus its line break and that exactly one preamble line matching the history wording is printed. "two claim renders fence the same instruction with different tokens" proves the two tokens differ. "an instruction that looks like the fence or the preamble cannot close the block" proves stored fence and preamble wording adds no fence and no preamble of its own | Met | - |
| AC-004 | REQ-004 | Given an instruction longer than the character budget, When it is stored and printed, Then both are bounded to the budget | Observed. `relaunch-core.test.cjs`, "an instruction over the budget is cut before it is stored or read" and `session-handover-cli.test.cjs`, "an instruction over the budget is stored and printed cut to the budget" both compare the stored value and the printed block body with the original cut to `OPERATOR_INSTRUCTION_MAX_CHARS`, the one named constant set to 2000 | Met | - |
| AC-005 | REQ-005 | Given a hop-2 claim, When the test runs, Then the hop-0 text is printed exactly, character for character | Observed. `node --test .skilled/hooks/session-handover/tests/*.test.cjs` reports 1067 cases, 1067 pass, 0 fail, against a baseline of 1054 pass and 0 fail before any edit. The hop-2 carry case is included and passes | Met | - |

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

**Closeable:** Yes

Every criterion is Met with evidence recorded in the row that names it, and the handover suite
reports no new failure against the baseline it was measured from.
<!-- /ANCHOR:closure -->
