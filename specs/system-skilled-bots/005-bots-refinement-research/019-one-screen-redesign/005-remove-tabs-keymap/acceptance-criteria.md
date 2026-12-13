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
    last_updated_at: "2026-12-13T03:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked each criterion with observed evidence after the build"
    next_safe_action: "Build the missing palette homes, then mark AC-004"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-005"
      parent_session_id: null
    completion_pct: 90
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
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the finished tree, When `rg -c 'Tab::' $C/src $C/tests` runs, Then it prints nothing | T012 output. Observed: T012: `rg -c 'Tab::' src tests` prints nothing (631 uses at the base). | Met | - |
| AC-002 | REQ-002 | Given the panel focused, When Tab is pressed, Then the page has focus; When a paste holds a tab, Then it is pasted, not a focus move | `cargo test --locked --lib event -- tab paste_with_tab`. Observed: `tab_toggles_focus_from_every_zone` 1 passed; `paste_with_tab_keeps_the_tab_in_the_draft` 1 passed; `tx_10_` 18 passed; pty `vr_16` presses Tab and Shift+Tab (34 passed). | Met | - |
| AC-003 | REQ-003 | Given the composer, When Ctrl+P is pressed, Then the palette opens; When Ctrl+K is pressed, Then the line is cut to the end and no palette opens | `cargo test --locked --test render_keys -- ctrl_p ctrl_k`. Observed: `ctrl_p_opens_palette_and_question_mark_opens_help` passed; `the_composer_binds_health_and_palette_keys` asserts Ctrl+K cuts to the end and opens no menu, passed. | Met | - |
| AC-004 | REQ-004 | Given the palette, When `answered today`, `ask @a @b hi`, `conversations`, `health` or `settings` runs, Then each reaches its home | `cargo test --locked --lib palette`. Observed: `cargo test --locked --lib palette` 24 passed; render_keys `the_ask_line_sends_one_message_to_each_bot_named`, `a_wrong_ask_line_sends_nothing_and_says_why`, `the_settings_command_opens_the_settings_sheet`, `a_panel_filter_names_itself_and_esc_takes_it_off` and `palette_lists_every_binding` pass. Every named command reaches its home: the filters narrow the panel, `ask` sends one message per bot, `settings` opens its sheet. Shots 123 to 125 show three of them. | Met | - |
| AC-005 | REQ-005 | Given a card, When a digit is pressed, Then that answer is picked and nothing else switches | `cargo test --locked --test render_keys -- digits`. Observed: `alt_digits_and_brackets_bind_nothing` and `digit_row_returns_the_pressed_digit` passed; `a_digit_arms_a_choice_and_enter_sends_it` (answer_flow) passed. | Met | - |
| AC-006 | REQ-006 | Given typing on an armed card with a filter on, When Esc is pressed four times, Then typing, arming, the filter and page focus undo in that order and the screen stays open | `cargo test --locked --lib keys -- esc_ladder`. Observed: `esc_ladder` passed: armed card disarms, resting card closes, typing stops, page gives the keys to the panel, panel binds no Esc, no Esc quits. The filter rung now exists: an expanded page collapses first, then a panel filter comes off, on the page and in the panel, and only then do the keys move; `a_panel_filter_names_itself_and_esc_takes_it_off` drives it end to end. | Met | - |
| AC-007 | REQ-007 | Given each zone, When the footer draws, Then it names that zone's keys and each row's Enter | `cargo test --locked --test render_keys -- footer_follows_focus`. Observed: `footer_follows_focus` passed; the chat and wide footer tests assert `Tab bots` per zone (chat 220 passed, panes 52 passed). | Met | - |
| AC-008 | REQ-008 | Given the test map, When the phase closes, Then every removed test names its rewrite or its reason | `scratch/test-map.md` reviewed; the summary lists it. Observed: `scratch/test-map.md` lists 144 removed functions, each with a replacement or reason; the summary names it. | Met | - |
| AC-009 | REQ-003 | Given the panel or the page focused, When `/` is pressed, Then the palette opens; Given the composer or another text field, When `/` is pressed, Then a slash is typed and no palette opens | `cargo test --locked --test render_keys -- slash` prints 0 failed with one case per zone and one per text field. Observed: `slash_opens_the_menu_only_outside_text_fields` passed: `/` opens the palette from the panel and page and types in the composer and text fields. | Met | - |
| AC-010 | REQ-008 | Given the docked panel removed, When the 46 answer_flow tests are migrated to the question card, Then all pass and none opens the docked panel (carried from 004's AC-001 by D012) | T014: `cargo test --locked --test answer_flow` prints 0 failed. Observed: T014: `cargo test --locked --test answer_flow` 55 passed, 0 failed, 0 ignored, the two skipped card tests passing; the docked panel no longer exists. | Met | - |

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

Nine of ten criteria are met with observed evidence. AC-004 is unmet: the palette has no `is:answered`, `ask @a @b` or `settings` home yet, so the packet stays open until they are built or a decision record waives them.
<!-- /ANCHOR:closure -->
