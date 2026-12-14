---
title: "Implementation Summary: Phase 2: grouped-panel"
description: "The light theme is gone from the bots screen, its CLI, tests, pictures and docs. The bots column became one grouped panel with each bot once, the tab strip became a header line of counts, and the picked row draws in reverse video where no band can draw."
trigger_phrases:
  - "grouped panel implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/002-grouped-panel"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the grouped panel and header line"
    next_safe_action: "Merge with 003 and 007, then 005 removes the tabs and 008 retakes the docs and pictures"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_panel.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/attention.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/header.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/look.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/reads.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-019-002"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 002-grouped-panel |
| **Completed** | 2026-12-12 |
| **Level** | 2 |
| **Base** | `f5f7317da10` on `worktrees/684-bots-redesign-002-panel`; the light removal is `67929edcbbe`, the panel is the commit that carries this file |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Two commits. The first removes the light theme everywhere; the second builds the panel on the dark page alone.

**Light removal.** The light sheet, its overrides, the theme list and Alt+T, the background query and the colour-scheme report path that chose light, the light goldens and gallery cases, the light pictures and their index rows, the playbook's theme-list scenario and every light passage in the bots docs are gone. `--theme` takes `system`, `dark` and `mono`. An old `--theme light` launch line, from `bots-ui` or `bots ui`, draws dark and writes `the light theme was removed; drawing dark` once on stderr; the crate and the CLI each name the old value once as `REMOVED_THEME`. The input interposer stays, because it still filters a stray mode-2031 report a terminal sends unasked. `design/write-frames.sh` now refuses to copy over the packet mockups when more than ten frames changed, printing each name, unless `BOTS_FRAMES_ACCEPT=1`.

**Grouped panel.** `attention.rs` replaces the five-step rank with `Group`: Needs you, Failed, Working, Scheduled, Done, Idle, the first that holds. Scheduled reads a next fire or schedule from the board, or a scheduled or recurring Activity row. The screen reads `bots list --json` on every refresh as its own call (`Surface::Board`), since `--with` takes no board. `screens/bot_panel.rs` lays the panel out once as a list of entries, and the draw and the click both read that list. Needs you, Failed and Working stand open; Scheduled, Done and Idle fold to a `▸` heading with a count until a click opens them, and a folded group opens on its own while it holds the shown bot. Each bot takes two lines, as the one-screen mockup draws them: its group's glyph, its name and an age, then its group's word and what it asks for now. A panel taller than its rows scrolls to keep the shown bot in view, with a count of the bots above and below. A failed board read keeps the last rows and marks the panel title `stale`.

**Header line.** The tab strip is gone: ` bots  ? N need you · ◐ N working · ✗ N failed`, each segment only above zero, with the read age or a flag at its right end. `Alt+1..4` still switch the tabs, and a click on the header line selects nothing.

**Selection tiers.** A new `zone` field says whether the panel or the pane holds the keys: a bot walk or a click on the panel hands them to the panel, any other bound key or a click elsewhere gives them back. Only that zone draws its picked row on the `#2a2726` band in bold. At 16 colours and in mono the picked row draws in reverse video (`row_selected` and `row_picked` gained `reversed16`), no `❯` draws, and a list behind an open panel loses its reverse as it loses its band. An ASCII frame in colour keeps a plain `>`. The working glyph became `◐` and the failed glyph `✗`, as the mockup draws them.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `bots-tui/src/style/{sheet,look,mod,metrics,ascii}.rs`, `src/components/theme_list.rs`, `src/keys/theme.rs` | Modified, Deleted | One dark sheet; the reverse-video tier rule; the new glyphs and their ASCII stand-ins; the tab inks and roles removed |
| `bots-tui/src/lib.rs`, `.skilled/bin/bots.cjs`, `runtime/lib/ui-window.ts` | Modified | The removed-theme notice; no background query |
| `bots-tui/src/state/attention.rs`, `src/state/mod.rs` | Modified | `Group`, `group_of`, `group_counts`, `bots_at_work`; the `board`, `zone` and `panel_open` fields |
| `bots-tui/src/ids.rs`, `src/cli/{argv,parse}.rs`, `src/state/messages.rs`, `src/update/{reads,lists}.rs` | Modified | The board surface, its payload and its own fetch |
| `bots-tui/src/screens/bot_panel.rs` | Created | The panel's entries, window, title, lines and click hit |
| `bots-tui/src/screens/mod.rs`, `src/components/sidebar.rs` | Modified | The column draws through the panel; the panel's two line builders |
| `bots-tui/src/components/header.rs`, `src/components/tab_bar.rs`, `src/components/mod.rs` | Modified, Deleted | The header line in place of the strip |
| `bots-tui/src/update/mod.rs` | Modified | The zone switch and the panel click |
| `bots-tui/tests/**`, `tests/golden/*.txt`, `tests/fixtures/{bots,payloads/board.json}` | Modified, Created | Light cases removed; panel, header and tier tests; re-recorded frames; the `list` verb in the fake CLI |
| `bots-tui/design/{DESIGN,mockups,chat-mockups,README}.md`, `design/write-frames.sh`, crate READMEs | Modified | The written design, the frames, the guard |
| `specs/system-skilled-bots/003-openbot-parity-build/**/design/mockups.md` | Modified | The two packet copies CI diffs, kept byte-equal |
| Skill docs, playbook, catalog, pictures, `runtime/tests/cli-ui.vitest.ts` | Modified, Deleted | Light passages, light pictures and the light-only scenarios removed |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Baselines first, at `f5f7317da10`. The light removal went in task order, with the whole cargo suite after each step, and was committed alone once the gates passed. The panel followed: groups, the board read, the panel, the header line, the tiers and the click, then the frames were reviewed by eye in the headless goldens and mockups, re-recorded and copied with the guard. No real screen was photographed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| Failed holds a bot until a later run ends otherwise, seen or not | The old rank dropped a seen failure into the rest, which in a grouped panel would draw a failed run under Done; `board.ts` makes the same call |
| The board is its own call, not a `--with` part | The runtime's `--with` takes only status, activity and routines |
| The tab strip's code, inks and roles were deleted rather than left undrawn | The gallery fails any sheet key nothing draws |
| The panel rows follow the mockup's glyph-and-word shape, not the old tile column | REQ-007 asks for a glyph and a word per state, and the mockup draws exactly that |
| A folded group opens while it holds the shown bot | The selection must stay visible when a refresh moves the bot into a quiet group |
| The read age moved to the header line; the footer names it only when a wait elsewhere takes the header's right end | The strip's need-you count moved left into the header's counts |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Before (`f5f7317da10`) | After the light removal | After the panel |
|-------|------------------------|-------------------------|-----------------|
| `cargo test --locked --no-fail-fast` | 1354 passed, 0 failed, 1 ignored | 1262 passed, 0 failed, 1 ignored | 1260 passed, 0 failed, 1 ignored, exit 0 |
| `npx vitest run --no-coverage` | 1989 passed, 1 failed (`ui-release.vitest.ts`, a `gh` timeout under load), 106 files | 1991 passed, 106 files | 1991 passed, 106 files, exit 0 |
| `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings` | - | exit 0, exit 0 | exit 0, exit 0 |
| Light sweep (AC-003 amended filter) and `find` | 596 lines | nothing | nothing |
| `write-frames.sh` without the flag | - | refused 11 frames, exit 1 | refused 38 frames, exit 1; with `BOTS_FRAMES_ACCEPT=1` exit 0 |

**Test counts.** The light removal dropped 92 tests net, the light cases and the theme list. The panel dropped 2 net: 12 went with the tab strip (seven `tab_bar` unit tests, `dl_05`, two drill-crumb tests and two tab-click chat tests), and 10 came in (`bot_panel` 2, `panes::panel` 3, attention 3, header 1, reads 1). The 3 pty cases that read the tab word or the `❯` mark now read the pane title and reverse video; `pty_smoke` passed 34 of 34 in the whole run, so no lone rerun was needed.

**Frames re-recorded by the panel commit (38):** Activity, empty; Activity, error with no rows; Activity, loading; Activity, stale with the rows kept; Choice overlay, numbered options; Decision overlay, gone; Decision overlay, grant present; Decision overlay, idle; Decision overlay, refused; Decision overlay, sending; Decision overlay, typing; Header, status failed, rows kept; Inbox, answered row; Inbox, empty, banner hidden; Inbox, error with no rows; Inbox, loading; Inbox, stale with the rows kept; Palette and help, filtered; Routines, empty; Routines, error with no rows; Routines, loading; Routines, stale with the rows kept; Shell, Activity tab, rows; Shell, Inbox tab, open and expired items; Shell, Routines tab, rows; Chat, bot picker; Chat, composing; Chat, empty; Chat, failed with its reason; Chat, load error with no rows; Chat, loaded; Chat, loading; Chat, parked with its item id; Chat, redacted reply; Chat, reply arrived; Chat, sending; Chat, stale with the rows kept; Chat, unanswered message.

## NFR Verification

| NFR ID | Target | Actual | Status |
|--------|--------|--------|--------|
| NFR-P01 | 50 bots at 140x40 redraw under 4 ms, release | one release run of 200 redraws after 20 warm ones: 205 us mean | Pass |
| NFR-S01 | No new data leaves the machine | the one new call is the local `bots list --json` | Pass |
| NFR-R01 | A failed board read keeps the last rows, marked stale | `the_board_reads_on_each_refresh_and_a_failure_keeps_its_rows` | Pass |
| Edge: 60 bots | The panel scrolls, folded groups count, the selection stays visible | `sixty_bots_scroll_with_counts_and_keep_the_shown_bot` | Pass |
<!-- /ANCHOR:verification -->

---

## Merge with the Bot Page and the CLI

The integration branch `worktrees/679-bots-claude-code-dark-match` (the bot page timeline, the CLI phase with payload contract 2, the research merge and the plan docs) was merged into this branch. Eight files conflicted, each kept with both sides' behaviour:

- `.skilled/bin/bots.cjs`: the `setup channel` route and its error wording from the CLI phase, with the removed-theme pass-through from this phase.
- `src/cli/parse.rs`, `src/state/messages.rs`, `tests/panes/support.rs`: both the board payload and the timeline payload.
- `src/components/mod.rs`, `tests/gallery.rs`: `timeline_event` kept; `tab_bar` and `theme_list` stay deleted, so the gallery holds 37 components and 163 states.
- `src/screens/mod.rs`: both `bot_panel` and `bot_page`.
- `src/update/reads.rs`: on the Chat tab a refresh issues the chat read, the timeline read, then the board read.

The panel drives the page through the existing path: on the Chat tab a panel click or `Alt+J` calls `show_bot`, which calls `choose_chat_bot`, which sets `chat_view.bot` and issues the timeline read; `shown_bot` reads `chat_view.bot` there. `panel_click_hands_the_bot_to_the_page` proves it. One test literal in `timeline_event.rs` took the new working glyph `◐`, and the eight `bot page` frames in `golden/chat.txt` were re-recorded and checked by eye: the header line and the grouped panel now stand beside the page. No mockup frame changed. `CONTRACT` stays 2 and the light sweep prints nothing.

## Seams for the Merge

- **003-bot-page-timeline:** the right side still draws the active tab's pane. `shown_bot` is the seam the bot page should read for its bot; `state.zone` says whether the page or the panel holds the keys, and the page should set `Zone::Pane` on its own keys and clicks. `bot_panel::entries` and `hit_at` are the panel's only layout.
- **007-cli-commands:** the screen calls `list --json --repo <repo>` through `Surface::Board` and `verb()`; a renamed or aliased verb changes `src/cli/argv.rs` only. The fake CLI answers `list` from `tests/fixtures/payloads/board.json`.
- **005-remove-tabs-keymap:** the tabs, `Alt+1..4`, the brackets and the drill origin still work but nothing on the header names them. Deleting the tabs should also delete `read_label`'s per-tab reads in `header.rs`.
- **006-narrow-layout:** the dock, `List` and `SidebarList` geometry stays unreachable, as it was after the light removal.
- **Likely conflicts:** `src/screens/mod.rs`, `src/update/mod.rs` (click routing), `src/state/mod.rs` (new fields), `src/components/header.rs`, `src/style/sheet.rs`, every golden and both mockup files, `tests/pty_smoke.rs`, and `.skilled/bin/bots.cjs` (the removed-theme pass-through).

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The skill docs still describe the tab strip.** About 116 lines across `USER-GUIDE.md`, `ARCHITECTURE.md`, the status reference, the feature catalog and some 25 playbook scenarios name the strip, its badge or its crumb. The parent spec gives the docs and pictures to 008, so they were left; the crate's own READMEs and `DESIGN.md` were brought up to date.
2. **What the strip said that nothing says now:** the unseen-run count on the Activity tab, the Inbox badge and the `from Activity` drill crumb. The header counts and Esc back stand in for the first two and part of the third.
3. **Component pictures** `help-panel.png` and `palette-panel.png` still show Alt+T, and the `components/index.md` run record mentions it as history; they were not retaken.
4. **The 16-colour and mono goldens.** `tiers.txt` records 256 colours and truecolor only, so the reverse-video rows are proven by unit and pane tests, not by a recorded frame.
5. **CHK-022** finds 9 spinner frames in `golden/chat.txt`, the same 9 as before this phase.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Actual | Reason |
|---------|--------|--------|
| AC-003's sweep filter as written | Amended with the words that name no theme | `daylight`, `lightningcss`, the runtime's `light` vitest project, ratatui's `Color::Light*` and `light_`, and `skin=light` matched |
| The compact bots column kept | Removed with its two scenarios | It drew only on the boxed light frame |
| Failed while unseen | Failed until a later run | A seen failure would otherwise draw under Done |
| `tab_bar` stops drawing | `tab_bar.rs` and its four inks and four roles deleted | Undrawn keys fail the gallery |
| Spec files named for the panel | Also `src/style/ascii.rs`, `src/screens/mod.rs`, `src/ids.rs`, the cli and update read files, crate READMEs and the pty tests | The new glyphs need ASCII stand-ins, the board read touches every surface match, and the pty reader read the tab word and the old mark |

## Post-Merge Fix

The post-merge UI review (`review/review.md`) found one P1 here, F1: at 16 colours and in mono the page title drew the shown bot's name in the highlighted-row style, so a focused panel showed two reverse-video names. Commit `618c5ce3bfe` gives the title the bold title role, `pane_title_focus`, and the bot's welcome heading the band's weight, `row_band`, which is the selected weight without its reverse video. At truecolor and 256 colours both draw as before.

- **Test:** `tests/panes/panel.rs::one_reverse_video_name_at_low_colour` draws 140x40, 80x24 and 60x14, with and without a conversation, at 16 colours and in mono, and counts the reversed words: exactly one, the panel's, while the panel holds the keys, and none naming the bot while the page holds them. It fails on the base `978bdedb803`.
- **F2** is fixed in the same commit: the screenshot index no longer says "the light theme is removed", so the AC-003 and AC-012 sweeps print nothing again.
- **Pictures retaken** with `capture.sh --no-window` from the release build of `618c5ce3bfe`: `desktop/81-no-color.png` and `desktop/82-term-dumb.png`, which no longer reverse the page title's name or the welcome heading. Each picture under 100 columns or at a short height was compared against the build before the fix; the run record is in `assets/screenshots/terminal-screen/index.md`.
- **Left for the docs phase:** F8, the acceptance criteria's closure line and `completion_pct: 0`. The other P2s (F3 age cut, F4 header fit, F5 folded group keys, F6 wrap, F7 late board read) are open.
