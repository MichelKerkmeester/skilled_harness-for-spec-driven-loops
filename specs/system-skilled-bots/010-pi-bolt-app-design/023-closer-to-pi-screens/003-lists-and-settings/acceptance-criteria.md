---
title: "Acceptance Criteria: Phase 3: lists-and-settings"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "lists and settings acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/003-lists-and-settings"
    last_updated_at: "2026-12-29T23:09:19Z"
    last_updated_by: "spec-author"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-lists-and-settings"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: lists-and-settings

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-lists-and-settings
**Level:** 2
**Status:** Draft
**Date:** 2026-12-29
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the three screens at 120 and 80 columns, When they are drawn, Then each stands in the place of the input between two accent rules with the transcript above and the two footer rows below and no BOTS header or key legend bar | `tests/panes/drawn.rs`, `tests/panes/column.rs` and `tests/golden.rs` frames | Unmet | - | - |
| AC-002 | REQ-002 | Given three bots in three states, When the bots list is drawn, Then the title, the `? 1 needs you` count, the `>` search line and one flat row per bot show the mark, name, whole state words, detail and `2m ago`, `for 41s` or `4m ago` | `tests/panes/column.rs` and `tests/panes/drawn.rs` cases | Unmet | - | - |
| AC-003 | REQ-003 | Given the bots list, When the operator types letters, `/`, `Enter` on no match or `Esc`, Then the rows narrow case aside, `/` opens actions, an empty result shows `Nothing matches <text>.` with no pick and `Esc` clears then closes | `tests/render_keys.rs` cases | Unmet | - | - |
| AC-004 | REQ-004 | Given the bots list, When `a`, `e`, `p`, `r`, `/` or another printable key is pressed, Then it types into search except `/` which opens actions, and the four letter actions stand in `/` as the spec table names | `tests/render_keys.rs` key cases | Unmet | - | - |
| AC-005 | REQ-005 | Given a bot in any state and a mono or ASCII frame, When its row is drawn, Then its mark glyph and whole state words tell the state without colour | `tests/render_keys.rs` and golden mono and ASCII cases | Unmet | - | - |
| AC-006 | REQ-006 | Given the three lists with the mouse on, When a row, a detail row or a blank row is clicked, Then the pick moves to that row's bot or setting, the row's marker matches the proposal the first click opens or changes nothing and a click on the picked row does what `Enter` does | `tests/panes/panel.rs` click pick cases and `tests/render_keys.rs` | Unmet | - | - |
| AC-007 | REQ-007 | Given bots that need a look and one down listener, When health opens, Then it shows `Health`, the problem count, the hint, the bot rows, the repair command under its bot, the listener after a blank row and `Every bot is fine.` when nothing needs a look | `tests/panes/drawn.rs` health frames | Unmet | - | - |
| AC-008 | REQ-008 | Given the health list, When `Enter` is pressed on a bot row, a detail row, a repair row, a listener row or a note row, Then a bot row opens that bot's page and closes health while a listener or note row does nothing, and `i` toggles ids | `tests/render_keys.rs` health open cases | Unmet | - | - |
| AC-009 | REQ-009 | Given the settings list, When it is drawn, Then six rows stand in order with `Theme dark`, `Mouse on`, `Notices`, `Motion`, `Glyphs` and `Editor`, the picked row wears `→`, the explanation stands one blank row under the list, the hint reads `Type to search · Enter/Space to change · Esc to close` and no icons row stands | `tests/panes/drawn.rs` settings frames | Unmet | - | - |
| AC-010 | REQ-010 | Given each setting row, When `Enter` or `Space` cycles it, Then its fixed values rotate and the effect shows before the next key, and `Editor` does nothing on screen | `tests/render_keys.rs` settings cases | Unmet | - | - |
| AC-011 | REQ-011 | Given a settings change with its own temporary config folder, When the change is saved, Then `skilled-bots/ui.json` holds the five display fields only, is mode 600, is written through a temporary file and a rename, and a missing, broken or unwritable file never stops the app while an unwritable write shows one `Could not save settings:` line | `tests/render_keys.rs` settings file cases with `test_dir` | Unmet | - | - |
| AC-012 | REQ-012 | Given a start flag, `NO_COLOR` or `BOTS_NO_MOTION`, When a row with a stored value is drawn, Then the row shows the value in effect and says the source wins this start, and `Enter` or `Space` leaves the file unchanged | `tests/render_keys.rs` override cases | Unmet | - | - |
| AC-013 | REQ-013 | Given an 80 by 24 terminal, When the three screens draw, Then they match the 80 column proposals, the bots hint drops `↑↓ move`, the health list drops the blank row under its hint and long text is cut with the ellipsis at the right edge | `tests/panes/drawn.rs` and `tests/golden.rs` 80 column cases | Unmet | - | - |
| AC-014 | REQ-014 | Given the three screens and a settings change, When a value is shown or stored, Then it comes from the status read or the chosen setting, no command runs, no answer is sent and the file holds display choices only | `tests/render_keys.rs` and `src/state/health.rs` cases | Unmet | - | - |
| AC-015 | REQ-015 | Given mono and ASCII starts at 120 and 80 columns, When the three screens draw, Then every mark, word, pick and time stays readable and the ASCII pass writes no byte at or above 0x80 | `tests/golden.rs` mono and ASCII cases | Unmet | - | - |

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

AC-001 is unmet and blocks closure.
<!-- /ANCHOR:closure -->
