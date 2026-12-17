---
title: "Feature Specification: Phase 9: bot-tabs"
description: "The one-screen layout still repeats the open bot's name, state, question and counts across the header, panel, page title, ask row and composer. This phase opens bots as per-bot tabs above the page, keeps one bot's conversation and question card in the active tab, and removes the duplicated lines."
trigger_phrases:
  - "bot tabs"
  - "phase 9 bot tabs"
  - "bots per-bot tabs"
  - "bots tab strip"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 9: bot-tabs

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/745-r019-009-bot-tabs` |
| **Parent Spec** | ../spec.md |
| **Phase** | 9 of 9 |
| **Predecessor** | 007-cli-commands |
| **Successor** | 008-docs-and-pictures |
| **Handoff Criteria** | Bot tabs draw and switch at desktop width, 80x24, 70x16 and 60x14, every removed-line test is rewritten, and the crate suite and clippy report 0 failures |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 9** of the one-screen redesign of the bots terminal screen. Its number is its append order. Its execution order is after `007-cli-commands` and before `008-docs-and-pictures`, so the docs and pictures phase retakes the finished layout.

**Scope Boundary**: The bots terminal screen crate and its tests: per-bot tabs, the panel and page deduplication, the key and click maps, and the text frames that pin those surfaces. No CLI, runtime read, payload or command changes.

**Dependencies**:
- 001: `bots list` and `bots show <bot>` reads
- 002: the grouped panel and dark-only sheet
- 003: the bot page timeline
- 004: the inline question card
- 005: the panel, page, composer and card key contexts
- 006: the shared draw and click geometry, whose stacking rule this phase keeps only below 60 columns
- 007: payload contract 2

**Deliverables**:
- A tab strip above the right column, with one tab per open bot and the active tab in reverse video
- Per-tab page state, so switching away and back restores the bot's conversation, draft, scroll and answer state without resetting them
- Ctrl+Left and Ctrl+Right tab switching, Ctrl+W close, and mouse activation and close on tabs
- A deduplicated page: no top-bar counts, no page status header, no separate ask line, no Alt+N answer line and no bot-name label on the composer
- The active bot's panel row without its subtitle, while background rows keep theirs
- The three kept behaviours of the `b`-key removal: a bot's named conversations are reached through the Ctrl+P palette, a first visit with no bot to open asks, and the palette carries no per-bot open entry
- Rewritten tests and re-recorded text frames for the removed lines and the new geometry
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The one-screen layout shows the same facts in several places at once: the group counts are repeated in the top bar, the open bot's name and state are repeated in the panel, page title and composer frame, and its question is repeated in the panel subtitle, the timeline card and the folded ask line. The screen also keeps only one bot's page state, so moving between two bots loses the first bot's draft, scroll and answer context.

### Purpose
A bot selected in the left panel opens as a tab beside any others, and the right column shows only that tab's bot, with each fact drawn once.

### Operator decisions carried verbatim

- Question: "Which layout should the bots terminal screen be built to?"
  Answer: "A) Bot tabs (Recommended)"
- Question: "Drop that subtitle for the open bot only?"
  Answer: "Drop for open bot (Recommended)"
- The operator's own words that started it: "even with single page design i see duplication of info why dont we use tabs so you select bot from left which opens a tab and shows chat in (right column)"
- Asked which behaviours of the `b`-key removal to keep, the operator answered: "Conversations in Ctrl+P, First visit asks, No per-bot menu entry". All three are kept.

The parent `decision-record.md` records these as D013 (bot tabs), D014 (the open bot's subtitle) and D015 (the `b`-key behaviours). D013 supersedes the parts of D001 it changes: the counts line in the header and the stacking of narrow widths from 100 columns down.

The design reference is the pair of mockups in `scratch/mockups/`: `A-bot-tabs-desktop.png` and `A-bot-tabs-80x24.png`. `scratch/mockups/gen.py` is the generator that drew them.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'open_tabs|tab_strip|BotTab|CtrlLeft|CtrlRight' .skilled/skills/system-skilled-bots/runtime/bots-tui/src .skilled/skills/system-skilled-bots/runtime/bots-tui/tests --glob '*.rs' | wc -l
       0
$ rg -n RULED_SIDEBAR_FROM|CHAT_ASK_ROWS .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs
32:pub const RULED_SIDEBAR_FROM: u16 = 100;
41:/// The fewest rows the bots panel keeps above the page under `RULED_SIDEBAR_FROM`, its title row
107:pub const CHAT_ASK_ROWS: usize = 16;
$ rg -n Alt+N|top edge names the bot|page_title_line .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs:579:pub fn page_title_line(state: &State, look: &Look, bot: &str, width: usize) -> Line<'static> {
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs:417:            "the top edge names the bot and counts the rows above"
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs:460:    /// The frame's top edge names the bot alone under the Nerd Font too, so no icon a face draws
$ ls .skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/desktop/*.png | wc -l
     122
$ ls .skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/mobile/*.png | wc -l
      16
$ fd '\.png$' .skilled/skills/system-skilled-bots/assets/screenshots/components | wc -l
      37
```

The probes were run on `76778e179c3` in `worktrees/745-r019-009-bot-tabs`. The zero count is the absent tab implementation. The 100-column breakpoint and the 16-row ask fold are the current geometry this phase changes. The three component hits are the page status header and composer bot label. The PNG counts are the picture inventory sibling 008 retakes after this phase.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add an ordered per-bot tab model: opening a bot appends its tab once, opening it again focuses the existing tab, switching tabs preserves the outgoing page state and restores the incoming one, and closing a tab drops only that tab's state.
- Draw the tab strip above the right column from the same geometry the click map reads. A tab carries only its state glyph, the bot's shown name and a close mark. The active tab is reverse video, inactive tabs are muted, and no tab is clipped without the strip's overflow treatment.
- Keep the left column as the grouped bot list with counts on the group headings. The active bot's row drops its subtitle and takes one line. Background rows keep their subtitles. The panel's separate `Bots N` title goes away because the brand already names the screen.
- Show only the active bot in the right column: the tab strip, one schedule line with its `e edit` and `p pause` keys when they fit, the conversation, the pinned question card and the composer.
- Remove the duplicated lines: the counts in the top bar, the page header's status text and bot name, the separate ask line above the composer, the Alt+N answer line on the card and ask row, and the bot-name label on the composer's top rule.
- Pin the bot's current open question as one card at the bottom of its conversation, with numbered answers. The same item is filtered out of the timeline above it, so it is drawn once. Additional open questions stay in the timeline in order. Alt+N remains a working key and opens or focuses the owning bot's tab on that question, but no line uses Alt+N as drawn decoration.
- Add Ctrl+Left and Ctrl+Right tab switching across the whole tab order, Ctrl+W close, and mouse clicks on visible tabs and close marks. While a composer or another text field is typing, Ctrl+W keeps its existing delete-word editing meaning. Outside text entry it closes the active tab. The footer names each key only where that meaning is the one that runs.
- Keep the redesign rules that still hold: dark only, one highlighted selection in the focused zone, reverse video where the tier cannot paint a band, Esc stepping back one level, footers naming only working keys, no word clipped without an ellipsis at a boundary, the 80x24, 70x16 and 60x14 sizes, 16-colour and mono tiers, and mouse clicks on rows and tabs.
- Draw the grouped panel beside the page from 60 columns up, including 80x24, 70x16 and 60x14. Below 60 columns the stacked arrangement from 006 remains the fallback where it fits, because the mockups do not cover those widths and a right column under 30 cells cannot carry a tab strip and a conversation.
- Keep the three behaviours of the `b`-key removal the operator chose (D015). The `b bot` picker on the page is gone, because the panel and the tabs now open bots. A bot's named conversations are listed and switched through the Ctrl+P palette for the active tab's bot. A first visit asks: when the startup selection names no bot and more than one is installed, the right column shows the choose-a-bot page and opens no tab by itself, as the picker did on a first visit. The palette gets no entry per bot for opening it; bots open from the panel only.
- Rewrite every existing test that asserts a removed line so it asserts the replacement surface. A test may be removed only when the surface it pinned is gone and the removal is named in `implementation-summary.md`; it must not be deleted silently.
- Re-record the crate's text frames after eye review. Sibling 008 retakes the whole PNG picture set after this child lands.

### Out of Scope
- Restoring Activity, Inbox, Routines or Chat as screen tabs. The new tabs are per bot, not another slice of one dataset.
- CLI, runtime, payload-contract or /bots command changes.
- Persisting open tabs across a restart. This phase keeps tabs session-local rather than adding a state file.
- Final PNG documentation and screenshots. Sibling `008-docs-and-pictures` retakes the whole picture set after this child.
- A light theme. Parent decision D009 keeps the screen dark only.
- Multi-bot pages or a split view of two conversations at once.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$C/src/state/mod.rs`, `$C/src/state/chat.rs`, `$C/src/state/timeline.rs`, `$C/src/state/tabs.rs` | Modify, Create | Ordered open tabs, the active tab, per-tab page snapshots and removal reconciliation |
| `$C/src/components/tab_strip.rs` | Create | Tab layout, draw labels, overflow window and close-mark hit boxes |
| `$C/src/screens/mod.rs`, `$C/src/screens/bot_panel.rs`, `$C/src/screens/bot_page.rs` | Modify | Strip above the page, variable-height panel rows, deduplicated page |
| `$C/src/components/header.rs`, `sidebar.rs`, `composer.rs`, `question_card.rs`, `footer_keys.rs` | Modify | Removed counts, page title and bot label, pinned card copy and context-sensitive footer keys |
| `$C/src/layout/frame.rs`, `$C/src/layout/chat.rs`, `$C/src/layout/palette.rs`, `$C/src/style/metrics.rs` | Modify | Right-column strip rows, the 60-column breakpoint, the stacked fallback below it, and the palette's conversation entries in place of the `b` picker |
| `$C/src/event.rs`, `$C/src/keys/mod.rs`, `$C/src/keys/shell.rs`, `$C/src/keys/chat.rs` | Modify | Ctrl+Left, Ctrl+Right and Ctrl+W mappings and their context rows |
| `$C/src/update/mod.rs`, `$C/src/update/lists.rs`, `$C/src/update/chat.rs`, `$C/src/update/reads.rs`, `$C/src/update/tabs.rs` | Modify, Create | Open, focus, switch, close, cache, reconcile and click actions |
| `$C/tests/panes/*.rs`, `$C/tests/render_keys.rs`, `$C/tests/chat.rs`, `$C/tests/answer_flow.rs`, `$C/tests/golden.rs`, `$C/tests/pty_smoke.rs` | Modify, Create | Rewritten geometry, key, card, click, removal, restart and smoke tests |
| `$C/tests/golden/*.txt`, `$C/design/mockups.md`, `$C/design/chat-mockups.md` | Modify | Re-recorded text frames used by the crate's own verification |
<!-- /ANCHOR:scope -->

### Pictures this change obsoletes

Every full-screen PNG is obsolete as a picture of the layout: all 122 files currently under `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/desktop/` and all 16 under `terminal-screen/mobile/`. The directly obsolete component PNGs are `composer.png`, `footer-keys.png`, `header.png`, `help-panel.png`, `palette-panel.png`, `pane-frame.png`, `pane-title.png`, `panel.png`, `question-card.png` and `sidebar.png`. `overlay-panel.png` and `palette-confirm.png` are retaken if their key lists change. The exact current inventory is listed in `plan.md`. Sibling 008 retakes the whole picture set after this child, including shots this phase does not directly affect, so the published set has one coherent layout.

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Selecting a bot opens one tab for it or focuses the tab it already has. Tabs keep open order, never duplicate a bot, and switching away and back restores the bot's conversation, draft, scroll, composer mode and answer state. |
| REQ-002 | The tab strip draws above the right column from the same geometry the click hit-test reads. Each visible tab carries only a state glyph, the shown name and a close mark, the active tab is reverse video, a click on a tab activates it and a click on its close mark closes it. |
| REQ-003 | Ctrl+Left and Ctrl+Right move through the whole tab order and wrap. Outside text entry Ctrl+W closes the active tab. Inside a composer or text field Ctrl+W keeps deleting a word. The footer and help name only the meaning that runs in that context. |
| REQ-004 | The right column shows only the active bot: tab strip, one schedule line with `e edit` and `p pause` when they fit, conversation and composer. The top-bar counts, page status header, composer bot label, separate ask line and Alt+N answer line are absent in every tier. |
| REQ-005 | The active bot's left-panel row drops its subtitle and takes one line. Background bot rows keep their subtitles, group headings keep their counts, and the click map uses the same variable-height rows the draw uses. |
| REQ-006 | The current open question is pinned once as a card at the bottom of the active bot's conversation with numbered answers. That item does not also draw in the timeline or in a separate ask line, and Alt+N opens or focuses the owning bot's tab on its card. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-007 | At 80x24, 70x16 and 60x14 the grouped panel stays beside the page in dark, 16-colour and mono tiers. Below 60 columns the stacked fallback is used where it fits. Every supported size draws without a panic or a word clipped without an ellipsis at a boundary. |
| REQ-008 | There is no fixed open-tab count beyond one tab per installed bot. Overflow is visual only: the strip windows the ordered tabs, keeps the active tab visible, draws only whole tabs that fit, and marks hidden tabs at the ends. Ctrl+Left and Ctrl+Right still reach every hidden tab. |
| REQ-009 | A tab whose bot disappears from a successful board read closes, with the right-neighbour tab taking focus, or the left neighbour when there is none. A failed or stale board read closes nothing. Open tabs do not survive a restart, and a restart opens only the bot chosen by the existing startup selection. |
| REQ-010 | Every test that asserted a removed count, page header, ask line, Alt+N answer line or composer bot label is rewritten against the replacement surface, with the before-and-after inventory recorded in `goal.md`. |
| REQ-011 | The `b` key and its picker are gone from the page and the footer. The Ctrl+P palette lists the active tab's named conversations and switching one keeps the tab. With several bots and no startup bot, a first visit shows the choose-a-bot page with no tab open. The palette offers no per-bot open entry. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `cargo test --locked --test panes -- tabs` prints 0 failed for open, focus, switch, close, click, overflow and removed-bot cases.
- **SC-002**: `cargo test --locked --test render_keys -- tabs` prints 0 failed for Ctrl+Left, Ctrl+Right, Ctrl+W and footer visibility.
- **SC-003**: `cargo test --locked --test golden` prints 0 failed after the text frames are reviewed and re-recorded.
- **SC-004**: `cargo test --locked --no-fail-fast` prints 0 failed, and `cargo clippy --locked --all-targets -- -D warnings` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Bot-scoped `ChatSent`, `FetchConversation` and `FetchShow` messages | A reply for a background tab could update the active page | Route every reply by its bot id and test a send that lands after a switch. |
| Risk | A terminal reports Ctrl+Left or Ctrl+Right as a plain arrow | High | Unit-test the crossterm modifier mapping and pin the fallback: an unmodified arrow keeps its existing caret or scroll meaning. |
| Risk | Per-tab snapshots miss a field such as a draft, search or file list | High | Keep the snapshot type exhaustive and test type, draft, scroll, answer, picker and send-in-flight round trips. |
| Risk | Variable-height panel rows desynchronise draw and click | Med | Keep one shared entry layout function and rewrite the click tests at rows with and without subtitles. |
| Risk | The wide rewrite deletes edge-case tests with the removed lines | High | Record the before inventory in `goal.md` and require each name to be rewritten or its removal justified. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Switching to an already open tab restores its cached frame state without waiting for a read. A refresh may follow in the background, but the first draw is immediate.
- **NFR-P02**: Opening a new tab issues at most the bot's chat and show reads; it does not refetch every open tab.

### Security
- **NFR-S01**: No tab state is written to disk and no credential, channel secret or message text leaves the existing runtime read and write paths.

### Reliability
- **NFR-R01**: Every size from 24x8 to 200x60 draws without a panic, checked by the size sweep.
- **NFR-R02**: A send or read that lands after its tab is backgrounded is stored against that bot, never against the active bot.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no bots installed: the strip is empty, the left panel keeps its empty state, and the right column keeps the first-run or choose-a-bot page.
- One open tab: Ctrl+Left and Ctrl+Right are no-ops. Ctrl+W closes it and leaves the right column in a choose-a-bot state; it does not exit the screen and does not immediately reopen the tab.
- Maximum input: many bots with long names open many tabs. The strip windows whole tabs, marks the hidden count and keeps the active tab visible.
- Failure path: a failed board or show read keeps the last good rows and tabs. A successful board read that omits a bot closes that bot's tab as REQ-009 says.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 13/25 | About 25 source and test files in one Rust crate |
| Risk | 7/25 | Key routing, cached sends and a broad test rewrite |
| Research | 4/20 | Mockups give the layout; terminal modifier support needs pinning |
| **Total** | **24/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
