---
title: "BOT-075 -- Every size from the floor to a wide desktop draws its own frame"
description: "This scenario proves that 23x8 and 24x7 draw the one line `Too small · Ctrl+D Exit` with `Ctrl+D` the only bound key, that 24x8 draws the conversation over the whole terminal with the transcript on its first rows and the input between two rules at the foot, that every width from 60 to 140 columns draws the same whole-terminal conversation with no bots panel beside the page and no open-bot tab row above it, that the bots list opens in the place of the input with the page above it, that the input grows to 30 percent of the rows and at least five, and that a typed draft survives every resize."
version: 1.1.21.0
---

# BOT-075 -- Every size from the floor to a wide desktop draws its own frame

This document is the execution contract for `BOT-075`. It names the sizes and the drawn lines the screen gives at each breakpoint, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary, makes a throwaway world with one chat bot and opens the screen on the bot page in a window of 60 columns by 24 rows. The operator resizes the window through every breakpoint in turn: 23 columns by 8 rows and 24 columns by 7 rows draw the one too-small line, 24 by 8 draws the conversation at its floor with the transcript on the first rows and the input between two rules at the foot, and 60 by 24, 132 by 30 and 140 by 40 each draw the conversation over the whole terminal, the turns from the top and the composer fixed at its foot, with no panel beside the page at any width. One message is sent on the way, so the transcript holds a turn whose place on the page can be read. The operator then opens the bots list in the place of the input with `Tab`, closes it with `Esc`, types a draft and carries it through every size again, and leaves with `Ctrl+D` twice.

### Why This Matters

Every one of these sizes is a real window: a tmux pane beside an editor, a phone-width terminal over SSH, a laptop at 60 columns and a wide monitor at 140. The breakpoints are the difference between a frame an operator can read in the room they have and a frame that tries to draw the wide layout in six columns of space. The too-small floor matters most because it is the one size where drawing less is the whole point: a shell that kept drawing panes at 23 columns would garble the screen the operator is trying to read. The footer's cue for a bot that needs you is the same bargain at a slightly larger size, where the long form has to give way to a short one on a row too narrow for it. And the draft that survives a resize is what keeps a half-written message from being the price of moving the window.

---

## 2. SCENARIO CONTRACT

- Objective: Prove each size breakpoint draws the frame it promises, from the one too-small line under the floor to the conversation over the whole terminal on a wide desktop, with the bots list opening in the place of the input and a draft that survives every resize.
- Real user request: `Show me what my screen does when I shrink and grow the terminal, and that what I typed is still there afterwards.`
- Prompt: `Show me what my screen does when I shrink and grow the terminal, and that what I typed is still there afterwards.`
- Expected execution process: build the binary, open the screen at 60x24, then resize through 23x8, 24x7, 24x8, 60x24, 40x24, 60x24, 132x30, 140x40 and down again, sending one message on the bot page, then leave with `Ctrl+D` twice and read the conversation as JSON.
- Expected signals: `Too small · Ctrl+D Exit` alone at 23x8 and at 24x7. At 24x8 the conversation draws over the whole terminal: the transcript on the first three rows, then a full-width rule, the input row, a second rule and the two quiet footer lines. No bots panel beside the page at 60x24 or at any width, and no open-bot tab row above the conversation at any width: `Tab` opens the bots list in the place of the input. No header line on the conversation page, so row 0 is the transcript's first row. The bots list opened at 132x30 stands in the place of the input with the page above it: its title row `Bots (1)`, the keys line under it reading `type to search · ↑↓ move · Enter open · / actions · Esc close`, then a blank row, the search row `>` and another blank row, and under those the `pb-chat` row stands flat with the pick mark `›`, the done mark `✓`, the status word `Done` and its age at the right edge; no group heading stands over it. The turns `resize check` and `stub done`, each under its own head row that draws empty, near the top of the page with the empty rows under them at 140x40 and at 60x24. `❯ draft survives` in the composer after the resize round trip. `Second Ctrl+D quits and drops the unsent draft to pb-chat` on the first footer line under the input on the first `Ctrl+D`, because a conversation draws no status bar. The transcript read printing the sent line and `stub done` with `exit=0`.
- Desired user-visible outcome: the operator shrinks and grows the window through every breakpoint and sees the frame give way exactly where the size table says it does, with the message they typed still in the composer at the end.
- Pass/fail: PASS if every turn draws the line and the page named for its size, no panel or tab row draws beside or above the conversation at any width, and the draft is still in the composer after the round trip. FAIL if a size draws another size's frame, a panel or a tab row draws on the conversation page, the draft is lost by a resize or the transcript read holds no reply.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me what my screen does when I shrink and grow the terminal, and that what I typed is still there afterwards.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor. Turn 4 sends a line, so it needs a plain shell.

> **No live state.** The world holds one chat bot of its own under a throwaway folder, and `pbots` and `pui` both read that folder's state root, so nothing here touches the operator's own bots.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, or `VARIANT=external` for a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`, which needs the `pi` CLI logged in to opencode-go and network access. Only the reply's words differ between the two.

> **The sizes are exact.** Every turn names the columns and rows the screen is read at, because the too-small floor sits on a constant. A window one column or one row away from the size a turn names draws the neighbouring frame, so read the size the terminal reports before reading the frame.

### Commands

Run from the repository root in a POSIX shell. One block, eleven turns: the block builds the binary once, opens the screen and reads the conversation once the screen has exited. Size the window to 60 columns by 24 rows before the block reaches `pui`. The screen opens on the page at every width, with the bots list closed. The second block removes the world.

```bash
# 1. Build the binary once, then a throwaway world with one chat bot. VARIANT=stub uses the
#    shipped stand-in executor and VARIANT=external a cli-pi bot on opencode-go deepseek-v4.1-flash.
VARIANT="${VARIANT:-stub}"
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/app/target/release/bots-ui"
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
# One run before the screen opens, so the first status read already names pb-chat.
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
- Expected: the first row reads `Too small · Ctrl+D Exit` and every row under it is blank, so nothing else draws.
- Expected: that sentence is 23 columns wide, so it fits exactly at 23 columns, and a narrower terminal draws the shorter `Ctrl+D Exit` whole rather than wrapping the line.

### Turn 2 -- 24 columns by 7 rows draws the same line and no other key acts

- Action: resize to 24 columns by 7 rows, press `?`, `/`, `r` and `j` one at a time, then resize back to 60 columns by 24 rows.
- Expected: the frame still draws the one line `Too small · Ctrl+D Exit` and nothing else, because the floor needs 24 columns and 8 rows and 7 rows is one row under it.
- Expected: none of the four keys draws anything, and the widened frame shows no help panel and no command menu open, so the too-small context binds one key and the other keys never reach a list or a read.
- Expected: do not press `Ctrl+D` to try it here. The too-small row quits at once, with no second-press hint, so that press ends the screen instead of arming it.

### Turn 3 -- 24 columns by 8 rows draws the shell at its floor

- Action: resize to 24 columns by 8 rows and read the frame from its first row to its last.
- Expected: no bands draw. A conversation is the whole terminal, with no header line, no bots column, no pane title row, no outer rules, no key legend row and no side margin at any width, so the transcript opens on the first row.
- Expected: the page draws no box around it. The input stands at the foot between two full-width rules with the two quiet footer lines under them, so at 24x8 the transcript keeps the three rows above the input's top rule.
- Expected: no day line draws, because the page holds only today. The run step 1 made ended before the screen opened, so it draws no row of its own in the talk, only its closing line where the read names it, the quiet `✻` line that says how a turn ended. The three transcript rows show the newest lines of that talk, and a short transcript draws from the top with the empty rows under it.
- Expected: no open-bot tab row, no schedule line and no page name stands above the transcript at any width, so no bot name is cut by a tab's ellipsis.
- Expected: the input's one row reads a bare ` ❯` between the two rules, the prompt glyph with no hint words, because the draft is empty and no question waits. On a conversation the input stands between two rules whatever the height, so no row count takes the rules away.

### Turn 4 -- one send puts a turn in the transcript

- Action: at 60 columns by 24 rows on the bot page, press `Enter` first if the input does not take the typed letters, type `resize check`, press `Enter` and wait for the reply.
- Expected: while the send is out the working line reads a star frame and `Working…` with the seconds in brackets, with no clock in front, drawn as a fixed row above the input, with one blank row above it and one blank row between it and the input's top rule at 60 columns by 24 rows.
- Expected: the reply lands under the sent line below its own head row, which draws empty because the band and the mark name the speaker already, its first row opening on the round mark `●`, with the text `stub done` on the stub variant and the model's one line on the external one, and the turn closes with its quiet line ` ✻ Turn took <n>s (…· HH:MM)` under the reply. No row above the transcript names the open bots: the page keeps no tab row at any width.
- Expected: the first footer line under the input names the finished run as `✓ pb-chat done` for about five seconds and then gives its place back to the repository and the bot's name, because a conversation draws no status bar.
- Expected: within one poll the bots list lists the bot as one flat row when it is opened, and the page shows the run's state, which is what the next two turns read the list and the page from.

### Turn 5 -- the bots list in the place of the input at 60 columns and at 40

- Action: at 60 columns by 24 rows press `Tab` to open the bots list in the place of the input, read the list, then resize to 40 columns by 24 rows and read the list once more, then press `Esc` to close it.
- Expected: at 60 columns by 24 rows the bots list stands in the place of the input with the page above it: its title row reads `Bots (1)`, the keys line under it, then a blank row, the search row `>` and another blank row, and under those the `pb-chat` row stands flat with the pick mark `›` on the shown bot, the done mark `✓`, the status word `Done` and its age at the right edge; no group heading stands over the row. The page above keeps its caret, scroll and mode.
- Expected: the keys line under the title names the list's own keys. At 60 columns it reads `type to search · Enter open · / actions · Esc close`, the full form less the `↑↓ move` hint, which a narrow row drops first. The page draws no key legend row, so these keys stand on the list's own line.
- Expected: at 40 columns by 24 rows the same list draws in the same place, between two rules above the two footer lines, and its keys line drops the `/ actions` hint next, reading `type to search · Enter open · Esc close`. The width changes, the place does not.
- Expected: `Esc` closes the list and gives the page back with its draft, caret, scroll and typing mode unchanged.

### Turn 6 -- 60 columns by 24 rows draws the conversation over the whole terminal

- Action: resize to 60 columns by 24 rows, read the page from its first row to its last, then press `Tab` to open the bots list and `Esc` to close it.
- Expected: no panel stands beside the page at 60 columns or at any width. The conversation takes the whole terminal, the transcript on the first row and the input between two rules at the foot.
- Expected: pressing `Tab` opens the bots list in the place of the input, and `Esc` closes it and gives the draft, caret, scroll and typing mode back unchanged.
- Expected: the two quiet footer lines under the input carry no key legend. The first names the repository folder and branch and the shown bot, and the second holds what the app knows of the last run.

### Turn 7 -- 132 columns by 30 rows draws the conversation whole and the list in the place of the input

- Action: resize to 132 columns by 30 rows, read the page, then press `Option+S` (or `Alt+S`) to open the bots list in the place of the input.
- Expected: the page at 132 columns draws as at every width. The transcript runs from the first row, the input stands between two rules at the foot and the two footer lines stand under it. No header line, pane title row or side column draws.
- Expected: the bots list opens in the place of the input with `Option+S`, with the page above it and the two footer lines under it. Its title row reads `Bots (1)`, the keys line under it reads `type to search · ↑↓ move · Enter open · / actions · Esc close` at 132 columns, then a blank row, the search row `>` and another blank row, and under those the `pb-chat` row stands flat; no group heading stands over it.
- Expected: the shown bot's row stands on the selection band with the pick mark `›` in front of its name.
- Expected: while the list is open it holds the keys, and `Esc` closes it and gives the page back untouched.

### Turn 8 -- 140 columns by 40 rows draws the turns from the top

- Action: resize to 140 columns by 40 rows and read the page from its first row down, then resize to 60 columns by 24 rows and read it again.
- Expected: no panel draws beside the page at this width either, so 140 columns draws the same whole-terminal conversation 132 columns gave.
- Expected: the page keeps no tab row and no schedule line. No day line draws, because the page holds only today. The transcript draws from the first row: the run step 1 made ended before the screen opened, so it draws no row of its own, only its closing line where the read names it; then the operator's turn stands on its grey band under a head row that draws empty, its row reading ` ❯ resize check`. The reply follows under its own empty head row, which stands where a blank separated the turns before, its row reading ` ● stub done`, and the turn closes with its quiet line ` ✻ Turn took <n>s (…· HH:MM)` under the reply.
- Expected: the rows between the last turn and the composer are empty, because a short transcript draws from the top of the page and the composer stays fixed at its foot.
- Expected: at 60 columns by 24 rows the same turns draw from the top again, with fewer empty rows above the composer.

### Turn 9 -- `Tab` opens the list in the place of the input at every width

- Action: at 140 columns by 40 rows press `Tab` to open the bots list and read it, then resize to 55, to 40 and to 24 columns. At each, read the list in the place of the input, press `Esc` to close it, read the page, and press `Tab` again. At 40 columns also press `Ctrl+N` and read the first footer line.
- Expected: at 140 columns the list draws between two rules above the two footer lines, with the page in view above it: its title row `Bots (1)`, the keys line under it, a blank row, the search row `>` and another blank row, then the `pb-chat` row standing flat with the pick mark `›`. After `Esc`, no header line draws on the page: row 0 is the transcript's first row.
- Expected: at 55, 40 and 24 columns the list still stands directly above the two footer lines, and no tab row draws at any width. The keys line gives way by whole hints as the width shrinks: at 55 columns it reads `type to search · Enter open · / actions · Esc close`, at 40 columns `type to search · Enter open · Esc close`, and at 24 columns `Esc close` alone, because a narrow row drops the arrows first and then the hints from the last one, and never the way out.
- Expected: after `Esc` the page draws as it was left, and the second `Tab` brings the list back.
- Expected: at 40 columns `Ctrl+N` draws the toast `nothing waits on you` on the first footer line under the input, because this world holds no question and a conversation draws no status bar. The toast stands while it lasts and then gives the line back.

### Turn 10 -- a draft typed in the composer survives every resize

- Action: resize back to 140 columns by 40 rows, press `Esc` to close the list if it is open, press `Enter` first if the input does not take the typed letters, type `draft survives`, then resize to 100 by 24, to 60 by 24, to 24 by 8, to 23 by 8 and back to 140 by 40.
- Expected: every frame with room for the composer keeps the draft, so the composer's row reads `❯ draft survives` at 100 by 24 and at 60 by 24.
- Expected: at 24 by 8 the conversation still draws and keeps the draft in the input's one row between the two rules, and at 23 by 8 the frame is the one too-small line, so the draft is out of sight and never lost.
- Expected: back at 140 columns by 40 rows the composer draws `❯ draft survives` again and the page's first row is the transcript's first row as before, so no resize sent, cleared or re-read the draft.

### Turn 11 -- the exit hint names the unsent draft and the second press leaves

- Action: at 140 columns by 40 rows press `Ctrl+D`, read the first footer line under the input, press `Ctrl+D` again inside the two seconds, then run the read of step 4 in the shell.
- Expected: the first press draws `Second Ctrl+D quits and drops the unsent draft to pb-chat` on the first footer line under the input, which takes the place of the repository and the bot's name while it stands, and does not leave, because the draft counts as unsent.
- Expected: the second press closes the screen and the shell prompt comes back.
- Expected: `pbots chat pb-chat --transcript --json` holds the sent `resize check`, its reply (`stub done` on the stub variant) and `exit=0`.

### Expected

- `Too small · Ctrl+D Exit` alone at 23x8 and at 24x7, with every other row blank.
- At 24x8 the conversation draws over the whole terminal: three transcript rows, then a rule, the input's one row, a second rule and the two footer lines.
- No bots panel beside the page and no open-bot tab row at 60x24 or at any width, and no status bar on the conversation page.
- The bots list opened with `Tab` or `Option+S` stands in the place of the input at 60x24 and gives the page back on `Esc`.
- The bots list in the place of the input with its `Bots (1)` title row and the `pb-chat` row standing flat, the shown bot's row marked with the pick mark `›`.
- The turns near the top of the page and the empty rows above the input's top rule at 140x40 and at 60x24, with no tab row, no schedule line and no day line on the page.
- The conversation whole at 140, 55, 40 and 24 columns, the list opened in the place of the input at every width, and no key legend row on the page.
- `❯ draft survives` in the composer after every resize, the long exit hint naming the draft on the first footer line, and the transcript read holding the send and its reply with `exit=0`.

### Evidence

Copy the frame at each breakpoint: the one line at 23x8, the whole-terminal conversation at 24x8, the page at 60x24, the list in the place of the input at 132x30, the page with its turns at 140x40 and at 60x24. Copy the list at 60 and at 40 columns, the list and the page at 55, 40 and 24 columns, the composer after the round trip with `❯ draft survives`, and the exit hint on the first footer line before the second press. Keep the build's and the run's `exit=0`, the whole transcript read with its sent line, its reply and its `exit=0`, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every turn draws the line and the page named for its size, no panel, tab row or status bar draws on the conversation at any width, the draft is still in the composer after the round trip, and the transcript read holds the send and its reply.
- **Fail**: a size draws another size's frame, a panel, tab row or status bar draws on the conversation page, a resize loses the draft, the too-small frame draws more than its one line or the transcript read holds no reply.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, when the release binary fails to build or for the external variant when `pi` is missing or not logged in to opencode-go, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Confirm it sits at `.skilled/skills/system-skilled-bots/app`.
2. A frame draws at a size another turn named: the window did not take the resize, because nothing is drawn until a resize arrives. Resize again and read the size the terminal reports.
3. A resize to 23 columns or to 7 rows leaves the frame at the old size: the terminal or the window manager kept its own minimum. Resize by hand, or inside tmux set `window-size manual` and run `tmux resize-window` again.
4. The first footer line carries an `Updated` age: the last good read is a minute old or more. Press `Ctrl+P`, run `refresh` and read the footer line again.
5. The bots list holds no row for `pb-chat` when opened: the status read has not landed yet. Wait one poll.
6. The conversation draws a header line or a status bar: the binary predates the page that draws the conversation over the whole terminal. Rebuild the release binary from this checkout and read the page again.
7. The bots list names no bot when opened at 132 columns: the status read names no bot yet. Wait one poll, then open the list again.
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
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/style/metrics.rs` | `MIN_COLS` 24, `MIN_ROWS` 8, `CHROME_ROWS` 2, `BODY_MARGIN` 1, `TITLE_ROW_FROM_ROWS` 24 and `composer_max_rows`, the input's 30 percent of the rows and at least five |
| `.skilled/skills/system-skilled-bots/app/src/screens/mod.rs` | The branch that draws the too-small line and returns before any band, `draw_shell`, which draws a conversation over the whole terminal, and `draw_list_screen`, which draws the bots list in the place of the input with the conversation above it and the two footer rows under it |
| `.skilled/skills/system-skilled-bots/app/src/components/too_small.rs` | The one line, drawn on the first row of an area too small for the shell |
| `.skilled/skills/system-skilled-bots/app/src/layout/frame.rs` | `bands_titled`, `split_body` and `body_rect`, which gives a conversation the whole terminal at every width |
| `.skilled/skills/system-skilled-bots/app/src/state/tabs.rs` | The open bots order, which no row draws: Ctrl+Left and Ctrl+Right step it and Ctrl+W closes the shown bot's tab |
| `.skilled/skills/system-skilled-bots/app/src/state/mod.rs` | `too_small`, `body_rows`, `conversation` and `list_shown` |
| `.skilled/skills/system-skilled-bots/app/src/update/mod.rs` | `on_resize` |
| `.skilled/skills/system-skilled-bots/app/src/state/context.rs` | `exit_hint_text` |
| `.skilled/skills/system-skilled-bots/app/src/keys/shell.rs` | The too-small row and the `Alt+S Bots`, `Tab Bots` and `Esc Close` rows that open and close the list |
| `.skilled/skills/system-skilled-bots/app/src/keys/mod.rs` | `label_priority` |
| `.skilled/skills/system-skilled-bots/app/src/keys/chat.rs` | The `d Detail` row, a key only where the page can take no message |
| `.skilled/skills/system-skilled-bots/app/src/components/footer_keys.rs` | `page_footer`, the conversation's two quiet footer lines, and `key_line` and `bar_line`, which keep the whole labels that fit by priority on the screens that draw a status bar |
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | `list_title_line`, `bot_line` and `list_keys_line`, the rows the bots list draws in the place of the input |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs` | `transcript_lines`, which draws the page's transcript window from the top, and `chat_pane`, which fills the rows under a short transcript |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_panel.rs` | `list_parts` and `list_lines`, which lay out and draw the bots list in the place of the input: its title row, keys line, search row and one flat row per bot |
| `.skilled/skills/system-skilled-bots/app/tests/render_keys.rs` | `too_small_draws_resize_line_only` and `ui_09_too_small_keeps_one_ctrl_d` |
| `.skilled/skills/system-skilled-bots/app/tests/golden.rs` | `BANDS` and `small_sizes`, the sweep from 1x1 to 40x10 |
| `.skilled/skills/system-skilled-bots/app/README.md` | The three bands on the screens that keep them, the 24x8 floor, the conversation over the whole terminal and the bots list in the place of the input |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-075
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/short-and-narrow-terminals.md`
