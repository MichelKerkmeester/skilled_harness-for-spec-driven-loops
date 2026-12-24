---
title: "Acceptance Criteria: Phase 10: quiet-tools"
description: "The criteria that decide whether phase 10 may close."
trigger_phrases:
  - "quiet tools acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/010-quiet-tools"
    last_updated_at: "2026-12-24T07:03:20Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-010-quiet-tools"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 10: quiet-tools

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 010-quiet-tools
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
| AC-001 | REQ-001 | Given a group of four calls with one failure, When it is drawn folded, Then the dot is red and the sentence holds `1 failed` | A new test in `step_row.rs` | Unmet | - | - |
| AC-002 | REQ-002 | Given an edit of 20 lines at both sizes, When it is drawn, Then its changed lines stand there | Approved frames at both sizes | Unmet | - | - |
| AC-003 | REQ-003 | Given output with an invented secret, When it is folded and opened, Then no row holds the value | A new test in `tests/chat` | Unmet | - | - |
| AC-004 | REQ-004 | Given two reads and one command in a row, When they are drawn, Then one sentence names all three | An approved frame | Unmet | - | - |
| AC-005 | REQ-005 | Given a command that runs and has no output yet, When it is drawn, Then the line holds its clock, and after the end its line count | A new test in `step_row.rs` | Unmet | - | - |
| AC-006 | REQ-006 | Given a finished command, When Ctrl+O and then a click, Then the output opens and folds | A new test in `tests/chat` | Unmet | - | - |
| AC-007 | REQ-007 | Given a page with reads, a command and an edit, When it is drawn, Then only rows of the edit have a ground colour | A test that reads the cell colours | Unmet | - | - |
| AC-008 | REQ-008 | Given a running step under a reply, When both marks are in their bright half, Then their colours differ | A test that reads the cell colours | Unmet | - | - |
| AC-009 | REQ-009 | Given a selection over a tool call and a diff, When it is copied, Then the text holds no mark, branch or border | A new test in `selection.rs` | Unmet | - | - |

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
