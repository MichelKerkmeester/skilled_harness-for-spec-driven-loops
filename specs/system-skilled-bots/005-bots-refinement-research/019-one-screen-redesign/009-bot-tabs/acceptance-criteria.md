---
title: "Acceptance Criteria: Phase 9: bot-tabs"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "bot tabs acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/009-bot-tabs"
    last_updated_at: "2026-12-16T05:57:59Z"
    last_updated_by: "deepseek-v4.1-flash"
    recent_action: "Marked each criterion with evidence from the built phase"
    next_safe_action: "Merge into the redesign branch; sibling 008 retakes the pictures"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-009"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 9: bot-tabs

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 009-bot-tabs
**Level:** 2
**Status:** Complete
**Date:** 2026-12-16
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given `digest` and `hello` open as tabs with a draft typed on `digest`, When `hello` is opened from the panel and `digest` is opened again, Then no third tab appears, `digest`'s tab is focused and its draft, scroll and composer mode come back | `cargo test --locked --test panes -- tabs_open`: 4 passed, 0 failed, exit 0, including `tabs_open_focuses_the_existing_tab_and_restores_its_page` (left draft, caret, scroll and mode come back, order is `[digest, hello]`); exit code 0 ; source: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/tabs.rs:130 | Met | - |
| AC-002 | REQ-002 | Given three open tabs, When the strip draws and a tab and then a close mark are clicked, Then each tab shows only a state glyph, a name and a close mark, the active tab is reverse video, the click activates and the close mark closes | `cargo test --locked --test panes -- click_tab`: 2 passed, 0 failed, exit 0 (`click_tab_activates_and_closes` checks labels, reverse cells, activation, close and no hit on the rule; `click_tab_on_titled_frame_matches_the_drawn_strip` checks the titled hit strip at 80x24 and 120x32 for a lone overlong name and a full-width two-tab strip); `cargo test --locked --lib tab_strip`: 4 passed, 0 failed, exit 0 ; source: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/tabs.rs:258; .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/tabs.rs:456; .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs:294 | Met | - |
| AC-003 | REQ-003 | Given three open tabs, When Ctrl+Right is pressed three times, Ctrl+W is pressed outside text entry and Ctrl+W is pressed while typing, Then the switch wraps, the active tab closes, and the typed word is deleted with every tab kept | `cargo test --locked --test render_keys -- tabs`: 5 passed, 0 failed, exit 0 (wrap, switch while typing, close outside typing, delete word while typing, footer and help only name keys that run, terminal mapping); `cargo test --locked --test pty_smoke -- tabs`: 1 passed, 0 failed, exit 0 (`tabs_terminal_keys_and_close_click_reach_the_page` drives Ctrl+Left, Ctrl+Right, Ctrl+W outside typing, Ctrl+W while typing and tab close click over a pseudo-terminal) ; source: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/render_keys.rs:4597; .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/render_keys.rs:4641; .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/pty_smoke.rs:1410 | Met | - |
| AC-004 | REQ-004 | Given an open bot at desktop width, 80x24, 70x16 and 60x14 in every tier, When the frame draws, Then it shows one schedule line and the conversation, and no top-bar count, page status header, composer bot label, separate ask line or Alt+N answer line | `cargo test --locked --test panes -- deduped_chrome`: 1 passed, 0 failed, exit 0; `deduped_chrome_at_every_size_and_tier` checks 120x32, 80x24, 70x16 and 60x14 in every `tiers()` tier for no counts, no `asks:`, no `Alt+N`, no page status header, no `Bots 4` title, no composer label and at most one schedule line ; source: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/tabs.rs:403 | Met | - |
| AC-005 | REQ-005 | Given `digest` active and `hello` open in the background, When the panel draws and its rows are clicked, Then `digest`'s row is one line, `hello` keeps its subtitle, the headings keep their counts and each click lands on the row drawn there | `cargo test --locked --test panes -- panel_tab`: 1 passed, 0 failed, exit 0 (`panel_tab_active_row_drops_its_subtitle` checks the one-line active row, the kept subtitle, heading counts and hit-tests the drawn rows) ; source: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/tabs.rs:351 | Met | - |
| AC-006 | REQ-006 | Given a bot with two open questions, When its tab draws and Alt+N is pressed from another tab, Then one numbered card sits at the bottom of the conversation, that item is not drawn again in the timeline, and Alt+N focuses the owning tab on its card | `cargo test --locked --test answer_flow -- card`: 13 passed, 0 failed, exit 0, including `card_pinned_once_at_the_bottom_and_alt_n_focuses_its_tab` ; source: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/answer_flow/card.rs:519 | Met | - |
| AC-007 | REQ-007 | Given 80x24, 70x16, 60x14, 59x14, 24x8 and 200x60 in dark, 16-colour and mono, When each frame draws, Then 60 columns and up keep the panel beside the page, 59 stacks, nothing panics and no word is clipped without an ellipsis | `cargo test --locked --test panes -- tabs_size_sweep`: 1 passed, 0 failed, exit 0 (every drawn tab is whole with its trailing close mark or ellipsis-cut before it, the strip row stays inside the pane text width, and overlong and wide-character names draw at 24x8, 59x14, 60x14, 80x24 and 200x60 in every tier); `cargo test --locked --test golden`: 8 passed, 0 failed, exit 0; `cargo test --locked --lib frame -- split`: 26 passed, 0 failed, exit 0 ; source: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/tabs.rs:641; .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/tabs.rs:98 | Met | - |
| AC-008 | REQ-008 | Given `digest`, `hello` and `nightly-report` open at 60 columns with `digest` active, When the strip draws and Ctrl+Right moves on, Then only whole tabs are drawn, the hidden count is marked, the active tab stays visible and every hidden tab is reached | `cargo test --locked --test panes -- tabs_layout`: 1 passed, 0 failed, exit 0 (`tabs_layout_overflow_at_60_columns` checks the hidden `›` mark, whole-tab names with close marks, and Ctrl+Right reaching each hidden tab) ; source: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/tabs.rs:472 | Met | - |
| AC-009 | REQ-009 | Given an open tab for a bot, When a successful board read omits it, a failed read follows, and the screen restarts, Then the tab closes with its right neighbour focused or else its left, the failed read closes nothing, and the restart opens only the startup bot | `cargo test --locked --test panes -- tabs_removed`: 1 passed, 0 failed, exit 0; `cargo test --locked --lib tabs`: 6 passed, 0 failed, exit 0 (includes `tabs_close_focus_right_then_left` and `tabs_restart_posture`); `--test panes -- click_tab` 1 passed covers close focus ; source: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/tabs.rs:506; .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/tabs.rs:263 | Met | - |
| AC-010 | REQ-010 | Given the removed-line assertion inventory saved before any edit, When the phase closes, Then every name in it is rewritten against its replacement surface or its removal is justified in `implementation-summary.md` | `goal.md` section 4 holds all 109 before hits in 76 file/function groups and their close dispositions: 32 tests rewritten, 21 kept unchanged because the hit is notification or placeholder wording, one removed test (`the_header_line_counts_what_needs_you_and_reads_its_age`) justified with its replacement tests, and removed helpers `header::segments`, `bot_page::chat_ask` and `sidebar::page_title_line`; the after sweep shows 77 remaining hits, all notification/placeholder wording; the same record is in `implementation-summary.md` ; source: goal.md:90; implementation-summary.md | Met | - |
| AC-011 | REQ-011 | Given several bots and no startup bot, When the screen opens, Ctrl+P is pressed on an open tab and the footer and help are read, Then the choose-a-bot page shows with no tab, the palette lists that bot's named conversations and no per-bot open entry, and no `b` row is drawn | `cargo test --locked --test panes -- b_key`: 1 passed, 0 failed, exit 0 (`b_key_removal_keeps_conversations_and_the_first_visit_ask` checks the first-visit choose-a-bot page with no tab, palette conversations keeping the tab, no per-bot open entry and no `b` row in footer or help) ; source: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/tabs.rs:555 | Met | - |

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

Every criterion is `Met` with the observed command evidence named in its row. The removed-line inventory is closed in `goal.md` section 4 and `implementation-summary.md`; the crate's final gates (`cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings`, `cargo test --locked --no-fail-fast`) all exited 0 with 1186 passed and 0 failed.
<!-- /ANCHOR:closure -->
