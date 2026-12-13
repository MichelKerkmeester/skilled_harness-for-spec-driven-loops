---
title: "Implementation Summary: Phase 5: remove-tabs-keymap"
description: "The tabs, the three list screens, the docked answer panel and the page's own hint line are gone. Tab moves between the bots panel and the page, a waiting question is answered on the card, and the page shows only the shown bot's own story under a title of its name, state word and time."
trigger_phrases:
  - "remove tabs keymap implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/005-remove-tabs-keymap"
    last_updated_at: "2026-12-13T03:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Removed the tabs and retook the page pictures"
    next_safe_action: "Merge into the integration branch; build the missing palette homes before closing"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/chat.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/context.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/tests/answer_flow/card.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-019-005"
      parent_session_id: null
    completion_pct: 90
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 3 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 005-remove-tabs-keymap |
| **Completed** | Not closed: AC-004 is unmet (see Known Limitations) |
| **Level** | 3 |
| **Base** | `303919a79f0` on `worktrees/703-bots-redesign-005-tabs`, fast-forwarded from the integration head that holds 001, 002, 003, 004, 006 and 007 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The screen carried two models of the same bots: the panel and page beside four tabs, their list screens and a docked answer panel. Now it carries one.

- **Tabs gone.** `Tab`, `active_tab`, `DrillOrigin`, `RowFilters` and `state/rows.rs` are deleted, with the Activity, Inbox and Routines screens, the tab body, `keys/lists.rs`, `inbox_row` and the docked `overlay_panel`. `rg -c 'Tab::' src tests` prints nothing. Tab and Shift+Tab move the keys between the panel and the page, and moving the focus clears a text selection.
- **One hint bar.** The page's own hint line (`chat_status.rs`) is deleted, so the global status bar is the only one. It names the zone's keys, `Tab bots` among them.
- **Page title per the mockup.** The title reads `name  State word · asked 17d ago` (or `started`, `ran`), with `Alt+N next waiting` at its right when something waits and it fits, and the schedule line under it. It no longer repeats the first message or counts messages.
- **Only the shown bot's story.** The page keeps only turns whose bot is the shown bot or unaddressed, so another bot's messages never draw there. When a transcript read answers with another bot's conversation, the page says so and draws none of it (shot 122).
- **Expired items never arm.** An item whose expiry has passed counts as gone for the key table, so the card rests every answer key and the status bar offers only `Esc close`. `an_expired_item_never_arms` checks both.
- **An answered ask leaves the folded row.** The row above the composer reads the same waiting predicate as the counts and the panel, so an ask answered here leaves it before the next inbox read. Found in the retaken receipt picture.
- **Answer tests on the card.** The answer_flow tests open the card with Alt+N instead of the docked panel: 53 pass and 2 are ignored with a reason each.
- **Tab leftovers cleared.** The footers say `Tab bots`, the first-run page shows the four parts of the one screen instead of a tab preview, the gallery's header flag-overflow state draws the flag on the status bar row, and dead style roles (`row_closed`, `mark_done_unseen`, `panel_sending`, `panel_refused`) and the branch glyph are removed. The source READMEs for `screens`, `keys`, `state`, `update`, `style` and `src` drop the deleted files.
- **Fake CLI scenario.** `fresh-expiry` moves the fixture's expiry to 2099 so a real-clock run (pty, captures) can still answer.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The worktree was fast-forwarded to `303919a79f0` and the baseline measured there. The tab model went first, then the page title, hint line and own-turn filter, then the tests, goldens and frame documents. `scratch/test-map.md` lists the 144 removed test functions with the test that now covers each, or the reason none does, plus the dropped golden entries and mockup frames.

### Pictures retaken

All were captured with `capture.sh --no-window` from the repository's harness at `specs/system-skilled-bots/005-bots-refinement-research/012-tui-style-trials/scratch/harness`, on release builds of `7582690e1c7` (119 and 122 with the folded-ask fix on top). No picture comes from a real window. Each was read by eye.

- `desktop/27-chat-rows.png`: hello's page at 140x40, its two turns only, title `hello  Needs you · asked 17d ago`, one status bar.
- `desktop/120-stacked-list.png`: archive's page under the stacked panel at 80x24, no turns of any other bot.
- `desktop/121-stacked-page.png`: hello's page opened at 80x24.
- `desktop/118-card-armed.png`: the card armed on `Approve once`, bar naming the card keys.
- `desktop/119-card-receipt.png`: the receipt, hello moved to Done, no folded ask left.
- `desktop/122-bot-page-digest.png` (new): digest's page while the fixture answers hello's conversation; the page refuses it and names why.

Pictures for item 8 show three different bots: hello (27, 121), archive (120) and digest (122). `assets/screenshots/terminal-screen/index.md` and `contact-sheet.html` carry the new rows. Every other published picture still shows the tabbed screen; the full retake is the docs-and-pictures phase's scope.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The title names the state and when it began, never the conversation | The turns under the title already show the conversation; the mockup's title is the bot's state |
| `since` reads `asked` only while the bot's group is Needs you | An ask answered here leaves the group before the next inbox read, and `asked` would then describe a closed ask |
| An expired item is treated as gone in the key facts | One fact rests every answer key and the bar at once, so no surface can offer an answer the CLI will refuse |
| The folded ask reads `waiting`, the shared predicate | The counts, the panel and the folded row can no longer disagree about one item |
| List-only tests are deleted with a reason, not rewritten | They pinned screens that no longer exist; edge cases that still apply were rewritten on the card or page |
| Pictures retaken only for the page and card | The tab shots need a new shot list, which the docs-and-pictures phase owns |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Before (`303919a79f0`) | After |
|-------|--------|-------|
| `cargo test --locked --no-fail-fast` | 1309 passed, 0 failed, 1 ignored | 1154 passed, 0 failed, 2 ignored, exit 0 (155 fewer: list and tab tests removed with their features, see `scratch/test-map.md`; 1 more ignored) |
| Per binary after | - | lib 622, answer_flow 53 + 2 ignored, architecture 6, chat 220, cli_client 19, conversations 11, design_md 2, end_to_end 21, gallery 5, golden 8, interposer 5, notices 1, panes 52, pty_smoke 34, render_keys 95 |
| pty_smoke under load | - | One earlier full run failed `interposer_passes_a_paste_with_escapes_whole`; rerun alone 34 passed, 0 failed; the final full run passed 34 |
| `cargo fmt --check` | - | exit 0 |
| `cargo clippy --locked --all-targets -- -D warnings` | - | exit 0 |
| `Tab::` uses in `src` and `tests` | 631 (`git grep -o` at the base) | none: `rg -c 'Tab::' src tests` prints nothing |
| `cargo test --locked --test answer_flow` | 53 passed | 53 passed, 0 failed, 2 ignored |
| `cargo test --locked --lib an_answered_ask` | - | fails without the folded-ask fix, passes with it |
| `bash design/write-frames.sh` | - | exit 0, both packet copies refreshed, no test still failing |
| `validate_document.py` on the screenshot index and six source READMEs | - | VALID each |
| `npx vitest` | - | Not run: no runtime TypeScript changed, and the brief forbids the whole suite |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Palette homes partly built (AC-004 unmet).** `conversations` and `health` reach their homes; `is:answered` / `answered today`, `ask @a @b <text>` and `settings` are not built, and no panel filter exists.
2. **The schedule line has no `e edit · p pause` part** from the mockup.
3. **Card gaps found while migrating** (both ignored tests name them): at 24x8 the page stops paging before the card's ask, and at 60x14 the card folds the typed line out of view. Clicks on card replies are not built.
4. **Fixture expiry versus the real clock.** The fixture's items expired in 2026, so any real-clock run needs `fresh-expiry` to answer.
5. **Dead list code left behind.** `routine_row.rs`, the list bodies in `empty_state`, `error_body`, `loading`, the list parts of `detail_block`, `PaneKind::List`, the docked overlay layout and comments in `layout/pane.rs`, `pane_title.rs` and `attention_tests` still name lists. They compile and draw nothing on the one screen.
6. **`--nerd-font` draws no icon now**, since the branch glyph went with the page hint line, and the branch read feeds nothing.
7. **Spinner frames in `tests/golden/chat.txt`** (9 lines) predate this phase.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Actual | Reason |
|---------|--------|--------|
| Delete `detail_block`, `picker_row` (T004) | Kept | They hold the chat detail and the bot picker, which the page still draws |
| Palette homes and panel filters (T009) | Partly | See Known Limitations 1 |
| Every picture retaken | Six page and card pictures | The tab shots need a new shot list, owned by the docs-and-pictures phase |
| Commit with every hook gate | Bypassed four gates by their documented variables | The worktree is not provisioned: `@spec-kit/shared` and `js-yaml` are missing, so doc-version-bump, mirror-parity, skill-authoring and spec-remint could not run. The two touched spec packets were validated `--strict` with the provisioned 549 tooling: `RESULT: PASSED` each |
| Quiet-minute pty budget | Raised to `4 * (60 / 10 + 1 + 1) + 1 + 2` | The page reads each poll now that it is always on |

## Seams for the Merge

- **Docs outside the crate** still describe tabs: `skilled-bot-status/references/terminal-screen.md` and `manual-testing-playbook/terminal-screen/tabs-and-navigation.md`. Docs-and-pictures phase.
- **Published pictures** other than the six above, and the component gallery pictures (the header flag-overflow state is now two rows).
- **Phone rail tab buttons** in the web or phone surface, if any read the removed tab ids.
- **Files most likely to conflict:** `keys/mod.rs`, `keys/shell.rs`, `keys/chat.rs`, `state/context.rs`, `state/mod.rs`, `screens/mod.rs`, `screens/bot_page.rs`, `components/sidebar.rs`, `layout/chat.rs`, `update/mod.rs`, `tests/render_keys.rs`, `tests/chat*.rs`, `tests/pty_smoke.rs`, the five goldens, both frame documents and their packet copies, and the screenshot index.
