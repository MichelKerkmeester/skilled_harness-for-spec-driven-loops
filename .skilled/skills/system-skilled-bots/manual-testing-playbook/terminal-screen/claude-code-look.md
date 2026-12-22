---
title: "BOT-185 -- The chat draws as an open transcript with a ruled input, a status line and no fill on the open-bot tab row"
description: "This scenario proves that the bot page draws in Claude Code's dark look with no box, your line on a grey band with no mark before it and a reply with no mark before it, the composer between two plain rules with its placeholder `Message <bot>`, the key row with no fill but its mode chip, a ten-line draft held to six rows with a count of the rest, Nerd Font icons only under --nerd-font and the ASCII stand-ins under --ascii."
version: 1.0.9.0
---

# BOT-185 -- The chat draws as an open transcript with a ruled input, a status line and no fill on the open-bot tab row

This document is the execution contract for `BOT-185`. It names the world, the sizes and the rows the screen must draw, and it gives one bash block that reads every frame headless from a private tmux server.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with one chat bot in a checkout on branch `main`, then opens the screen at 132 columns by 30 rows in a private tmux server. They send `hello look`, and once the reply lands they read the frame in the dark theme the screen draws: the transcript stands open on the bot page, the composer stands between two plain rules with its `Message <bot>` placeholder, and the open-bot tab row holds the single `✓ pb-look ×` tab in reverse video. The dark page marks the shown open-bot tab in reverse video rather than with a chip, and the rest of that row carries no fill. The key row fills its mode chip alone. A grey band stands behind your own turn and the selection band behind the shown bot's two rows. The window then shrinks to 80 by 24, where the key row shortens its hints. A ten-line draft shows six rows and counts the rest. Two more starts read the icons under `--nerd-font` and the stand-ins under `--ascii`.

The scenario runs twice, once per executor variant: the stub variant with a stand-in executor, and the external variant with a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

The chat drew as a box inside a box, so it read like a form rather than a conversation. The dark page now follows Claude Code 2.1.346's dark mode element for element, the agent app its operators use beside it. This scenario reads the rows that make that look, so a change that brings a box or a chip back shows up here.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the chat draws in the open-transcript look at two sizes and in both glyph tiers, with the open-bot tab row and the key row on the page.
- Real user request: `Show me the chat screen and prove it looks like Claude Code: no boxes, a ruled input and a status line.`
- Prompt: `Show me the chat screen and prove it looks like Claude Code: no boxes, a ruled input and a status line.`
- Expected execution process: build the binary, make the world, open the screen at 132x30 in a private tmux server, send one line, read the frame with and without escapes, shrink to 80x24 and read again, type a ten-line draft and read the frame, then start again under `--nerd-font` and under `--ascii` and read the first frame of each.
- Expected signals: at 132x30 the row holding `hello look` opens on a blank mark and carries the band's background escape, the row holding the reply opens on no mark at all, a row reads `── PB-LOOK ─` as the input's top rule, the header line on row 1 carries `main`, the key row holds `Enter Send to pb-look` since the input stays in typing after a send, no row holds a message count, and no row holds `┌`, `└`, `╭` or `╰`. Row 1 read with escapes carries no background escape, the last row carries one for the mode chip and two rows carry the band of your turn. At 80x24 row 1 still carries `main` and the key row reads `Enter Send` without the bot's name. A ten-line draft leaves the input's top edge reading `↑ 4 more lines`. Under `--nerd-font` the header line carries U+E0A0 before `main` and the input's top edge carries `PB-LOOK` as its last field with no icon before it. Under `--ascii` the input's top rule reads `-- PB-LOOK -` and both transcript rows still open on a blank.
- Desired user-visible outcome: the operator sees an open conversation with one ruled input and a status line, and a open-bot tab row with no fill, the tab they are on drawn in periwinkle.
- Pass/fail: PASS if every expected signal holds in both variants. FAIL if any box corner or tab chip draws, the header line or the key row outside its mode chip carries a fill, the header line names no branch, the send hint keeps the bot's name at 80 columns, the draft grows past six rows or an icon draws without `--nerd-font`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me the chat screen and prove it looks like Claude Code: no boxes, a ruled input and a status line.`

> **tmux, no window.** Every frame is read from a private tmux server started on no user config, so the run needs no display and an executor CLI can drive it. Run the block from a plain shell or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for a stand-in executor, or `VARIANT=external` for a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access.

> **The font is not needed.** The `--nerd-font` turn reads code points from the pane's text, so it passes without the font installed.

### Commands

Run from the repository root in a POSIX shell. The first block builds the world and reads every frame, the second removes the world.

```bash
VARIANT="${VARIANT:-stub}"
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state" "$W/bin"
git -C "$W/checkout" init -q -b main && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
mkdir -p "$W/checkout/bots/pb-look"
if [ "$VARIANT" = external ]; then
  printf -- '---\nid: pb-look\ntrigger: {kind: manual}\nruntime: {kind: cli-pi, model: opencode-go/deepseek-v4.1-flash}\nsandbox: read-only\nisolation: shared\ndelivery: local-only\nbudget: {maxIterations: 1, maxDurationMinutes: 5, timeoutSeconds: 180}\n---\nYou are a test bot. Reply to every message with exactly one line and nothing else: look answer\n' > "$W/checkout/bots/pb-look/BOT.md"
else
  printf -- '---\nid: pb-look\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAnswer the chat.\n' > "$W/checkout/bots/pb-look/BOT.md"
fi
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM=xterm-256color "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
"$W/pbots" enable pb-look >/dev/null 2>&1; echo "exit=$?"
# The stub variant answers through a stand-in that writes one line to the answer file named after -o.
printf '#!/bin/sh\nif [ "$1" = "--version" ]; then echo "codex-cli 0.0.0-standin"; exit 0; fi\ncat >/dev/null\nwhile [ $# -gt 0 ]; do if [ "$1" = "-o" ]; then echo "look answer" > "$2"; fi; shift; done\necho "look answer"\n' > "$W/bin/codex" && chmod +x "$W/bin/codex"

# Every tmux call names this run's own server, which starts on no user config.
T="tmux -L pb185 -f /dev/null"
# wait_for <text> <seconds>: polls the pane until the text shows, and prints found or missing.
wait_for() { i=0; while [ $i -lt $(( $2 * 5 )) ]; do $T capture-pane -p -t pb | grep -qF -- "$1" && { echo "found: $1"; return 0; }; sleep 0.2; i=$((i+1)); done; echo "missing: $1"; return 1; }
# shot <name>: saves the pane as text and with its escapes.
shot() { $T capture-pane -p -t pb > "$W/$1.txt"; $T capture-pane -p -e -t pb > "$W/$1.ans"; echo "saved: $W/$1.txt"; }

# Turn 1 and 2: 132x30, one line sent, the frame read.
$T new-session -d -s pb -x 132 -y 30 "$W/pui"
wait_for "Message pb-look" 20
# A key that follows typed text at once reads as part of a paste, so Enter waits a moment.
$T send-keys -t pb -l "hello look" && sleep 0.5 && $T send-keys -t pb Enter
wait_for "look answer" 180
sleep 1 && shot wide
grep -n -F 'hello look' "$W/wide.txt"; grep -n -F 'look answer' "$W/wide.txt"; grep -n -F '── PB-LOOK ─' "$W/wide.txt"
sed -n 1p "$W/wide.txt"; grep -n -F 'Enter Send to pb-look' "$W/wide.txt"; echo "box corners: $(grep -c -E '┌|└|╭|╰' "$W/wide.txt")"
echo "row 1 fills: $(sed -n 1p "$W/wide.ans" | grep -o $'\e\\[[0-9;]*48;[0-9;]*m' | wc -l | tr -d ' ')"
sed -n 1p "$W/wide.ans" | grep -o $'\e\\[[0-9;]*48;[0-9;]*m[^\e]*' | cat -v
# The key row fills its mode chip alone.
echo "last row fills: $(sed -n 30p "$W/wide.ans" | grep -c $'\e\\[[0-9;]*48;')"
# The band behind your own line covers its head row and its text row.
echo "band rows: $(sed '$d' "$W/wide.ans" | grep -c '48;2;55;55;55')"

# Turn 3: 80x24, the keys get shorter on the status line.
$T resize-window -t pb -x 80 -y 24 && sleep 1 && shot narrow
sed -n 1p "$W/narrow.txt"; tail -1 "$W/narrow.txt"

# Turn 4: a ten-line draft holds six rows.
$T resize-window -t pb -x 132 -y 30 && sleep 1
$T send-keys -t pb Enter
for n in 1 2 3 4 5 6 7 8 9; do $T send-keys -t pb -l "draft line $n" && $T send-keys -t pb C-j; done
$T send-keys -t pb -l "draft line 10" && sleep 1 && shot draft
grep -n -F 'more lines' "$W/draft.txt"; echo "draft rows shown: $(grep -c -F 'draft line' "$W/draft.txt")"
$T kill-server

# Turn 5: the icon tier under --nerd-font.
$T new-session -d -s pb -x 132 -y 30 "$W/pui --nerd-font"
wait_for "look answer" 20 && sleep 1 && shot nerd
echo "bot icon: $(grep -c "$(printf '\363\260\232\251')" "$W/nerd.txt")  branch icon: $(grep -c "$(printf '\356\202\240') main" "$W/nerd.txt")"
$T kill-server

# Turn 6: the stand-ins under --ascii.
$T new-session -d -s pb -x 132 -y 30 "$W/pui --ascii"
wait_for "look answer" 20 && sleep 1 && shot ascii
grep -n -F 'hello look' "$W/ascii.txt"; grep -n -F 'look answer' "$W/ascii.txt"; grep -n -F -- '-- PB-LOOK -' "$W/ascii.txt"
echo "non-ascii cells: $(LC_ALL=C grep -c '[^ -~]' "$W/ascii.txt")"
$T kill-server
# The model each send ran on, as the run records and dispatch receipts name it.
echo "models: $(grep -rhoE '"model" *: *"[^"]+"' "$W/state" 2>/dev/null | sort -u | tr '\n' ' ')"
```

```bash
# Last. Remove the throwaway world.
tmux -L pb185 kill-server 2>/dev/null; rm -rf "$W" && unset -f wait_for shot
```

### Turn 1 -- the transcript stands open

- Action: the block starts the screen at 132x30, sends `hello look` and waits for the reply.
- Expected: `found: look answer`. In `wide.txt` the pane's top rule carries the open bot's tab strip, `pb-look`, rather than the conversation's title, the row holding your own `hello look` opens on a blank mark rather than a prompt mark, the row holding `look answer` opens on no mark at all, and `box corners: 0`.

### Turn 2 -- the input rules, the status line and the strip

- Action: read the rest of `wide.txt` and the escape lines the block prints.
- Expected: a row holds `── PB-LOOK ─`, row 1 carries `main` in the header line, the key row holds `Enter Send to pb-look` since the input stays in typing after a send, no row holds a message count, `row 1 fills: 0`, `last row fills: 1` for the mode chip and `band rows: 2`, the head and the text of your turn.

### Turn 3 -- 80 columns shorten the keys

- Action: the block shrinks the window to 80x24.
- Expected: row 1 still carries `main` and the last row the block prints holds `Enter Send`, `Esc Leave` and `Tab Bots` and no `to pb-look`.

### Turn 4 -- a long draft holds six rows

- Action: the block types ten draft lines joined by `Ctrl+J`.
- Expected: the input's top rule reads `↑ 4 more lines` and `draft rows shown: 6`.

### Turn 5 -- the icons draw only under the flag

- Action: the block starts again with `--nerd-font`.
- Expected: `bot icon: 0  branch icon: 1`. The composer's frame names `PB-LOOK` alone, because no look draws a bot icon. In `wide.txt` from turn 1, which ran without the flag, the branch icon does not show.

### Turn 6 -- the stand-ins draw under --ascii

- Action: the block starts again with `--ascii`.
- Expected: the row holding `hello look` and the row holding `look answer` both open on a blank mark, a row holds `-- PB-LOOK -`, and `non-ascii cells: 0`.

### Expected

- The transcript draws with no box: a grey band before and behind your line, no mark in front of your line and none in front of a reply.
- The input stands between two grey rules with the top one ending on the bot's name. The branch stands at the right of the header line, no row counts the messages, and at 80 columns the send hint takes its short form.
- The open-bot tab row holds no fill but the reversed tab and the key row none but its mode chip.
- A draft taller than six rows shows six and counts the rest.
- Icons draw only under `--nerd-font`, and `--ascii` draws plain ASCII.

### Evidence

Keep `wide.txt`, `narrow.txt`, `draft.txt`, `nerd.txt` and `ascii.txt` and every line the block printed. Name the variant, and for the external variant the model the `models:` line names, which is read from the run state before the world is removed.

### Pass / Fail

- **Pass**: every expected line above holds in the variant run.
- **Fail**: a box corner or a chip draws, row 1 carries any fill, the key row carries one outside its mode chip, your line carries none, the header line names no branch, the send hint keeps the bot's name at 80 columns, the draft shows more than six rows, an icon draws without `--nerd-font`, or `--ascii` leaves a non-ASCII cell.
- **Skip**: no tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session or for the external variant `pi` missing, not logged in or the model never answering, naming the blocker

### Failure Triage

1. `missing: Message pb-look`: the screen did not open on the bot. Read `$T capture-pane -p -t pb` for a refusal, and check `"$W/pbots" status` lists `pb-look` as enabled.
2. The header line names no `main`: the checkout was made without `-b main`, or `git` is not on the stub variant's `PATH`. `git -C "$W/checkout" rev-parse --abbrev-ref HEAD` names what the screen reads.
3. `row 1 fills` above 0: a chip came back on the dark strip. Compare with `tests/panes/dl_04.rs` and `tests/panes/dl_15.rs`, which assert the same rule at several sizes.
4. `band rows: 0` with the frame drawn at 256 colours: the band behind your line is gone. Compare with `vr_09_the_dark_operator_turn_stands_on_the_band` in `tests/chat.rs`.
5. The external reply is longer than one line: the model ignored the body. The look checks still hold, so judge them on the rows the reply took.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/claude-code-look.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs` | The colour roles and the glyphs with their stand-ins and icons |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md` | The dark page's tokens, roles and ruled frame |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs` | The turn mark and band, the reply mark and the sender row |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | The input's two rules and its line counts |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/status_line.rs` | The status bar's right end with the notice it draws |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs` | The status bar's keys with the width they are fitted into |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/header.rs` | `draw_top_bar` draws the strip, with no chip on the dark page |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/context.rs` | The branch read |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/dl_04.rs` | `dl_04_top_bar_and_key_row_draw_no_band` |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-185
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/claude-code-look.md`
