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
    last_updated_at: "2026-12-13T12:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Closed the UI review findings"
    next_safe_action: "None: every criterion is Met"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-005"
      parent_session_id: null
    completion_pct: 100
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
| AC-003 | REQ-003 | Given the composer, When Ctrl+P is pressed, Then the palette opens; When Ctrl+K is pressed, Then the line is cut to the end and no palette opens | `cargo test --locked --test render_keys -- ctrl_p ctrl_k`. Observed: `ctrl_p_opens_palette_and_question_mark_opens_help` passed; `the_composer_binds_health_and_palette_keys` asserts Ctrl+K cuts to the end and opens no menu, passed. Ctrl+P now binds in the help, health and detail sheets too, so every context opens the menu: `ctrl_p_opens_the_page_menu_from_every_sheet` passed. | Met | - |
| AC-004 | REQ-004 | Given the palette, When `answered today`, `ask @a @b hi`, `conversations`, `health` or `settings` runs, Then each reaches its home | `cargo test --locked --lib palette`. Observed: `cargo test --locked --lib palette` 24 passed; render_keys `the_ask_line_sends_one_message_to_each_bot_named`, `a_wrong_ask_line_sends_nothing_and_says_why`, `the_settings_command_opens_the_settings_sheet`, `a_panel_filter_names_itself_and_esc_takes_it_off` and `palette_lists_every_binding` pass. Every named command reaches its home: the filters narrow the panel, `ask` sends one message per bot, `settings` opens its sheet. Shots 123 to 125 show three of them. | Met | - |
| AC-005 | REQ-005 | Given a card, When a digit is pressed, Then that answer is picked and nothing else switches | `cargo test --locked --test render_keys -- digits`. Observed: `alt_digits_and_brackets_bind_nothing` and `digit_row_returns_the_pressed_digit` passed; `a_digit_arms_a_choice_and_enter_sends_it` (answer_flow) passed. | Met | - |
| AC-006 | REQ-006 | Given an armed typed answer on the card with a panel filter on, When Esc is pressed five times, Then the nearest step undoes first, one per press: the arming, the typing (the words kept), the card, the filter, then the keys move from the page to the panel, and the screen stays open | `cargo test --locked --lib keys -- esc_ladder`. Observed: `esc_ladder` passed: armed card disarms, resting card closes, typing stops, page gives the keys to the panel, panel binds no Esc, no Esc quits. The filter rung now exists: an expanded page collapses first, then a panel filter comes off, on the page and in the panel, and only then do the keys move; `a_panel_filter_names_itself_and_esc_takes_it_off` drives it end to end. The card now has a typing rung: Esc on an unarmed typed answer goes back to the replies and keeps the words. `esc_walks_back_from_an_armed_typed_answer_with_a_filter_on` drives this criterion's own Given and observes five presses: disarm, leave the typing (words kept), close the card, take the filter off, give the panel the keys; no press quits. The arming undoes before the typing because the armed answer is the typed text and the arming is the newest step, and closing the card is a press of its own; the row's wording was amended to this five-press order once the reviewer and the coordinator accepted it. | Met | - |
| AC-007 | REQ-007 | Given each zone, When the footer draws, Then it names that zone's keys and each row's Enter | `cargo test --locked --test render_keys -- footer_follows_focus`. Observed: `footer_follows_focus` passed; the chat and wide footer tests assert `Tab bots` per zone. Under 100 columns the bots panel's footer used to name both `Enter expand` and `Enter open` while only expand ran; the footer now names a key's row only when that row is the one the key resolves to, deduped by key. `the_panel_footer_names_only_the_enter_that_runs` asserts `Enter expand` alone at 80x24 and `Enter open` at 120x40, and presses Enter to confirm each. | Met | - |
| AC-008 | REQ-008 | Given the edge-case tests of removed screens (clip, sanitize, budget, states, size breakpoints), When the phase closes, Then each is rewritten against the panel and page, not deleted, and the test map names the rewrite | `scratch/test-map.md` rows for clip, sanitize and budget name a passing rewrite. Observed: sanitize: `hostile_text_never_reaches_the_frame_raw` draws a question with control characters and a bidi override through the panel line, page title, card, menu and folded ask row at 140x40 and 80x24, and fails when `printable` is dropped from the panel line, the card, the menu or the folded ask row. Budget: `two_thousand_bots_draw_the_panel_under_16ms`. Clip: `a_wide_bot_name_is_cut_on_a_cell_boundary`. States and size breakpoints: `stacked_budget_keeps_eight_panel_rows_and_a_usable_page` and `runs_unavailable_keeps_a_stale_page_and_names_a_first_failure`. The test map lists 144 removed functions, each with a rewrite or a reason. | Met | - |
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

**Closeable:** Yes

All ten criteria are met with observed evidence. The palette homes AC-004 waited on are built, and the UI review's two P1 findings are closed: the narrow panel footer names only the Enter that runs (AC-007), and the sanitize, budget and clip tests are rewritten against the panel and page (AC-008). AC-006 now states the five-press, nearest-step-first order the reviewer and the coordinator accepted.
<!-- /ANCHOR:closure -->
