---
title: "Acceptance Criteria: Phase 5: remove-tabs-keymap"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "remove tabs keymap acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/005-remove-tabs-keymap"
    last_updated_at: "2026-12-12T18:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-005"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 5: remove-tabs-keymap

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 005-remove-tabs-keymap
**Level:** 3
**Status:** Draft
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the finished tree, When `rg -c 'Tab::' $C/src $C/tests` runs, Then it prints nothing | T012 output | Unmet | - |
| AC-002 | REQ-002 | Given the panel focused, When Tab is pressed, Then the page has focus; When a paste holds a tab, Then it is pasted, not a focus move | `cargo test --locked --lib event -- tab paste_with_tab` | Unmet | - |
| AC-003 | REQ-003 | Given the composer, When Ctrl+P is pressed, Then the palette opens; When Ctrl+K is pressed, Then the line is cut to the end and no palette opens | `cargo test --locked --test render_keys -- ctrl_p ctrl_k` | Unmet | - |
| AC-004 | REQ-004 | Given the palette, When `answered today`, `ask @a @b hi`, `conversations`, `health` or `settings` runs, Then each reaches its home | `cargo test --locked --lib palette` | Unmet | - |
| AC-005 | REQ-005 | Given a card, When a digit is pressed, Then that answer is picked and nothing else switches | `cargo test --locked --test render_keys -- digits` | Unmet | - |
| AC-006 | REQ-006 | Given typing on an armed card with a filter on, When Esc is pressed four times, Then typing, arming, the filter and page focus undo in that order and the screen stays open | `cargo test --locked --lib keys -- esc_ladder` | Unmet | - |
| AC-007 | REQ-007 | Given each zone, When the footer draws, Then it names that zone's keys and each row's Enter | `cargo test --locked --test render_keys -- footer_follows_focus` | Unmet | - |
| AC-008 | REQ-008 | Given the test map, When the phase closes, Then every removed test names its rewrite or its reason | `scratch/test-map.md` reviewed; the summary lists it | Unmet | - |
| AC-009 | REQ-003 | Given the panel or the page focused, When `/` is pressed, Then the palette opens; Given the composer or another text field, When `/` is pressed, Then a slash is typed and no palette opens | `cargo test --locked --test render_keys -- slash` prints 0 failed with one case per zone and one per text field | Unmet | - |
| AC-010 | REQ-008 | Given the docked panel removed, When the 46 answer_flow tests are migrated to the question card, Then all pass and none opens the docked panel (carried from 004's AC-001 by D012) | T014: `cargo test --locked --test answer_flow` prints 0 failed | Unmet | - |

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

Nothing is built yet, so every criterion is unmet until the phase lands and its checks run.
<!-- /ANCHOR:closure -->
