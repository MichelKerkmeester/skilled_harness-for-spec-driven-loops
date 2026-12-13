---
title: "Implementation Plan: Phase 9: bot-tabs"
description: "Adds ordered per-bot tabs with cached page state, deduplicates the panel and page, wires tab keys and clicks, and rewrites the geometry and removed-line tests."
trigger_phrases:
  - "bot tabs plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 9: bot-tabs

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust 2021 |
| **Framework** | ratatui, crossterm |
| **Storage** | None; tab state is session-local memory |
| **Testing** | cargo test: lib, panes, render_keys, answer_flow, chat, golden, pty_smoke |

### Overview
Add a small tab owner to the reducer: an ordered list of bot ids, the active id and one snapshot per open bot. Selection, Alt+N, palette answers, clicks and keys all funnel through the same open-or-focus action, so the strip, the panel selection and the page cannot disagree. The draw splits the right column into a tab strip, a rule and the existing bot page, while the page drops its repeated header, ask and composer labels.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 007's handoff row is met and the integration head's baseline counts are recorded in `goal.md` section 4
- [ ] The removed-line assertion inventory required by T001 is saved in `goal.md` section 4

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `cargo test --locked --no-fail-fast` reports 0 failed and `cargo clippy --locked --all-targets -- -D warnings` exits 0
- [ ] The before-and-after test inventory shows every removed-line assertion rewritten or its removal justified
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One tab-owning reducer path behind one shared layout.

### Key Components
- **`state/tabs.rs`**: `BotTabs`, the ordered open ids, active id and a `BotPageSnapshot` per bot. The snapshot covers the transcript remote, chat view, receipt, answer draft state and per-bot timeline pointer needed to restore a page.
- **`update/tabs.rs`**: the open-or-focus, switch, close, cache, restore and removed-bot reconciliation actions. Every path that shows a bot calls this module rather than setting `chat_view.bot` directly.
- **`components/tab_strip.rs`**: the ordered tab labels, active style, overflow window and close-mark hit boxes, with no state of its own.
- **`layout/frame.rs` and `style/metrics.rs`**: the right-column strip rows and the 60-column side-by-side breakpoint, with the stacked fallback below it.
- **`event.rs` and the key tables**: Ctrl+Left, Ctrl+Right and context-sensitive Ctrl+W, and the `b bot` row removed.
- **`layout/palette.rs`**: the active tab's named conversations as palette entries, which replace the `b` picker's conversation rows.

### Data Flow
A row click, Enter, Alt+N, palette answer or startup selection calls open-or-focus. The reducer snapshots the outgoing active page, restores or creates the target page, starts only the reads that page lacks or needs refreshed, and marks the target tab active. The draw reads the same ordered ids and active id, lays out the strip, then draws the active page underneath. Successful board reads reconcile open ids against installed bots. Chat sends, conversation reads and show reads already carry their bot id, so a landing reply updates that bot's snapshot whether or not its tab is active.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `tests/golden/*.txt` text frames | Pin the frame at key sizes and tiers | re-record after eye review | `cargo test --locked --test golden` |
| `design/mockups.md`, `design/chat-mockups.md` | Packet-facing copies of the frames | regenerate through the writer after the goldens move | writer exits 0 with `BOTS_FRAMES_ACCEPT=1` only after review |
| PNG screenshots under `assets/screenshots/` | Public pictures of the old layout | obsolete now, retaken by sibling 008 after this child | 008's acceptance rows |
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline, the removed-line assertion inventory and the failing tab tests. Implementation adds the tab state and reducer path, the strip and geometry, the key and click maps, the deduplicated panel and page, and the pinned question card. Verification rewrites the inventoried tests, re-records frames after review, sweeps the required sizes and tiers, and runs the crate gates.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | tab order, unique open, snapshot round trip, close focus, removed-bot reconciliation, overflow window, Ctrl modifier mapping | `cargo test --locked --lib` |
| Integration | strip drawing, clicks, keys, panel variable heights, pinned card, palette interactions, restart posture | `tests/panes`, `tests/render_keys`, `tests/chat`, `tests/answer_flow`, `tests/pty_smoke` |
| Golden | desktop width, 80x24, 70x16, 60x14, 59-column fallback, 24x8, 200x60; dark, 16-colour and mono | `tests/golden` and reviewed `write-frames.sh` output |
| Manual | the two mockup sizes compared with `scratch/mockups/A-bot-tabs-desktop.png` and `A-bot-tabs-80x24.png` | the built screen in a real terminal |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 001-runtime-reads | Internal | Complete in its packet | No `list` or `show` read to draw the panel and page |
| 005-remove-tabs-keymap | Internal | Complete in its packet | No panel, page, composer and card contexts to scope Ctrl+W |
| 006-narrow-layout | Internal | Complete in its packet | No shared geometry or stacked fallback below 60 columns |
| 007-cli-commands | Internal | Complete in its packet | The screen cannot rely on payload contract 2 |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a send or read lands on the wrong bot, a supported size panics, or the assertion-inventory rewrite hides removed coverage.
- **Procedure**: Revert the phase commit. The screen returns to the one-bot page, with the narrow-layout geometry and the prior composer, card and header surfaces.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 007 landed and its baseline recorded | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | 008-docs-and-pictures |
<!-- /ANCHOR:phase-deps -->

---

## 8. DECISIONS TO IMPLEMENT AND TEST

These are the product decisions this plan makes where the mockup leaves the behaviour indeterminate. Each one has a task or acceptance row that tests it.

1. **Tab limit and overflow.** There is no fixed open-tab count beyond one tab per installed bot. Overflow never closes or evicts a tab. The strip is a one-row window over the open order: the active tab is always inside the window, only whole tabs that fit are drawn, and hidden tabs are marked at the left or right end. The marker uses the sheet's overflow glyphs, with ASCII substitutes in mono. At 60 columns the test fixture opens `digest`, `hello` and `nightly-report`, activates `digest` and asserts that `digest` is whole, no partial tab is drawn, and the hidden count is visible. Ctrl+Left and Ctrl+Right still cycle through hidden tabs, and the window follows the active tab.
2. **A bot removed while its tab is open.** Only a successful board read reconciles tabs. A missing bot's tab closes, its right neighbour becomes active, or its left neighbour when there is no right neighbour. If no tab remains, the right column becomes the choose-a-bot state and does not reopen a tab by itself. A failed or stale board read changes nothing. A bot that reappears does not reopen its old tab.
3. **Restart behaviour.** Open tabs do not survive a restart. The screen writes no tab session file. A fresh start opens only the bot chosen by the existing startup selection. The test starts a fresh state after closing or opening several tabs in the prior state and asserts that only the startup tab exists.
4. **Tab versus tabs.** Tab keeps its existing meaning: it moves focus between the bots panel and the active bot's page. It never cycles bot tabs. Enter or a click in the panel opens or focuses that bot's tab; Tab then decides whether the keys act on the panel or on that page.
5. **Palette interaction.** The palette opens over the active tab and bot-scoped verbs act on that tab's bot. An `answer` palette entry opens or focuses the owning bot's tab on that question. Palette key entries mirror the same tab-switch and close actions the key table exposes in that context, so the palette never offers a close while Ctrl+W is editing text.
6. **Ctrl+W scope.** Outside text entry Ctrl+W closes the active tab. While the composer or another text field is typing, Ctrl+W keeps deleting the word before the caret. This preserves the existing editing key and follows the rule that the footer names only working keys.
7. **Closing the last tab.** Closing the last tab leaves no active tab and shows the choose-a-bot page. It does not exit the screen and does not immediately reopen the closed bot. The operator opens another bot explicitly from the panel.
8. **Narrow geometry.** From 60 columns up the grouped panel stays beside the page, matching the 80x24 mockup and the required 70x16 and 60x14 sizes. Below 60 columns the stacked arrangement from 006 remains the fallback where it fits. The transition tests sit at 59 and 60 columns.
9. **The pinned question.** The first open question in the active bot's timeline order is pinned above the composer by default. Alt+N moves the answer focus to the next waiting item, opening or focusing its bot's tab. Other open questions remain in the timeline, and whichever item is pinned is filtered out of the timeline so no question draws twice.
10. **The active panel row.** Only the bot whose tab is active drops its subtitle. Background rows, including bots with open but inactive tabs, keep their subtitles. This matches the mockup, where `digest` is active and compact while `hello` keeps its question line.
11. **The `b` key's picker goes, three of its behaviours stay (parent D015).** The operator answered "Conversations in Ctrl+P, First visit asks, No per-bot menu entry". The `b bot` row and the picker it opens are removed, since the panel and the tabs open bots. Conversations: the Ctrl+P palette lists the active tab's named conversations, and picking one switches that tab's conversation without opening another tab. First visit asks: today, with several bots and no remembered one, the first visit opens the picker (`$C/src/update/chat.rs`, the `match bots.len()` arm that sets `ChatMode::Picking`). Under tabs that first visit shows the choose-a-bot page with no tab open, and a remembered or single bot still opens directly. No per-bot menu entry: the palette gets no "open <bot>" entry for each bot; bots open from the panel or by Alt+N only. The tests pin each of the three and the absence of the `b` row in the footer and help.

## 9. PICTURE INVENTORY

This inventory was measured while planning on 2026-12-13. It exists so 008 can retake one coherent set after this child, not because this phase edits these PNGs.

### Full-screen desktop PNGs: all 122 obsolete

- `01-activity-loading.png`, `02-activity-error.png`, `03-activity-stale.png`, `04-activity-empty.png`
- `05-activity-rows.png`, `06-inbox-loading.png`, `07-inbox-error.png`, `08-inbox-stale.png`
- `09-inbox-empty.png`, `10-inbox-rows.png`, `100-chat-sticky-header.png`, `101-chat-queued.png`
- `102-chat-file-list.png`, `103-chat-file-list-narrowed.png`, `105-chat-fixture-markdown-every-block.png`, `106-chat-fixture-code-languages.png`
- `107-chat-fixture-long-wrapped.png`, `108-chat-fixture-cjk-and-emoji.png`, `109-chat-fixture-failed-turn.png`, `11-routines-loading.png`
- `110-chat-fixture-empty-reply.png`, `111-chat-fixture-markdown-earlier.png`, `112-activity-aliases.png`, `113-chat-rename-prompt.png`
- `114-health-page.png`, `115-palette-answer-entry.png`, `116-chat-failed-ask-footer.png`, `117-chat-failed-ask-draft.png`
- `118-card-armed.png`, `119-card-receipt.png`, `12-routines-error.png`, `120-stacked-list.png`
- `121-stacked-page.png`, `122-bot-page-digest.png`, `123-settings-sheet.png`, `124-panel-filter-needs.png`
- `125-ask-refusal.png`, `126-stacked-page-ask.png`, `13-routines-stale.png`, `14-routines-empty.png`
- `15-routines-rows.png`, `16-first-run.png`, `17-header.png`, `18-header-status-failed.png`
- `19-header-stale.png`, `20-header-listener-down.png`, `22-banner.png`, `23-chat-loading.png`
- `24-chat-error.png`, `25-chat-stale.png`, `26-chat-empty.png`, `27-chat-rows.png`
- `28-chat-no-bots.png`, `30-chat-picker-bots.png`, `31-chat-picker-conversations.png`, `32-chat-typing.png`
- `33-chat-sending.png`, `34-chat-working.png`, `35-chat-unanswered.png`, `36-chat-parked.png`
- `37-chat-failed.png`, `38-chat-redacted.png`, `39-chat-earlier-newer.png`, `40-overlay-approval.png`
- `41-overlay-question.png`, `42-overlay-typing.png`, `43-overlay-sending.png`, `44-overlay-refused.png`
- `45-overlay-gone.png`, `46-overlay-grant-row.png`, `47-overlay-grant-confirm.png`, `48-inbox-approved.png`
- `49-inbox-denied.png`, `50-inbox-answered.png`, `51-inbox-expired-note.png`, `52-palette.png`
- `53-palette-filter.png`, `54-palette-confirm-panel.png`, `55-palette-confirm-compact.png`, `56-help-panel.png`
- `57-row-filter.png`, `58-row-filter-miss.png`, `59-detail-wide.png`, `60-no-row-selected.png`
- `61-status-working.png`, `62-status-failure-line.png`, `63-status-rerun.png`, `64-status-notice.png`
- `65-status-exit-hint.png`, `66-footer-main.png`, `67-footer-inbox.png`, `68-footer-list.png`
- `69-footer-overlay.png`, `70-footer-palette.png`, `71-footer-too-small.png`, `72-footer-chat.png`
- `73-footer-help.png`, `74-narrow.png`, `75-wide.png`, `76-floor-too-small.png`
- `77-tight-activity.png`, `78-tight-inbox.png`, `79-tight-routines.png`, `80-tight-chat.png`
- `81-no-color.png`, `82-term-dumb.png`, `83-ascii-activity.png`, `84-ascii-inbox.png`
- `85-ascii-routines.png`, `86-ascii-chat.png`, `87-ascii-overlay.png`, `88-welcome-one-bot.png`
- `89-chat-held.png`, `90-chat-notice-row.png`, `91-chat-start.png`, `93-chat-markdown.png`
- `94-chat-selection.png`, `95-chat-jump-to-bottom.png`, `96-chat-fields-docked.png`, `97-chat-history-search.png`
- `98-chat-transcript-search.png`, `99-chat-transcript-viewer.png`

### Full-screen mobile PNGs: all 16 obsolete

- `01-phone-activity.png`, `02-phone-inbox.png`, `03-phone-routines.png`, `04-phone-chat.png`
- `05-phone-approval.png`, `06-phone-typing.png`, `07-phone-empty.png`, `08-wide-activity.png`
- `09-wide-inbox.png`, `10-wide-routines.png`, `11-wide-chat.png`, `12-wide-approval.png`
- `13-wide-typing.png`, `14-wide-empty.png`, `15-phone-start.png`, `16-wide-start.png`

### Directly obsolete component PNGs

- `composer.png`
- `footer-keys.png`
- `header.png`
- `help-panel.png`
- `palette-panel.png`
- `pane-frame.png`
- `pane-title.png`
- `panel.png`
- `question-card.png`
- `sidebar.png`

### Conditionally obsolete component PNGs

- `overlay-panel.png` and `palette-confirm.png`: retake when their visible key lists change.
- The other component PNGs are not directly affected by the tab layout, but sibling 008 still retakes the whole set so every published picture comes from the same final screen.
