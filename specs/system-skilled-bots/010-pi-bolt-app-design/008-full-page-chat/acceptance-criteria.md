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
    completion_pct: 100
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
**Status:** Complete
**Date:** 2026-12-24
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a conversation at 120 by 40 and at 80 by 24, When it is drawn, Then the text area starts at the left edge and no row holds a panel, a tab or a key legend | The approved frames of `design/mockups.md` and `design/chat-mockups.md` at 120x40 and 80x24 match and hold none of them. The running app shows the same at both sizes | Met | - | 5086dfaf12a |
| AC-002 | REQ-002 | Given the list of views of today, When each key and each slash command is used, Then the view opens | `every_view_opens_by_key_and_by_slash_command` in `tests/full_page.rs` has one row per view and passes | Met | - | 5086dfaf12a |
| AC-003 | REQ-003 | Given a half-written draft, When a question of another bot arrives, Then the footer names that bot, and focus and draft are the same | `another_bots_question_shows_in_the_footer_and_moves_nothing` in `tests/full_page.rs` passes at both sizes. It compares draft, caret, mode, focus and shown bot | Met | - | 5086dfaf12a |
| AC-004 | REQ-004 | Given a half-written draft, When the list opens by each of the two ways and closes with Esc, Then the draft and the scroll position are the same | `the_list_opens_both_ways_over_a_draft_and_gives_it_back` in `tests/full_page.rs` passes at both sizes. In the running app the draft stood there again after Esc | Met | - | 5086dfaf12a |
| AC-005 | REQ-005 | Given a waiting question of another bot, When the footer is drawn, Then it holds the Option key and `/bots` | The approved frame `Page, the first frame` at 80x24 holds `/bots or Option+N`, and the running app shows the same row | Met | - | 5086dfaf12a |
| AC-006 | REQ-006 | Given a bot with a long status, When the list is drawn at 80 columns, Then the whole status stands there and the footer cue does not | `a_long_status_stands_whole_in_the_list` in `tests/full_page.rs` passes at both sizes for a waiting, a finished and a failed bot, and finds no cue | Met | - | 5086dfaf12a |
| AC-007 | REQ-007 | Given the role table, When the design test runs, Then sheet and `DESIGN.md` hold the same values | `tests/design_md.rs` passes | Met | - | 5086dfaf12a |
| AC-008 | REQ-008 | Given the 256 and the 16 colour setting, When a done, a failed and a waiting row are drawn, Then their colours differ | `done_failed_and_waiting_differ_with_256_and_16_colours` in `tests/full_page.rs` passes | Met | - | 5086dfaf12a |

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

**Closeable:** Yes

All eight criteria are met with evidence from commit `5086dfaf12a`. None is waived.
<!-- /ANCHOR:closure -->
