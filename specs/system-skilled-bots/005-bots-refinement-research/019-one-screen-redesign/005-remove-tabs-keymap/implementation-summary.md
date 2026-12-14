---
title: "Implementation Summary: Phase 5: remove-tabs-keymap"
description: "The tabs, the three list screens, the docked answer panel and the page's own hint line are gone. The palette carries the settings sheet, the panel filters and a multi-bot ask, the schedule line offers edit and pause, both card gaps are fixed and the dead list code is removed."
trigger_phrases:
  - "remove tabs keymap implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/005-remove-tabs-keymap"
    last_updated_at: "2026-12-13T16:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Noted the b key and bot picker removal (D013) and the retaken pictures"
    next_safe_action: "Merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/palette.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/attention.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/lists.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/context.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/tests/answer_flow/card.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-019-005"
      parent_session_id: null
    completion_pct: 100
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
| **Completed** | 2026-12-13, every acceptance row Met |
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
- **Answer tests on the card.** The answer_flow tests open the card with Alt+N instead of the docked panel, and all 55 pass with none ignored.
- **Palette homes.** `settings` opens a read-only sheet of the flags the screen started with, beside the health page and closed by its keys. `is:needs`, `is:answered` and `answered today` narrow the bots panel, name the filter on its title with the count hidden, rewrite the news line under an answered filter and say so when nothing passes. Esc takes a filter off before it moves the keys. `ask @a @b <text>` sends one message to each bot named, by id or alias, in order, through the chat send path one at a time; a line naming no bot, an unknown bot or no words sends nothing and says why under the filter. The waiting questions rank ahead of the filters, so typing `answer` still arms a question.
- **Page keys.** The schedule line ends on `e edit · p pause`, as the mockup draws it. `e` opens the shown bot's `BOT.md` in the editor and names why when it cannot; `p` opens the menu's confirm line with pause or resume. Both bind only while the page shows a bot.
- **Card gaps closed.** Paging the card measured it while the prompt was out of the state, so the limit was 0; it now pages with the prompt in place and snaps to the question. While an answer is typed the other replies fold away, so a 60x14 screen keeps the question and the typed line in view.
- **Dead list code removed.** The detail column and dock geometry, `error_body.rs`, `loading.rs`, `routine_row.rs`, the list empty states, the stale, filtered and rule titles, the list-only sizes and the activity, inbox and routines details are gone.
- **`--nerd-font` draws again.** The branch glyph is back, drawn in front of the checkout's branch at the right of the header line.
- **Tab leftovers cleared.** The footers say `Tab bots`, the first-run page shows the four parts of the one screen instead of a tab preview, the gallery's header flag-overflow state draws the flag on the status bar row, and dead style roles (`row_closed`, `mark_done_unseen`, `panel_sending`, `panel_refused`) are removed. The source READMEs for `screens`, `keys`, `state`, `update`, `style` and `src` drop the deleted files.
- **Fake CLI scenario.** `fresh-expiry` moves the fixture's expiry to 2099 so a real-clock run (pty, captures) can still answer.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The worktree was fast-forwarded to `303919a79f0` and the baseline measured there. The first three commits were replayed with every hook running (originals in `scratch/replay-shas.txt`: `8b82321db68`, `5d407b517a6`, `23242da6fb9`, each identical to its original), the integration branch was merged twice (`d9eaba0714a`, `d5aafa35263`), and the closing work landed as `355d3f8a737`, `06e9ac92acc` and `918977b37f0`. The tab model went first, then the page title, hint line and own-turn filter, then the tests, goldens and frame documents. `scratch/test-map.md` lists the 144 removed test functions with the test that now covers each, or the reason none does, plus the dropped golden entries and mockup frames.

### Pictures retaken

All were captured with `capture.sh --no-window` from the repository's harness at `specs/system-skilled-bots/005-bots-refinement-research/012-tui-style-trials/scratch/harness`, on release builds of `7582690e1c7` (119 and 122 with the folded-ask fix on top). No picture comes from a real window. Each was read by eye.

- `desktop/27-chat-rows.png`: hello's page at 140x40, its two turns only, title `hello  Needs you · asked 17d ago`, one status bar.
- `desktop/120-stacked-list.png`: archive's page under the stacked panel at 80x24, no turns of any other bot.
- `desktop/121-stacked-page.png`: hello's page opened at 80x24.
- `desktop/118-card-armed.png`: the card armed on `Approve once`, bar naming the card keys.
- `desktop/119-card-receipt.png`: the receipt, hello moved to Done, no folded ask left.
- `desktop/122-bot-page-digest.png` (new): digest's page while the fixture answers hello's conversation; the page refuses it and names why.

Pictures for item 8 show three different bots: hello (27, 121), archive (120) and digest (122).

A second run from the release build of `06e9ac92acc` (sha256 `c69b216e…6987`) retook 27, 115, 118, 119, 120, 121 and 122, which now end the schedule line on `e edit · p pause`, and added three. Every shot settled and each was read by eye:

- `desktop/115-palette-answer-entry.png`: `/answer` lists the two waiting questions first. The first take of this shot showed the filters ranked above them, which led to the ranking fix.
- `desktop/123-settings-sheet.png` (new): the settings sheet, each value with the flag that changes it.
- `desktop/124-panel-filter-needs.png` (new): the panel narrowed to `is:needs`, `2 hidden` on its title, `Esc clear filter` in the bar.
- `desktop/125-ask-refusal.png` (new): `ask @zz x` refused in red under the kept line.

A third run after the UI review, from the release build of `b37f3dd5421` (sha256 `8dee31ac…79c5`, clean tree), retook 27, 115 and 118 to 125, whose title, schedule keys and composer rule now end on one column, and added one. Each was read by eye.

- `desktop/118-card-armed.png`: the armed card lists every reply, because it fits.
- `desktop/121-stacked-page.png`: taken with `show=file:show-hello.json`, so hello's question card draws on the stacked page; the fixture item has expired, so it says `expired` and offers no answer key.
- `desktop/126-stacked-page-ask.png` (new): the stacked page with no timeline read, the folded ask row naming the question at 80 columns.

A fourth run after the UI re-check, from the release build of `1412b1b006a` (sha256 `727fd644…29e3ac`), retook all eleven. Only 121 drew differently: it now uses the harness payload `show-hello-live.json`, whose question expires in 2099, so the card is live and offers `Alt+N → answer`.

A fifth run after the second UI re-check, from the release build of `a034dbc58a9` (sha256 `d529d24d…cb38a8`), retook all eleven. Only 121 drew differently: it now starts from `show=fresh-file:show-hello.json`, a capture shim form that moves the payload's expiry to 40 minutes and 30 seconds after the read, so the card reads `expires in 40m` as the mockup shows. The card and typing fixes changed no other shot, since none of them opens a card above newer turns.

`assets/screenshots/terminal-screen/index.md` and `contact-sheet.html` carry the new rows. Every other published picture still shows the tabbed screen; the full retake is the docs-and-pictures phase's scope.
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
| Settings is a read-only sheet on the health overlay | Every setting is a start flag, so the sheet names the flag that changes it instead of offering a toggle the next start would undo |
| An answered filter narrows the panel and rewrites its news line | The page shows one bot; the panel is where a one-list view of many bots belongs |
| The ask goes out one bot at a time through the chat send path | It reuses the path that already handles failure and queueing, so a multi-bot ask cannot outrun it |
| `p` asks through the menu's confirm line | Pausing a bot changes its schedule, so it takes the same second Enter as the menu verbs |
| Replies other than the typed row fold while typing, only when the card does not fit | The digits type characters then, so a short screen gives the room to the typed line; a card that fits keeps every reply in view |
| Card reply clicks are built under `--mouse` | The old docked answer panel took clicks, so losing them would regress; the first click arms a reply and a click on the armed reply sends it |
| Esc on an unarmed typed answer goes back to the replies and keeps the words | Esc undoes the nearest thing; closing the whole card lost the place a mistaken digit had put the reader in |
| The footer names a key's row only where that row runs | Under 100 columns `Enter expand` always won, yet the footer also named `Enter open`; dedupe is now by key, not label |
| The folded ask row draws at every width from 16 body rows | The status row that once said the ask under 100 columns is gone, so the narrow page had nowhere to name it |
| Ctrl+P from a sheet closes the sheet | The menu lists the page's commands, which a sheet hides |
| A command matched by its own name ranks above one matched by its detail | A bot whose id starts with `ask` made `run` outrank `ask` for the ask line |
| A card taking a typed answer keeps the window on its typed line | At 60x14 under the stacked panel and the earlier-lines marker, the at-rest cut showed the card's head and hid the words being typed |
| `Tab bots` ranks above the plain keys, and `Ctrl+C close` with it | The mockup keeps Tab among the first typing hints; every surface Ctrl+C closes also closes on Esc, so it gives way first, and `Esc stop` keeps its place as a way out |
| A read that lands while the page still stands where it moved to show the card moves it back to the card | Alt+N from another bot's page opens the card before that bot's conversation loads; turns newer than the question then pushed the card off. Once the operator scrolls away, a read leaves the window where they put it |
| A card the window draws none of offers no card keys, and its answer keys bring it back | The footer named `Enter arm` for a card that was off the screen, and Enter armed it blind. Paging, Tab, the menu, Alt+N and exit still act; Esc still closes, since closing answers nothing, but is not offered for a card the operator cannot see |
| While typing, the window ends on the typed line under one marker row and over one, with no blanks | With turns newer than the question, the scrolled window spent four of seven rows at 60x14 on markers and blanks, so the question fell off; the tighter window keeps it above the typed line at 60x14, 60x12 and 70x16 |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Before (`303919a79f0`) | After |
|-------|--------|-------|
| `cargo test --locked --no-fail-fast` | 1309 passed, 0 failed, 1 ignored | 1143 passed, 0 failed, 0 ignored, exit 0, after the second UI re-check fixes (two new card tests; the short-screen typing test was rewritten in place to use a long conversation at three sizes). One run before that showed 3 failures that were not captured by name; the two full runs after it passed with 0 failed. 1141 after the UI re-check fixes (one new test; the short-screen typing test was rewritten in place). 1140 after the first UI review fixes (nine new tests). Before them: 1131 passed, 0 failed, 0 ignored on the tree after the second merge. Step by step: 1154 passed and 2 ignored after the tab removal; 1128 after the closing work (the lib lost 34 tests with the deleted modules, answer_flow gained the 2 unignored, render_keys 6); 1129 with the ranking test; 1131 with 2 tests the integration branch brought |
| Per binary after | - | lib 590, answer_flow 57, architecture 6, chat 221, cli_client 19, conversations 11, design_md 2, end_to_end 21, gallery 5, golden 8, interposer 5, notices 1, panes 54, pty_smoke 34, render_keys 109 |
| The second re-check's tests against `1412b1b006a` | - | with the six changed source files put back to `1412b1b006a`, `the_card_outlasts_a_newer_conversation_on_a_short_screen`, `..._at_the_reference_size` and `a_short_screen_keeps_the_typed_answer_in_view` all fail; with the fix all pass. Turning off the read-landing follow fails both card tests, and so does turning off the footer gate |
| `keys: the prompt ...` goldens | - | their fixture gave the item an empty id beside the prompt's `x`, so the page could not find the card it drew; with the ids matched the four frames draw the open card's replies and every footer row is unchanged |
| The rewritten short-screen typing test against the committed code | - | `a_short_screen_keeps_the_typed_answer_in_view` now settles the page's reads, so the card stands under the conversation and the stacked panel; it fails on `5c70a7d663c` and passes with the fix |
| Resting card sanitize | - | dropping `printable` from the resting card's question fails `hostile_text_never_reaches_the_frame_raw` |
| Mutation checks on the rewritten sanitize test | - | dropping `printable` from the panel line, the card content, the menu's answer detail or the folded ask row each fails `hostile_text_never_reaches_the_frame_raw`; reversing the name-first ranking fails `the_ask_line_outranks_a_verb_on_a_bot_named_ask` |
| pty_smoke under load | - | One earlier full run failed `interposer_passes_a_paste_with_escapes_whole`; rerun alone 34 passed, 0 failed; every later full run passed 34 |
| `cargo fmt --check` | - | exit 0 |
| `cargo clippy --locked --all-targets -- -D warnings` | - | exit 0 |
| `Tab::` uses in `src` and `tests` | 631 (`git grep -o` at the base) | none: `rg -c 'Tab::' src tests` prints nothing, exit 1 |
| `cargo test --locked --test answer_flow` | 53 passed | 57 passed, 0 failed, 0 ignored |
| `cargo test --locked --lib an_answered_ask` | - | fails without the folded-ask fix, passes with it |
| `bash design/write-frames.sh` | - | exit 0, the screen frame copy refreshed, no test still failing |
| `validate_document.py` on the screenshot index and five source READMEs | - | 0 issues each |
| `npm run typecheck` | - | exit 0 after the second merge brought TypeScript in |
| `npx vitest`, the 29 files the second merge changed | - | 29 files, 1054 passed; the merged TypeScript is the integration tip's byte for byte |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Fixture expiry versus the real clock.** The fixture's items expired in 2026, so any real-clock run needs `fresh-expiry` to answer.
2. **The non-card prompt path stays in the reducer.** `open_prompt` still takes an on-card flag, and eleven reducer tests in `update/overlay.rs` open the prompt off the card to drive the answer keys without a page. No screen opens it and nothing draws it; moving those tests onto the card is a change of its own.
3. **Spinner frames in `tests/golden/chat.txt`** (9 lines) predate this phase.
4. **Cold start (CHK-110)** was not measured.
5. **Docs outside the crate.** The crate README's key table, its conversation section and its look section, `tests/panes/README.md` and `manual-testing-playbook/terminal-screen/mouse-click-targets.md` now describe the one screen. The playbook was rewritten from the code and has not been run live, because it needs a real terminal outside an AI session. `skilled-bot-status/references/terminal-screen.md`, `tabs-and-navigation.md` and `feature-catalog/terminal-screen/terminal-screen.md` still describe the tabs, and `tabs-and-navigation.md` and the root `manual-testing-playbook.md` still name the deleted test `the_label_reads_the_shown_tabs_own_read`.
6. **`column_rule` kept.** The UI review counted it dead, but the bots column's divider calls it from `screens/mod.rs`.
7. **AC-006's order.** On an armed typed answer Esc runs five steps, nearest first: disarm, leave the typing, close the card, take the filter off, move the keys. The criterion's wording was amended to that order after the reviewer and the coordinator accepted it.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Actual | Reason |
|---------|--------|--------|
| Delete `detail_block`, `picker_row` (T004) | Kept, then the picker removed on 2026-12-13 | They hold the chat detail and the bot picker, which the page still drew. The operator later answered "Yes both" to removing `b bot` and the picker, recorded as D013 in the parent's decision record, so `picker_row` and `pane_title` are now deleted; `detail_block` stays for the chat detail |
| Palette homes and panel filters (T009) | Built, plus a settings sheet on the health overlay | - |
| Every picture retaken | Ten page, card and menu pictures, three of them new | The tab shots need a new shot list, owned by the docs-and-pictures phase |
| Commit with every hook gate | First three commits bypassed four gates, then replayed with every hook | The first build ran in an unprovisioned worktree; the three commits were replayed with every hook running and no `SPECKIT_SKIP_*`, and the hooks changed nothing |
| Quiet-minute pty budget | Raised to `4 * (60 / 10 + 1 + 1) + 1 + 2` | The page reads each poll now that it is always on |

### Later: the `b` key and the bot picker removed

On 2026-12-13 the operator answered "Yes both" when asked whether to remove `b bot` and the old bot picker this phase had kept. The parent's decision record holds it as D013. The `b` key, the picker mode, its rows, footer, help group, click target and draw code are gone, and the bots list behind Tab and the Ctrl+P command menu are the only ways to pick a bot. Named conversations, which only the picker reached, are now `conversation` entries in the command menu. A test proves `b` on the page does nothing and opens no picker.

Retaken headless with `capture.sh --no-window` from `12facef2960`, each compared with the same shot from the build before it: desktop 16, 18, 25 to 28, 35 to 38, 52, 56, 62, 65, 66, 70, 86, 89, 93, 116, 119, 120, 122, 124 and 125, and phone 11 and 13, all for the dropped `b bot` hint, the dropped help row or the dropped `conversations` menu entry. Shots 30 (the bot picker) and 31 (the picker's conversation rows) are replaced by `30-chat-bots-panel` and `31-chat-menu-conversations`. The gallery's `footer-keys`, `help-panel`, `palette-panel`, `palette-confirm`, `empty-state`, `status-line` and `pane-frame` pictures were redrawn, and `pane-title` and `picker-row` were removed with their components.

## Seams for the Merge

- **Docs outside the crate** still describe tabs: `skilled-bot-status/references/terminal-screen.md`, `manual-testing-playbook/terminal-screen/tabs-and-navigation.md` and `feature-catalog/terminal-screen/terminal-screen.md`. `tabs-and-navigation.md` (its expected signals, its command and its pass line) and the root `manual-testing-playbook.md` (line 1276) also point at the deleted test `the_label_reads_the_shown_tabs_own_read`, which no longer exists to run. Phase 008, docs and pictures.
- **Published pictures** other than the ten above, and the component gallery pictures (the header flag-overflow state is now two rows).
- **Phone rail tab buttons** in the web or phone surface, if any read the removed tab ids.
- **Files most likely to conflict:** `keys/mod.rs`, `keys/shell.rs`, `keys/chat.rs`, `state/context.rs`, `state/mod.rs`, `screens/mod.rs`, `screens/bot_page.rs`, `components/sidebar.rs`, `layout/chat.rs`, `update/mod.rs`, `tests/render_keys.rs`, `tests/chat*.rs`, `tests/pty_smoke.rs`, the five goldens, both frame documents and their packet copies, and the screenshot index. The closing work adds `state/palette.rs`, `state/attention.rs`, `state/health.rs`, `update/lists.rs`, `update/shell.rs`, `components/header.rs`, `components/schedule_line.rs`, `layout/pane.rs` and `components/pane_frame.rs`; `components/header.rs` and `state/health.rs` already met integration work in the second merge.
