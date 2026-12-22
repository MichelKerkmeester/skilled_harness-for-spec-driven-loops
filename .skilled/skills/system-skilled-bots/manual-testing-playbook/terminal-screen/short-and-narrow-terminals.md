---
title: "BOT-075 -- Every size from the floor to a wide desktop draws its own frame"
description: "This scenario proves that 23x8 and 24x7 draw the one line `Too small · Ctrl+D exit` with `Ctrl+D` the only bound key, that 24x8 draws the three bands with a pane of four text rows and the bot page alone, that 60x24 stands the bots panel beside the page while below 60 columns the list or the page has the whole body, that the status bar shortens a hint before it drops one and cuts none, that 132x30 keeps the bots panel beside the page and the open-bot tab row above the conversation, that 140x40 keeps the panel and draws a short transcript from the top of the page with the composer fixed at its foot, that the open-bot tab row holds the single `✓ pb-chat ×` tab wherever the page draws, and that a typed draft survives every resize."
version: 1.1.13.0
---

# BOT-075 -- Every size from the floor to a wide desktop draws its own frame

This document is the execution contract for `BOT-075`. It names the sizes, the bands, the columns and the drawn lines the frame gives at each breakpoint, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary, makes a throwaway world with one chat bot and opens the screen on the bot page in a window of 60 columns by 24 rows. The operator resizes the window through every breakpoint in turn: 23 columns by 8 rows and 24 columns by 7 rows draw the one too-small line, 24 by 8 draws the shell at its floor with a single pane of four text rows, 60 by 24 draws the bots panel beside the page, 132 by 30 keeps the panel beside the page with the open-bot tab row above the conversation, and 140 by 40 keeps the panel and draws the turns from the top of the page with the composer fixed at its foot. One message is sent on the way, so the transcript holds a turn whose place in the pane can be read. The operator then shrinks the width below 60 columns, where `Tab` switches between the bots list and the page with its single `✓ pb-chat ×` tab, types a draft and carries it through every size again, and leaves with `Ctrl+D` twice.

### Why This Matters

Every one of these sizes is a real window: a tmux pane beside an editor, a phone-width terminal over SSH, a laptop at 60 columns and a wide monitor at 140. The breakpoints are the difference between a frame an operator can read in the room they have and a frame that tries to draw the wide layout in six columns of space. The too-small floor matters most because it is the one size where drawing less is the whole point: a shell that kept drawing panes at 23 columns would garble the screen the operator is trying to read. The status bar's label priority is the same bargain at a slightly larger size, where the exit and help labels have to survive a row too narrow for the quicker keys. And the draft that survives a resize is what keeps a half-written message from being the price of moving the window.

---

## 2. SCENARIO CONTRACT

- Objective: Prove each size breakpoint draws the frame it promises, from the one too-small line under the floor to the bots panel beside the page on a wide desktop, with the open-bot tab row's single `✓ pb-chat ×` tab wherever the page draws and a draft that survives every resize.
- Real user request: `Show me what my screen does when I shrink and grow the terminal, and that what I typed is still there afterwards.`
- Prompt: `Show me what my screen does when I shrink and grow the terminal, and that what I typed is still there afterwards.`
- Expected execution process: build the binary, open the screen at 60x24, then resize through 23x8, 24x7, 24x8, 60x24, 40x24, 60x24, 132x30, 140x40 and down again, sending one message on the bot page, then leave with `Ctrl+D` twice and read the conversation as JSON.
- Expected signals: `Too small · Ctrl+D exit` alone at 23x8 and at 24x7. The three bands with a pane of four text rows at 24x8. The bots panel beside the page at 60x24 with the status bar drawing whole labels only. The open-bot tab row drawing the single `✓ pb-chat ×` tab on the page at 140, 55, 40 and 24 columns. The header line on row 0 opening with ` BOTS`, with the `Updated <age>` label at its right end from 60 columns and `Tab List` or `Tab Page` there below 60. The bots panel listing `pb-chat` at 132x30 with its heading and no `▌` mark and no `┬` tee anywhere. The turns `resize check` and `stub done`, each under its own head line, near the top of the page with the empty rows under them at 140x40 and at 60x24. `❯ draft survives` in the composer after the resize round trip. `Second Ctrl+D quits and drops the unsent draft to pb-chat` at the right end of the status bar on the first `Ctrl+D`. The transcript read printing the sent line and `stub done` with `exit=0`.
- Desired user-visible outcome: the operator shrinks and grows the window through every breakpoint and sees the frame give way exactly where the size table says it does, with the message they typed still in the composer at the end.
- Pass/fail: PASS if every turn draws the line, the tab row and the panel named for its size, the status bar cuts no label in half, and the draft is still in the composer after the round trip. FAIL if a size draws another size's frame, the status bar cuts a label in half, the list and the page draw together below 60 columns, the draft is lost by a resize or the transcript read holds no reply.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me what my screen does when I shrink and grow the terminal, and that what I typed is still there afterwards.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor. Turn 4 sends a line, so it needs a plain shell.

> **No live state.** The world holds one chat bot of its own under a throwaway folder, and `pbots` and `pui` both read that folder's state root, so nothing here touches the operator's own bots.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, or `VARIANT=external` for a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`, which needs the `pi` CLI logged in to opencode-go and network access. Only the reply's words differ between the two.

> **The sizes are exact.** Every turn names the columns and rows the frame is read at, because each breakpoint sits on a constant. A window one column or one row away from the size a turn names draws the neighbouring frame, so read the size the terminal reports before reading the frame.

### Commands

Run from the repository root in a POSIX shell. One block, eleven turns: the block builds the binary once, opens the screen and reads the conversation once the screen has exited. Size the window to 60 columns by 24 rows before the block reaches `pui`, because a start below 60 columns opens on the bots list. The second block removes the world.

```bash
# 1. Build the binary once, then a throwaway world with one chat bot. VARIANT=stub uses the
#    shipped stand-in executor and VARIANT=external a cli-pi bot on opencode-go deepseek-v4.1-flash.
VARIANT="${VARIANT:-stub}"
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-chat" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state" "$W/bin"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
if [ "$VARIANT" = external ]; then
  printf -- '---\nid: pb-chat\ntrigger: {kind: manual}\nruntime: {kind: cli-pi, model: opencode-go/deepseek-v4.1-flash}\nsandbox: read-only\nisolation: shared\ndelivery: local-only\nbudget: {maxIterations: 1, maxDurationMinutes: 5, timeoutSeconds: 180}\n---\nYou are a test bot. Do not run tools, edit files or ask a question. Reply with exactly this one word and nothing else: done\n' > "$W/checkout/bots/pb-chat/BOT.md"
else
  printf -- '---\nid: pb-chat\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAnswer the chat.\n' > "$W/checkout/bots/pb-chat/BOT.md"
fi
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "chat bot"
# The external variant keeps the operator's HOME and PATH, where pi and its login live.
if [ "$VARIANT" = external ]; then
  penv() { env SKILLED_BOTS_STATE_ROOT="$W/state" "$@"; }
else
  penv() { env HOME="$W/acct" SKILLED_BOTS_STATE_ROOT="$W/state" PATH="$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$@"; }
fi
pbots() { penv "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout"; }
pui() { penv TERM="${TERM:-xterm-256color}" "$UI" --repo "$W/checkout" --skilled-tree "$REPO_ROOT" "$@"; }
pbots enable pb-chat >/dev/null 2>&1; echo "exit=$?"
# One run before the screen opens, so the first status read already names pb-chat and the strip's
# right end reads an age from the first frame.
pbots run pb-chat; echo "exit=$?"
# 2. Open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
pui
# 3. While the screen is open, resize the terminal window to each size the turns name, and read the
#    size the terminal reports when a frame does not match. Inside tmux a second shell can do it,
#    naming the window the screen runs in (`tmux display-message -p '#{window_id}'` prints it):
#    tmux resize-window -t <window> -x 23 -y 8, and the same command at each other size.
# 4. Read what the scenario changed: the one send and its reply.
pbots chat pb-chat --transcript --json; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- 23 columns by 8 rows draws the one too-small line

- Action: resize the window to 23 columns by 8 rows and read the whole frame.
- Expected: the first row reads `Too small · Ctrl+D exit` and every row under it is blank, so no open-bot tab row, no pane rule and no status bar draw.
- Expected: that sentence is 23 columns wide, so it fits exactly at the narrowest frame that still draws it, and a narrower terminal cuts its tail rather than wrapping it.

### Turn 2 -- 24 columns by 7 rows draws the same line and no other key acts

- Action: resize to 24 columns by 7 rows, press `?`, `/`, `r` and `j` one at a time, then resize back to 60 columns by 24 rows.
- Expected: the frame still draws the one line `Too small · Ctrl+D exit` and nothing else, because the floor needs 24 columns and 8 rows and 7 rows is one row under it.
- Expected: none of the four keys draws anything, and the widened frame shows no help panel and no command menu open, so the too-small context binds one key and the other keys never reach a list or a read.
- Expected: do not press `Ctrl+D` to try it here. The too-small row quits at once, with no second-press hint, so that press ends the screen instead of arming it.

### Turn 3 -- 24 columns by 8 rows draws the shell at its floor

- Action: resize to 24 columns by 8 rows and read the frame from its first row to its last.
- Expected: three bands draw: the header line on the first row, the body under it and the status bar on the last row, with no second footer line, because the shell draws two chrome rows around a body of six. The page has the whole body and no bots list draws, because 24 columns are under the 60 `RULED_SIDEBAR_FROM` names.
- Expected: the body holds the chat pane open on the page with no box around it. The open-bot tab row stands on the pane's top rule and a full-width rule stands above the status bar, so the pane has 4 text rows, which is what 24x8 gives once the header line, the status bar and those two rows are taken.
- Expected: the screen opens on the bot page, so once the first status read has landed the open-bot tab row draws the single `✓ pb-chat ×` tab with its state glyph, shown name and close mark, and the header line on row 0 keeps ` BOTS` at the left with `Tab List` at its right end and no age. No digit labels or compact tab forms draw.
- Expected: the composer's one bare row reads `❯   Message pb-chat`, so the floor still names the bot the send will go to. The composer draws no frame around it, because the framed composer needs 9 text rows and this pane has 4.
- Expected: the page's first row is the open-bot tab row, where a ruled pane's top edge would stand, and the page draws no caption below it: the tab row names the open bots and nothing more, so a bot's name too long for 18 text columns is the tab's own name cut with the pane's ellipsis.

### Turn 4 -- one send puts a turn in the transcript

- Action: at 60 columns by 24 rows on the bot page, press `Enter` if the composer reads `❯ Enter to type`, type `resize check`, press `Enter` and wait for the reply.
- Expected: while the send is out the working line reads `pb-chat · working…` with the elapsed time after it, drawn where the reply will land.
- Expected: the reply lands under the sent line below its own head line, a time and `pb-chat`, with the text `stub done` on the stub variant and the model's one line on the external one, and the open-bot tab row on the page's first row keeps the `✓ pb-chat ×` tab unchanged: the tab carries the bot's state glyph, its shown name and its close mark, and no message count spends a cell there.
- Expected: the right end of the status bar names the finished run as `✓ pb-chat done` for about five seconds and then goes blank, because the age of the last read stands at the right end of the header line and no second line draws under the bar.
- Expected: within one poll the bots panel lists the bot under its group heading, and the page and bots panel show the run's state, which is what the next two turns read the bots panel and page from.

### Turn 5 -- the bots panel at 60 columns and the bots list at 40

- Action: at 60 columns by 24 rows press `Tab` for the bots panel, read the bots panel and the status bar on the last row, then resize to 40 columns by 24 rows and read the status bar once more.
- Expected: at 60 columns by 24 rows the bots panel stands beside the page with its group heading and the `pb-chat` row, the open-bot tab row above the conversation draws `✓ pb-chat ×`, and the status bar holds whole labels only, with no count on the bar.
- Expected: the status bar holds the keys that act now, each key and its label in the one quiet grey, with spaces between the pairs and no `·` between them. `[`, `]` and `jk` bind nothing in the panel or on the page, and `PgUp/PgDn page` acts only once the page holds the keys, so the bar names none of them here. The panel's select keys are the arrows.
- Expected: once the finished line has cleared, the bar at 60 columns reads `BOTS    Enter Open    Up/Down Move    Alt+N Next    ? Help`.
- Expected: at 40 columns the bots list has the whole body and the header line reads `Tab Page` at its right end. The bar reads `BOTS    Enter Open    ↑↓ Move`: a hint takes its short form before the bar drops it, and a dropped hint goes whole.

### Turn 6 -- 60 columns by 24 rows stands the bots panel beside the page

- Action: resize to 60 columns by 24 rows, read the bots panel and the open-bot tab row, then press `Tab` to give the page the keys.
- Expected: the bots panel stands beside the page behind its thin vertical rule, with the `pb-chat` row on the left and the page and its open-bot tab row on the right.
- Expected: pressing `Tab` gives the page the keys and the status bar switches to the page's labels.
- Expected: every label the status bar draws at this width is drawn whole.

### Turn 7 -- 132 columns by 30 rows keeps the bots panel beside the page

- Action: resize to 132 columns by 30 rows and read the frame's left side and the pane that carries the bots.
- Expected: the bots panel draws at the body's left edge open on the page with no box, behind one thin rule at its right edge, with its title row reading ` BOTS  1`, its group heading and the `pb-chat` row, because 30 rows clears the 24 rows from which the frame gives a pane a title row of its own.
- Expected: the panel takes its columns at the left behind its thin `│` rule, one blank column follows it, and the page starts beside it, with no `┬` tee anywhere on the frame.
- Expected: the shown bot's row marks it without a `▌` mark in front of its name.
- Expected: the page beside the panel keeps its columns for the open-bot tab row and the conversation.

### Turn 8 -- 140 columns by 40 rows keeps the bots panel and draws the turns from the top

- Action: resize to 140 columns by 40 rows and read the page from its tab row down, then resize to 60 columns by 24 rows and read it again.
- Expected: the bots panel still draws beside the page at this width, so 140 columns keeps every part 132 columns gave.
- Expected: the open-bot tab row on the page's title row draws `✓ pb-chat ×`, and the schedule line `Schedule   On demand` and the day line `Today` stand under it. The operator's turn stands on its grey band, a head line with the time and `You` over `resize check`. After a blank row the reply follows, a head line with the time and `pb-chat` over `stub done`. The run step 1 made may draw its own line above them.
- Expected: the rows between the last turn and the composer are empty, because a short transcript draws from the top of the page and the composer stays fixed at its foot.
- Expected: at 60 columns by 24 rows the same turns draw from the top again, with fewer empty rows above the composer.

### Turn 9 -- below 60 columns `Tab` switches between the list and the page

- Action: at 140 columns by 40 rows press `Tab` for the bots panel and read the open-bot tab row, then resize to 55, to 40 and to 24 columns. At each, read the list and the header line, press `Tab`, read the page's tab row and the header line, and press `Tab` again. At 40 columns also press `Alt+N` and read the status bar.
- Expected: at 140 columns the open-bot tab row draws the single `✓ pb-chat ×` tab on the page's title row, with its state glyph, shown name and close mark and the shown tab in reverse video, while the header line on row 0 opens with ` BOTS` and carries the `Updated <age>` label at its right end. The tab row carries no counts.
- Expected: at 55, 40 and 24 columns the bots list has the whole body and no tab row draws with it. The header line reads `Tab Page` at its right end and no `Updated <age>` label. At 55 and 40 columns it opens ` BOTS  1`, and at 24 columns it names no count.
- Expected: after `Tab` the page has the whole body and draws the single `✓ pb-chat ×` tab, with `Tab List` at the right end of the header line. The second `Tab` brings the list back.
- Expected: at 40 columns `Alt+N` draws `nothing waits on you` in the status bar, because this world holds no question. The first key hint keeps its place, so beside `Enter Open` the words are cut to `nothing waits o…`. No digit label and no `Inbox` word draws anywhere.

### Turn 10 -- a draft typed in the composer survives every resize

- Action: resize back to 140 columns by 40 rows, press `Tab` to give the page the keys, press `Enter` if the composer reads `❯ Enter to type`, type `draft survives`, then resize to 100 by 24, to 60 by 24, to 24 by 8, to 23 by 8 and back to 140 by 40.
- Expected: every frame with room for the composer keeps the draft, so the composer's row reads `❯ draft survives` at 100 by 24 and at 60 by 24.
- Expected: at 24 by 8 the shell still draws and keeps the draft in its one bare row, and at 23 by 8 the frame is the one too-small line, so the draft is out of sight and never lost.
- Expected: back at 140 columns by 40 rows the composer draws `❯ draft survives` again and the page's first row still carries the `✓ pb-chat ×` tab, so no resize sent, cleared or re-read the draft.

### Turn 11 -- the exit hint names the unsent draft and the second press leaves

- Action: at 140 columns by 40 rows press `Ctrl+D`, read the right end of the status bar, press `Ctrl+D` again inside the two seconds, then run the read of step 4 in the shell.
- Expected: the first press draws `Second Ctrl+D quits and drops the unsent draft to pb-chat` at the right end of the status bar and does not leave, because the draft counts as unsent.
- Expected: the second press closes the screen and the shell prompt comes back.
- Expected: `pbots chat pb-chat --transcript --json` holds the sent `resize check`, its reply (`stub done` on the stub variant) and `exit=0`.

### Expected

- `Too small · Ctrl+D exit` alone at 23x8 and at 24x7, with every other row blank.
- Three bands at 24x8 with the bot page alone, a pane of four text rows, the open-bot tab row and the composer in one bare row.
- The bots panel beside the page at 60x24, the open-bot tab row above the conversation, and the status bar drawing whole labels only.
- The page beside the bots panel at 60x24 with its open-bot tab row holding `✓ pb-chat ×`.
- The bots panel beside the page with its ` BOTS  1` title row, `pb-chat` under its group heading, no `┬` tee and no `▌` mark anywhere on the frame.
- The open-bot tab row `✓ pb-chat ×` on the page's title row, with the turns near the top of the page and the empty rows above the composer at 140x40 and at 60x24.
- The page's open-bot tab row drawing `✓ pb-chat ×` at 140, 55, 40 and 24 columns, the list alone below 60 columns until `Tab`, and no `·` between the status bar's key pairs.
- `❯ draft survives` in the composer after every resize, the long exit hint naming the draft at the right end of the status bar, and the transcript read holding the send and its reply with `exit=0`.

### Evidence

Copy the frame at each breakpoint: the one line at 23x8, the three bands at 24x8, the panel beside the page at 60x24, the panel and tab row at 132x30, the page with its turns at 140x40 and at 60x24. Copy the status bar at 60 and at 40 columns, the list, the page's tab row and the header line at 55, 40 and 24 columns, the composer after the round trip with `❯ draft survives`, and the exit hint before the second press. Keep the build's and the run's `exit=0`, the whole transcript read with its sent line, its reply and its `exit=0`, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every turn draws the line, the tab row and the panel named for its size, the status bar keeps whole labels by priority, below 60 columns the list and the page never draw together, the draft is still in the composer after the round trip, and the transcript read holds the send and its reply.
- **Fail**: a size draws another size's frame, the status bar cuts a label in half, the list and the page draw together below 60 columns, a resize loses the draft, the too-small frame draws more than its one line or the transcript read holds no reply.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, when the release binary fails to build or for the external variant when `pi` is missing or not logged in to opencode-go, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Confirm it sits at `.skilled/skills/system-skilled-bots/runtime/bots-tui`.
2. A frame draws at a size another turn named: the window did not take the resize, because nothing is drawn until a resize arrives. Resize again and read the size the terminal reports.
3. A resize to 23 columns or to 7 rows leaves the frame at the old size: the terminal or the window manager kept its own minimum. Resize by hand, or inside tmux set `window-size manual` and run `tmux resize-window` again.
4. The header line's right end does not carry the `Updated <age>` label: a read failed, went stale or names a down listener, so a warning flag takes the place of the age. Read the flag, press `r`, and read the header line again on a fresh read.
5. The bots panel holds no row for `pb-chat` at 60 columns: the status read has not landed yet. Press `r` or wait one poll.
6. The bots list fills the body alone at 60 columns: the frame being read is narrower than the terminal reports, because the panel stands beside the page from 60 columns. Read the size the terminal reports again.
7. The bots panel never draws at 132 columns: the status read names no bot, so the panel stays away. Wait one poll or press `r`, then read the frame again.
8. The turns stand directly above the composer at 140 by 40 rows with the empty rows above them: the binary predates the page that draws a short transcript from the top. Rebuild the release binary from this checkout and read the pane again.
9. The composer's row is empty after a resize: the draft was sent, cleared with `Ctrl+U` or set aside with `Ctrl+S`. Read the composer's hint and type the draft again.
10. The reply never lands and the failure line offers `Enter sends it again`: the executor did not run, the stub on the stub variant or `pi` on the external one. Read the failure line's first stderr line, and check that the fixture folder is on `PATH` as the world block sets it.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/short-and-narrow-terminals.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs` | `MIN_COLS` 24, `MIN_ROWS` 8, `CHROME_ROWS` 2, `BODY_MARGIN` 1, `RULED_SIDEBAR_FROM` 60, `RULED_SIDEBAR_MIN` 25, `RULED_SIDEBAR_MAX` 40, `TITLE_ROW_FROM_ROWS` 24 |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs` | The branch that draws the too-small line and returns before any band |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/too_small.rs` | The one line, drawn on the first row of an area too small for the shell |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs` | `PANE_GAP`, the three bands and `split_body` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs` | The open-bot tab row, whose window and ellipsis follow the page's text columns |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs` | `too_small`, `body_rows`, `sidebar` and `column_width` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs` | `on_resize` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/context.rs` | `exit_hint_text` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs` | The too-small row |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/mod.rs` | `label_priority` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs` | The `d detail` row, open on the page with no condition gating it |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs` | `key_line` and `bar_line`, which keep the whole labels that fit by priority |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs` | `Slot`, `Strip` and `layout`, which window whole tabs and count the ones they hide with `‹N` and `N›` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | `transcript_lines`, which draws the page's transcript window from the top, and `chat_pane`, which fills the rows under a short transcript |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_panel.rs` | `title`, which draws `BOTS  1`, and the two lines per bot |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/render_keys.rs` | `too_small_draws_resize_line_only` and `ui_09_too_small_keeps_one_ctrl_d` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden.rs` | `BANDS` and `small_sizes`, the sweep from 1x1 to 40x10 |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md` | The three bands, the 24x8 floor, the bots column and the phone sizes |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-075
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/short-and-narrow-terminals.md`
