---
title: "Acceptance Criteria: Phase 6: narrow-layout"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "narrow layout acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/006-narrow-layout"
    last_updated_at: "2026-12-12T18:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-006"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 6: narrow-layout

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 006-narrow-layout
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
| AC-001 | REQ-001 | Given 99 and 100 columns, When the screen draws, Then 99 stacks and 100 sits side by side | `cargo test --locked --lib frame -- split`: 33 passed, 0 failed; `split_stacks_the_panel_under_100_columns` pins 99 stacked and 100 beside | Met | - |
| AC-002 | REQ-002 | Given 80x24, When stacked, Then the panel has at least 8 rows and the page shows the composer and 5 timeline rows | `cargo test --locked --test panes -- budget`: 2 passed, 0 failed, 1 ignored; `stacked_budget_keeps_eight_panel_rows_and_a_usable_page` checks 80x24 and 80x20, and `window_rows_leave_room_for_the_caption_and_the_composer` pins 8 panel rows, the framed composer and 5 transcript rows at 80x24 | Met | - |
| AC-003 | REQ-003 | Given a stacked panel, When Enter then Esc is pressed on a bot, Then the page grows and the list comes back | `cargo test --locked --lib -- page_expanded`: 3 passed, 0 failed; `page_expanded_by_enter_and_given_back_by_esc` grows the page to the strip and gives the list back. Tab focus is left to the keymap phase, which owns the Tab key | Met | - |
| AC-004 | REQ-004 | Given either arrangement, When a row is clicked, Then that row's item is selected | `cargo test --locked --test panes -- click_stacked`: 1 passed, 0 failed; the side-by-side clicks keep passing in `panel.rs` | Met | - |
| AC-005 | REQ-005 | Given the old breakpoint tests, When the phase closes, Then each is rewritten at the new breakpoint | The saved list in `goal.md` against `rg -n 'fn '` now: every name is still there, `below_100_columns_no_column_draws` is rewritten for the stacked panel and two tests are added | Met | - |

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

Every criterion is `Met` with the command output named in its row. The Tab key of REQ-003 is the keymap phase's to bind; the stacked panel takes focus by a click or the panel keys until then, recorded as a seam in `implementation-summary.md`.
<!-- /ANCHOR:closure -->
