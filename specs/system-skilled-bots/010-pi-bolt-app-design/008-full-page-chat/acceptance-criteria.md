---
title: "Acceptance Criteria: Phase 8: full-page-chat"
description: "The criteria that decide whether phase 8 may close."
trigger_phrases:
  - "full page chat acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/008-full-page-chat"
    last_updated_at: "2026-12-24T07:03:17Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-008-full-page-chat"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 8: full-page-chat

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 008-full-page-chat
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
| AC-001 | REQ-001 | Given a conversation at 120 by 40 and at 80 by 24, When it is drawn, Then the text area starts at the left edge and no row holds a panel, a tab or a key legend | Approved frames at both sizes | Unmet | - | - |
| AC-002 | REQ-002 | Given the list of views of today, When each key and each slash command is used, Then the view opens | A test with one row per view | Unmet | - | - |
| AC-003 | REQ-003 | Given a half-written draft, When a question of another bot arrives, Then the footer names that bot, and focus and draft are the same | A new test in `tests/chat` | Unmet | - | - |
| AC-004 | REQ-004 | Given a half-written draft, When the list opens by each of the two ways and closes with Esc, Then the draft and the scroll position are the same | A new test in `tests/chat` | Unmet | - | - |
| AC-005 | REQ-005 | Given a waiting question of another bot, When the footer is drawn, Then it holds the Option key and `/bots` | An approved frame at 80 columns | Unmet | - | - |
| AC-006 | REQ-006 | Given a bot with a long status, When the list is drawn at 80 columns, Then the whole status stands there and the footer cue does not | An approved frame | Unmet | - | - |
| AC-007 | REQ-007 | Given the role table, When the design test runs, Then sheet and `DESIGN.md` hold the same values | `tests/design_md.rs` passes | Unmet | - | - |
| AC-008 | REQ-008 | Given the 256 and the 16 colour setting, When a done, a failed and a waiting row are drawn, Then their colours differ | A new test for both settings | Unmet | - | - |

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
