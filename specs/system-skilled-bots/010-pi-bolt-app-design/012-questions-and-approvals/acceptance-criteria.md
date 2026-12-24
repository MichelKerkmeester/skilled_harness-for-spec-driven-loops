---
title: "Acceptance Criteria: Phase 12: questions-and-approvals"
description: "The criteria that decide whether phase 12 may close."
trigger_phrases:
  - "questions and approvals acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/012-questions-and-approvals"
    last_updated_at: "2026-12-24T07:03:22Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-questions-and-approvals"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 12: questions-and-approvals

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 012-questions-and-approvals
**Level:** 2
**Status:** Draft
**Date:** 2026-12-24
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a question and a permission, When an option is chosen, Then nothing is sent before a second step, and the wait applies | The answer flow tests with both kinds | Unmet | - | - |
| AC-002 | REQ-002 | Given a new permission, When Enter is pressed twice with a second between, Then nothing is allowed | A new test in `card.rs` | Unmet | - | - |
| AC-003 | REQ-003 | Given a command that is cut, masked, expired or changed, When a yes is tried, Then it is refused in all four cases | The card tests of today pass unchanged, with one row per case | Unmet | - | - |
| AC-004 | REQ-004 | Given a permission with and without a standing offer, When it is drawn, Then the offer with its end stands only in the first | Approved frames | Unmet | - | - |
| AC-005 | REQ-005 | Given the deny editor at 80 by 24, When it opens, Then bot, question, command and expiry stand on the screen | An approved frame at 80 by 24 | Unmet | - | - |
| AC-006 | REQ-006 | Given a send line for option 1, When `2` and then a deliberate send, Then option 2 is sent | A new test in `card.rs` | Unmet | - | - |
| AC-007 | REQ-007 | Given a question at both sizes, When it opens, Then it stands where the input was and rows of the conversation stand above it | Approved frames at both sizes | Unmet | - | - |
| AC-008 | REQ-008 | Given one question with a chosen option, When Enter or a click on the send line comes, Then the answer is sent once | A new test in `tests/answer_flow` | Unmet | - | - |
| AC-009 | REQ-009 | Given a folded permission, When it is drawn and Ctrl+] or Ctrl+5 comes, Then the line says that typing does not answer it, and the screen returns | A new test in `tests/answer_flow` | Unmet | - | - |
| AC-010 | REQ-010 | Given the deny row, When it has the focus, Then the hint says that Enter denies and asks for instructions | An approved frame | Unmet | - | - |
| AC-011 | REQ-011 | Given an option of 72 cells at 60 columns, When it is drawn, Then all its words stand there | An approved frame at 60 columns | Unmet | - | - |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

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

The phase is planned and not built, so no criterion has evidence yet.
<!-- /ANCHOR:closure -->
