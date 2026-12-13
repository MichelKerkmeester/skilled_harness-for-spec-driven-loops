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
    last_updated_at: "2026-12-13T11:11:11Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase after 007, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-009"
      parent_session_id: null
    completion_pct: 0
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
**Status:** Draft
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given `digest` and `hello` open as tabs with a draft typed on `digest`, When `hello` is opened from the panel and `digest` is opened again, Then no third tab appears, `digest`'s tab is focused and its draft, scroll and composer mode come back | `cargo test --locked --test panes -- tabs_open` prints 0 failed | Unmet | - |
| AC-002 | REQ-002 | Given three open tabs, When the strip draws and a tab and then a close mark are clicked, Then each tab shows only a state glyph, a name and a close mark, the active tab is reverse video, the click activates and the close mark closes | `cargo test --locked --test panes -- click_tab` and `cargo test --locked --lib tab_strip` each print 0 failed | Unmet | - |
| AC-003 | REQ-003 | Given three open tabs, When Ctrl+Right is pressed three times, Ctrl+W is pressed outside text entry and Ctrl+W is pressed while typing, Then the switch wraps, the active tab closes, and the typed word is deleted with every tab kept | `cargo test --locked --test render_keys -- tabs` and `cargo test --locked --test pty_smoke -- tabs` each print 0 failed | Unmet | - |
| AC-004 | REQ-004 | Given an open bot at desktop width, 80x24, 70x16 and 60x14 in every tier, When the frame draws, Then it shows one schedule line and the conversation, and no top-bar count, page status header, composer bot label, separate ask line or Alt+N answer line | `cargo test --locked --test panes -- deduped_chrome` prints 0 failed | Unmet | - |
| AC-005 | REQ-005 | Given `digest` active and `hello` open in the background, When the panel draws and its rows are clicked, Then `digest`'s row is one line, `hello` keeps its subtitle, the headings keep their counts and each click lands on the row drawn there | `cargo test --locked --test panes -- panel_tab` prints 0 failed | Unmet | - |
| AC-006 | REQ-006 | Given a bot with two open questions, When its tab draws and Alt+N is pressed from another tab, Then one numbered card sits at the bottom of the conversation, that item is not drawn again in the timeline, and Alt+N focuses the owning tab on its card | `cargo test --locked --test answer_flow -- card` prints 0 failed | Unmet | - |
| AC-007 | REQ-007 | Given 80x24, 70x16, 60x14, 59x14, 24x8 and 200x60 in dark, 16-colour and mono, When each frame draws, Then 60 columns and up keep the panel beside the page, 59 stacks, nothing panics and no word is clipped without an ellipsis | `cargo test --locked --test panes -- tabs_size_sweep` and `cargo test --locked --test golden` each print 0 failed | Unmet | - |
| AC-008 | REQ-008 | Given `digest`, `hello` and `nightly-report` open at 60 columns with `digest` active, When the strip draws and Ctrl+Right moves on, Then only whole tabs are drawn, the hidden count is marked, the active tab stays visible and every hidden tab is reached | `cargo test --locked --test panes -- tabs_layout` prints 0 failed | Unmet | - |
| AC-009 | REQ-009 | Given an open tab for a bot, When a successful board read omits it, a failed read follows, and the screen restarts, Then the tab closes with its right neighbour focused or else its left, the failed read closes nothing, and the restart opens only the startup bot | `cargo test --locked --test panes -- tabs_removed` prints 0 failed | Unmet | - |
| AC-010 | REQ-010 | Given the removed-line assertion inventory saved before any edit, When the phase closes, Then every name in it is rewritten against its replacement surface or its removal is justified in `implementation-summary.md` | The before list in `goal.md` section 4 compared with `rg -n 'fn ' $C/tests $C/src --glob '*.rs'` after the change | Unmet | - |
| AC-011 | REQ-011 | Given several bots and no startup bot, When the screen opens, Ctrl+P is pressed on an open tab and the footer and help are read, Then the choose-a-bot page shows with no tab, the palette lists that bot's named conversations and no per-bot open entry, and no `b` row is drawn | `cargo test --locked --test panes -- b_key` prints 0 failed | Unmet | - |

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

The phase is planned and not built, so every criterion is `Unmet` until the build marks it with observed evidence.
<!-- /ANCHOR:closure -->
