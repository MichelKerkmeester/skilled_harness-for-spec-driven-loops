# Adversarial Review: bot tabs build

Reviewed `git diff 1d6dc8f80c8..HEAD` in `.skilled/skills/system-skilled-bots/runtime/bots-tui`
against `spec.md`, `acceptance-criteria.md` and `implementation-summary.md`.

Verification run from the crate directory:

- `cargo test --locked`: 1183 passed, 0 failed, exit 0
  (including `tests/panes/tabs.rs` 12 passed, `tests/render_keys.rs` tabs 4 passed,
  `tests/pty_smoke.rs` tabs 1 passed, `tests/golden.rs` 8 passed, lib tests 601 passed).
- `cargo clippy --locked --all-targets -- -D warnings`: exit 0, no warnings.
- `cargo test --locked --test panes -- tabs`: 12 passed, 0 failed, exit 0.

## Findings

### F-001 (P1): Tab-strip click geometry disagrees with the drawn strip on titled frames

**File:** `src/update/mod.rs:554-555`, `src/update/mod.rs:1050-1057`,
`src/screens/bot_page.rs:643-648`, `src/screens/bot_page.rs:658-671`,
`src/screens/mod.rs:51`, `src/components/tab_strip.rs:112-236`

**Failure scenario:**
The draw path builds the strip with the theme look, whose `titled` flag is set from
`frame::titles_rows(area.height)` (`src/screens/mod.rs:51`). For every frame 24 rows or taller
this is `true`, so `strip_width` in `strip_line` uses the full `geometry(area).width` columns.
The click path calls `strip_at` with `plain_look()` (`src/update/mod.rs:554-555`), and
`Look::new` leaves `titled: false` (`src/style/look.rs:808-820`). `strip_at` calls the same
`strip_width` (`src/screens/bot_page.rs:670`) with `titles_rows() == false`, so the hit-test lays
out the strip as `geometry(area).width - 1`: one column narrower than the strip that was drawn.

Consequences on any titled frame (120x32, 80x24, 59x24, 60x24, etc.) whenever the window or an
ellipsis cut falls near the right edge:

- A lone long tab cut on a titled frame: drawn with width `W`, the close mark is at column
  `W - 2`; the hit layout uses width `W - 1` and puts the close mark at `W - 3`. Clicking the
  drawn `×` at column `W - 2` falls inside the slot but outside the hit's close range, so
  `tab_strip::hit` returns `TabHit::Show` and the tab is activated instead of closed.
- With several tabs, the two layouts can choose different windows: a tab drawn as the last whole
  tab at width `W` can be hidden in the `W - 1` layout, so clicking its drawn name or close mark
  resolves to `None` and does nothing, or resolves against a different tab.

The existing click test (`tests/panes/tabs.rs:258`) uses three tabs that all fit in both widths
at 120x32, so it never exercises the boundary. REQ-002 requires one geometry for draw and hit
test; this currently holds only for untitled (<24 row) frames.

**Fix:** Derive the hit-test width from the same titled state the draw uses. Either pass the real
theme look into `strip_at`, or make `strip_at`/`strip_at`'s caller construct the look with
`.titled(state.title_row())` (or pass `titled` explicitly and remove the reliance on
`plain_look().titles_rows()`). Add a click test at 80x24 or 120x32 with a lone overlong bot name
and with a tab count that sits on the width boundary, asserting that clicking the drawn `×`
closes the tab and clicking the drawn name activates it.

**Fixed:** the strip click look is titled by `state.title_row()` at `src/update/mod.rs:554`; `click_tab_on_titled_frame_matches_the_drawn_strip` covers 80x24 and 120x32 at `tests/panes/tabs.rs:456`.

### F-002 (P1): Ctrl+Left and Ctrl+Right do not switch tabs while typing, despite REQ-003

**File:** `src/keys/chat.rs:407-424`, `src/keys/shell.rs:442-459`,
`src/state/context.rs:102-104`, `src/update/chat.rs:321-327`

**Failure scenario:**
REQ-003 states that Ctrl+Left and Ctrl+Right move through the whole tab order and wrap, and
grants an in-text-entry exception only to Ctrl+W. The implementation instead adds
`Context::Composer` rows binding `CtrlLeft` and `CtrlRight` to `Action::WordLeft` and
`Action::WordRight` while `When::Typing`. In `stack_of`, typing mode returns only
`vec![Context::Composer]` (`src/state/context.rs:102`), so the `Context::Main` tab-switch rows
(`src/keys/shell.rs:442-459`) never resolve while typing.

A fresh screen starts in this state: `chat_first_choice` sets `mode = ChatMode::Typing` on the
first status read (`src/update/chat.rs:325-327`), so on the default startup screen with two or
more bots, pressing Ctrl+Right moves the caret in the (usually empty) draft instead of showing
the next tab. Tab switching only works after the operator presses Esc to leave the composer.
The tests miss this because `tabs_state` builds a `Main` state and `tabs_ctrl_right_wraps_...`
never enters typing mode; `tabs_ctrl_w_...` only checks plain `Left` in typing.

**Fix:** If REQ-003's wording is authoritative, remove the two `Composer` CtrlLeft/CtrlRight
word-motion rows and make `CtrlLeft`/`CtrlRight` resolve to `PrevTab`/`NextTab` in the Composer
context when `TabsMany` (while keeping Alt+B/F for word motion). Add a test pressing
Ctrl+Right/Ctrl+Left in typing mode and asserting the active tab changes and the tab order wraps.
If word motion inside typing is actually desired, that is a spec change requiring an amendment to
REQ-003/acceptance; it cannot be treated as implied by the current spec.

**Fixed:** Composer CtrlRight/CtrlLeft now bind NextTab/PrevTab under `TabsMany` at `src/keys/chat.rs:409` and `src/keys/chat.rs:418`, with Alt+B/F kept for word motion; `tabs_ctrl_arrows_switch_while_typing` and `tabs_footer_names_only_the_keys_that_run` are at `tests/render_keys.rs:4641` and `tests/render_keys.rs:4674`.

### F-003 (P2): A refused background send clears the active tab's history cursor

**File:** `src/update/chat.rs:1147-1160`

**Failure scenario:**
`restore_failed_text` runs for a send whose tab is not the shown one. Before looking up that
bot's saved page, line 1148 unconditionally sets `state.chat_view.history_index = None` on the
currently active view. If the operator on tab `hello` has recalled a previous line with Up
(`history_index == Some(...)`) and a refused send on the background tab `digest` returns, the
background failure wipes `hello`'s recall cursor. The next Up on `hello` then treats the recalled
line as a fresh draft, saving it and jumping to the newest entry instead of continuing the
history walk. The code already clears `page.history_index` for the background page at line
1158, so line 1148 is a cross-tab leak.

**Fix:** Remove the unconditional `state.chat_view.history_index = None` at line 1148. Only reset
`page.history_index` inside the `if let Some(page) = state.tabs.page_mut(bot)` branch (and keep
the active-view reset in the `here` path below). Add a test with `hello` holding a recalled
history index while `digest`'s background send is refused.

**Fixed:** the unconditional history reset is removed from `restore_failed_text` at `src/update/chat.rs:1147`; `tabs_background_refusal_keeps_the_shown_history_index` is at `tests/panes/tabs.rs:356`.

### F-004 (P2): `tabs_size_sweep` does not enforce AC-007's no-clipping / no-overflow claim

**File:** `tests/panes/tabs.rs:432-467` (and acceptance-criteria AC-007 evidence)

**Failure scenario:**
AC-007 is marked Met for "nothing panics and no word is clipped without an ellipsis" and "no
layout overflows at any tier", citing `tabs_size_sweep`. The test only checks names that are
found whole in the strip (`row.find(name)`) and then asserts they end with ` ×`. If a tab name
is cut at all, `find(name)` returns `None` and the loop silently skips it; it never asserts that
a cut name carries an ellipsis, never checks that the strip row stays within the pane width, and
never checks for a collapsed/overflowing tab beyond the close-mark text. At 24x8 the active
`nightly-report` tab is in fact cut by the ellipsis path, so the test's own "draws a tab cut
short" guarantee is not exercised by its assertions. A regression dropping the ellipsis or
overflowing the strip by one cell would still pass this test.

**Fix:** In `tabs_size_sweep` (or a sibling test) determine the drawn strip row and assert that
every drawn tab is either whole with its trailing ` ×` or ends in the ellipsis glyph before
` ×`; assert the row's display width is at most the pane text width; add a fixed overlong and
wide-character bot name case at 24x8, 59x14, 60x14, 80x24 and 200x60 in every tier. Keep the
budget test (`two_thousand_bots_draw_the_panel_under_16ms`) as the frame-budget check.

**Fixed:** `tabs_size_sweep` now asserts whole tabs or ellipsis cuts, the strip row inside the pane text width, and overlong and wide-character names at every size and tier at `tests/panes/tabs.rs:641`, through the helpers at `tests/panes/tabs.rs:84` and `tests/panes/tabs.rs:98`.

## Observations

- **AC-001/AC-002:** Opening/focus/restore paths hold for draft, caret, scroll and mode, and the
  transcript-restore path issues a refresh without blanking the cached transcript. The answer
  state is covered indirectly by the pinned-card test and global `answer_drafts`; `receipt` is in
  `BotPage` but no round-trip test asserts it. `BotPage` is not exhaustive over `ChatView`
  (`failed`, `killed`, `history`, `history_bot` are shared/omitted by design); note the risk-table
  wording "exhaustive snapshot" overstates what is asserted.
- **AC-003 Ctrl+W:** Verified: in Composer typing, the `Chat` table's Ctrl+W row resolves to
  `DeleteWordBefore` (`src/keys/chat.rs:364-371`), and in Main/Page/Panel the shell row resolves
  to `CloseTab` (`src/keys/shell.rs:460-468`). Overlay typing also retains its existing
  `DeleteWordBefore` row (`src/keys/overlay.rs:263-271`). Ctrl+Left/Right word rows in
  `src/keys/chat.rs:407-424` are the separate F-002 issue.
- **Close and edge paths:** Closing the active tab focuses the right neighbour or else the left
  (`neighbour_after_close`), closing the last tab leaves no bot and `state.tabs.opened` blocks
  `chat_first_choice` from reopening it on the next status poll, and a failed board read calls
  `mark_read_failed` without `store_read`, so it closes nothing. Stale board replies are dropped
  by generation in `on_fetched`; the board-removal test only exercises the failure path directly
  and does not assert the `Msg::Fetched` follow-up page fetch. The board test does confirm active
  removal focus order and that a reappearing bot does not restore a tab.
- **Background send:** The success path leaves the active page untouched and return to the
  background tab issues a Chat fetch; the refused path restores its text into the saved page
  draft (except F-003). A successful background send is not written into the cached `BotPage`
  transcript, so the first frame on return is the pre-send cache until the issued refresh lands;
  this matches the immediate-cache/refresh-later posture but is worth knowing if offline.
- **Hostile names:** `printable` replaces ESC/control and bidi characters before the strip; wide
  characters are measured with `UnicodeWidthStr` in `tab_width`/`layout` and cut with
  `clip` on character widths; the existing `hostile_text_never_reaches_the_frame_raw` page frames
  include the strip and assert no raw control bytes. No raw escape or panic found. The lone
  narrow-width edge (`room < fixed` in `layout`, where `slot.width` remains `fixed` while the strip
  is narrower) is only reachable far below the 24-column floor or with four-digit hidden counts
  at 24 columns; it is not hit by the supported size sweep but is a latent boundary in
  `src/components/tab_strip.rs:158-176`.
- **Removed tests:** The two removed header tests
  (`the_header_line_counts_what_needs_you_and_reads_its_age` and
  `a_zero_count_draws_no_segment`) were replaced by
  `the_header_line_reads_the_brand_and_its_age_and_counts_nothing` and
  `a_busy_screen_draws_the_calm_line`; the removed surface is the top-bar counts themselves
  (`header::segments`/`counts` gone), and the removal is named in `implementation-summary.md` and
  `goal.md`. Other renamed tests (`the_frame_names_no_bot_under_the_nerd_font`, the 59/60 split,
  breakpoint and sidebar tests) are accounted for in the summary. No silent deletion found.
- **Goldens and design frames:** `tests/golden/keys.txt` changes only add the five new rows and
  renumber indices; `chat.txt`, `lists.txt`, `panels.txt`, `tiers.txt` reflect the 60-column
  side-by-side layout, tab strip, removed header/title/ask/composer label, and pinned card.
  Remaining `Alt+N` strings in goldens are the still-working key's entries in help/palette and
  key-table dump; remaining `Bots 4` appears at the 46x36 stacked (<60 columns) fallback, which
  the summary names as a stated limitation (the side-by-side panel drops `Bots N`). `need you` in
  `chat.txt` is the help description "list only the bots that need you". No unintended golden
  text found.
- **Remaining `Alt+N` drawn outside help:** `src/components/detail_block.rs:155` still formats
  `the card, Alt+N` in the `d` fields panel; it is outside the removed ask/card row surfaces but
  is a remaining literal drawing of the key name that the deduped-chrome test does not visit.
- **Frame budget / overflow:** `tests/panes/budget.rs` passes including the 2000-bot <16 ms check
  and the wide-name panel ellipsis check across the full run; `tabs_size_sweep` passes for
  24x8, 59x14, 60x14, 70x16, 80x24, 200x60 in dark/16-colour/mono. See F-004 for the gap in what
  that test actually asserts.
- **Docs discrepancies:** `implementation-summary.md` lists `src/state/chat.rs` as modified though
  the diff does not touch it; AC-007's second source link (`tests/panes/tabs.rs:506`) points at
  `tabs_removed_when_a_board_read_leaves_the_bot_out`, not a size/overflow test. These do not
  affect runtime behavior but weaken the evidence trail.

Review status: clean
COUNTS p0=0 p1=0 p2=0
