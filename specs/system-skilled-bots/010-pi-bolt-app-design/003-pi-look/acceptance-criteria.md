---
title: "Acceptance Criteria: Phase 3: pi-look"
description: "The criteria that decide whether phase 3 may close."
trigger_phrases:
  - "pi look acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/003-pi-look"
    last_updated_at: "2026-12-23T11:51:10Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-pi-look"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: pi-look

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-pi-look
**Level:** 2
**Status:** Planned
**Date:** 2026-12-23
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|---|---|---|---|---|---|---|
| AC-001 | REQ-001 | Given a thought of several paragraphs, When the run works, Then every paragraph stands in the chat while the window has room | Test in `tests/chat/timeline.rs` and a picture | Unmet | - | - |
| AC-002 | REQ-002 | Given one step of each state, When they are drawn in colour, Then the three grounds differ and each covers the row to the edge | Test in `src/components/step_row.rs` | Unmet | - | - |
| AC-003 | REQ-003 | Given `--mono --ascii`, When the steps are drawn, Then each state has its own mark | Test in `tests/live.rs` | Unmet | - | - |
| AC-004 | REQ-004 | Given 25 output lines, When the step is folded, Then the last five and `20 earlier lines` stand there and `Took` ends the box | Test in `src/layout/live.rs` | Unmet | - | - |
| AC-005 | REQ-005 | Given hostile output, When it is drawn, Then the hostile text tests of today pass | `cargo test` in `.skilled/skills/system-skilled-bots/runtime/bots-tui`, the tests named `hostile` | Unmet | - | - |
| AC-006 | REQ-006 | Given one line replaced by one line, When the edit is drawn, Then only the changed words are inverted. Above 4,096 letters no word is marked | Test in `src/text/changed_words.rs` | Unmet | - | - |
| AC-007 | REQ-007 | Given 80 by 20, When a run works, Then the rows equal those of today | The frame tests at that size | Unmet | - | - |
| AC-008 | REQ-008 | Given a thought in the chat, When it is clicked, Then one line `Thinking...` stands there and a second click opens it | Test in `tests/chat/flow.rs` | Unmet | - | - |
| AC-009 | REQ-009 | Given the notices file, When its test runs, Then both sections are found | `tests/notices.rs` | Unmet | - | - |
| AC-010 | REQ-010 | Given the pictures of the final code, When the reviewer looks, Then each finding is fixed or answered. At most 3 rounds, and a round whose P1 count does not fall stops with its findings kept | The review file in this phase | Unmet | - | - |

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
