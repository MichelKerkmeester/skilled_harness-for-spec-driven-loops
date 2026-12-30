---
title: "BOT-185 -- The chat draws as an open transcript with a ruled input and two quiet footer lines"
description: "This scenario proves that the bot page draws in Claude Code's dark look with no box, your line on a grey band opening on the prompt sign `❯` and a reply opening on the round mark `●`, the composer between two accent rules with a bare `❯` and two quiet footer lines under them, no header line, tab row or key row anywhere, a ten-line draft held to nine rows with a count of the rest, the same frame under --nerd-font and the ASCII stand-ins under --ascii."
version: 1.0.16.0
---

# BOT-185 -- The chat draws as an open transcript with a ruled input and two quiet footer lines

This document is the execution contract for `BOT-185`. It names the world, the sizes and the rows the screen must draw, and it gives one bash block that reads every frame headless from a private tmux server.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with one chat bot in a checkout on branch `main`, then opens the screen at 132 columns by 30 rows in a private tmux server. They send `hello look`, and once the reply lands they read the frame in the dark theme the screen draws: the transcript stands open from the top of the terminal with no header line above it, and the composer stands between two accent rules with a bare `❯` and two quiet footer lines under them. The first footer line names the checkout folder, the branch and the shown bot, and the second holds the run's tokens and cost at the left and the model with its effort at the right where the app knows them. A grey band stands behind your own turn. The window then shrinks to 80 by 24, where the input and both footer lines still read whole. A ten-line draft shows nine rows and counts the rest. Two more starts read the frame under `--nerd-font`, which draws no icon on this page, and the stand-ins under `--ascii`.

The scenario runs twice, once per executor variant: the stub variant with a stand-in executor, and the external variant with a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

The chat drew as a box inside a box, so it read like a form rather than a conversation. The dark page now follows Claude Code 2.1.346's dark mode element for element, the agent app its operators use beside it. This scenario reads the rows that make that look, so a change that brings a box or a chip back shows up here.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the chat draws in the open-transcript look at two sizes and in both glyph tiers, with the ruled input and the two footer lines on the page and no header line, tab row or key row anywhere.
- Real user request: `Show me the chat screen and prove it looks like Claude Code: no boxes, a ruled input and quiet footer lines.`
- Prompt: `Show me the chat screen and prove it looks like Claude Code: no boxes, a ruled input and quiet footer lines.`
- Expected execution process: build the binary, make the world, open the screen at 132x30 in a private tmux server, send one line, read the frame with and without escapes, shrink to 80x24 and read again, type a ten-line draft and read the frame, then start again under `--nerd-font` and under `--ascii` and read the first frame of each.
- Expected signals: at 132x30 the row holding `hello look` opens on the prompt mark ` ❯ ` and carries the band's background escape, the row holding the reply opens on the round reply mark ` ● `, the input stands between two accent rules with a bare `❯` and no hint words, no header line draws above the transcript and no row reads `BOTS`, no key row draws on the page, no row holds a message count, and no row holds `┌`, `└`, `╭` or `╰`. One row carries the band of your turn, the row of its words, its head row standing empty above it. The last rows are the two quiet footer lines under the input's lower rule, the first naming the folder, the branch and the shown bot or the words of a notice while one stands. At 80x24 the input and both footer lines still read whole. A ten-line draft leaves the input's top rule reading `↑ 1 more line` and shows nine draft rows. Under `--nerd-font` the frame holds no private-use code point. Under `--ascii` the input's row reads the bare stand-in `>` under a rule of `-`, the row holding `hello look` opening on the prompt stand-in ` > ` and the row holding the reply on the reply stand-in ` = `.
- Desired user-visible outcome: the operator sees an open conversation with the input between two rules and two quiet footer lines under them, and no header line, tab row or key row anywhere.
- Pass/fail: PASS if every expected signal holds in both variants. FAIL if any box corner draws, a header line, tab row or key row draws on the page, the input row reads other than a bare `❯`, a footer line is cut at 80 columns, the draft shows other than nine rows at 30 rows or `--nerd-font` puts an icon in the frame.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me the chat screen and prove it looks like Claude Code: no boxes, a ruled input and quiet footer lines.`

> **tmux, no window.** Every frame is read from a private tmux server started on no user config, so the run needs no display and an executor CLI can drive it. Run the block from a plain shell or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for a stand-in executor, or `VARIANT=external` for a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access.

> **The font is not needed.** The `--nerd-font` turn reads code points from the pane's text, so it passes without the font installed.

### Commands

Run from the repository root in a POSIX shell. The first block builds the world and reads every frame, the second removes the world.

```bash
VARIANT="${VARIANT:-stub}"
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/app/target/release/bots-ui"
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
wait_for "pb-look has no conversation yet" 20
# A key that follows typed text at once reads as part of a paste, so Enter waits a moment.
$T send-keys -t pb -l "hello look" && sleep 0.5 && $T send-keys -t pb Enter
wait_for "look answer" 180
sleep 1 && shot wide
grep -n -F 'hello look' "$W/wide.txt"; grep -n -F 'look answer' "$W/wide.txt"; echo "placeholder rows: $(grep -c -F 'Message pb-look' "$W/wide.txt")"
echo "brand rows: $(grep -c -F ' BOTS' "$W/wide.txt")"; echo "key rows: $(grep -c -F 'Enter Send' "$W/wide.txt")"; echo "box corners: $(grep -c -E '┌|└|╭|╰' "$W/wide.txt")"
# No header line and no key row draw on a conversation, so the last row carries no chip fill.
echo "last row fills: $(sed -n 30p "$W/wide.ans" | grep -c $'\e\\[[0-9;]*48;')"
# The band behind your own line covers its text row alone, its head row standing empty, in the tier's own escape.
echo "band rows: $(sed '$d' "$W/wide.ans" | grep -cE '48;2;34;31;30|48;5;234')"

# Turn 3: 80x24, the input and the two footer lines read whole.
$T resize-window -t pb -x 80 -y 24 && sleep 1 && shot narrow
tail -5 "$W/narrow.txt"

# Turn 4: a ten-line draft holds nine rows.
$T resize-window -t pb -x 132 -y 30 && sleep 1
$T send-keys -t pb Enter
for n in 1 2 3 4 5 6 7 8 9; do $T send-keys -t pb -l "draft line $n" && $T send-keys -t pb C-j; done
$T send-keys -t pb -l "draft line 10" && sleep 1 && shot draft
grep -n -F 'more line' "$W/draft.txt"; echo "draft rows shown: $(grep -c -F 'draft line' "$W/draft.txt")"
$T kill-server

# Turn 5: the same frame under --nerd-font, with no private-use code point.
$T new-session -d -s pb -x 132 -y 30 "$W/pui --nerd-font"
wait_for "look answer" 20 && sleep 1 && shot nerd
"$NODE" -e 'const t=require("node:fs").readFileSync(process.argv[1],"utf8");let n=0;for(const c of t){const p=c.codePointAt(0);if((p>=0xe000&&p<=0xf8ff)||p>=0xf0000)n+=1}console.log("icons: "+n)' "$W/nerd.txt"
$T kill-server

# Turn 6: the stand-ins under --ascii.
$T new-session -d -s pb -x 132 -y 30 "$W/pui --ascii"
wait_for "look answer" 20 && sleep 1 && shot ascii
grep -n -F 'hello look' "$W/ascii.txt"; grep -n -F 'look answer' "$W/ascii.txt"; echo "placeholder rows: $(grep -c -F 'Message pb-look' "$W/ascii.txt")"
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
- Expected: `found: look answer`. In `wide.txt` no header line draws above the transcript and no row reads `BOTS`, the row holding your own `hello look` opens on the prompt mark ` ❯ `, the row holding `look answer` opens on the round reply mark ` ● `, and `box corners: 0`, `brand rows: 0` and `key rows: 0`.

### Turn 2 -- the input rules and the two footer lines

- Action: read the rest of `wide.txt` and the escape lines the block prints.
- Expected: the input row reads a bare `❯` between two accent rules, with no hint words because the draft is empty and no question waits, and `placeholder rows: 0`. Two quiet footer lines stand under the lower rule. The first footer line names the checkout folder, the branch and the shown bot as `checkout (main) · pb-look`, or the words of a notice while one stands, such as the `done` word of the run that just finished. The second holds the run's tokens in and out and their cost at the left and the model with its effort at the right, where the app knows them. No row holds a message count, `last row fills: 0` and `band rows: 1`, the text row of your turn, its head row standing empty.

### Turn 3 -- 80 columns keep the input and the footer whole

- Action: the block shrinks the window to 80x24.
- Expected: the last five rows the block prints read as a rule, the input row a bare `❯`, a rule and the two quiet footer lines under them, every word whole at 80 columns, and no key row draws anywhere on the page.

### Turn 4 -- a long draft holds nine rows

- Action: the block types ten draft lines joined by `Ctrl+J`.
- Expected: the input's top rule reads `↑ 1 more line` and `draft rows shown: 9`.

### Turn 5 -- the flag puts no icon on the page

- Action: the block starts again with `--nerd-font`.
- Expected: `icons: 0`. The frame is the one turn 1 drew, because no glyph the page draws carries a Nerd Font icon.

### Turn 6 -- the stand-ins draw under --ascii

- Action: the block starts again with `--ascii`.
- Expected: the row holding `hello look` opens on the prompt stand-in ` > ` and the row holding `look answer` on the reply stand-in ` = `, the input row reads the bare stand-in `>` with `placeholder rows: 0`, and `non-ascii cells: 0`.

### Expected

- The transcript draws with no box: a grey band behind your line, which opens on the prompt mark `❯`, and a reply opening on the round reply mark `●`.
- The input stands between two accent rules and its empty row reads a bare `❯` with no hint words, with two quiet footer lines under the lower rule. No header line draws above the transcript, no row counts the messages, and at 80 columns the input and both footer lines read whole.
- No tab row and no key row draw on the page.
- A draft taller than nine rows shows nine and counts the rest.
- `--nerd-font` draws no icon on this page, and `--ascii` draws plain ASCII.

### Evidence

Keep `wide.txt`, `narrow.txt`, `draft.txt`, `nerd.txt` and `ascii.txt` and every line the block printed. Name the variant, and for the external variant the model the `models:` line names, which is read from the run state before the world is removed.

### Pass / Fail

- **Pass**: every expected line above holds in the variant run.
- **Fail**: a box corner draws, a header line, tab row or key row draws on the page, your line carries no band, the input row names the bot or draws hint words while the draft is empty and no question waits, a footer line is cut at 80 columns, the draft shows other than nine rows at 30 rows, `icons` reads above 0, or `--ascii` leaves a non-ASCII cell.
- **Skip**: no tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session or for the external variant `pi` missing, not logged in or the model never answering, naming the blocker

### Failure Triage

1. `missing: pb-look has no conversation yet`: the screen did not open on the bot. Read `$T capture-pane -p -t pb` for a refusal, and check `"$W/pbots" status` lists `pb-look` as enabled.
2. The first footer line reads other than the folder, the branch and the bot: a read failed, a questions read never landed or the last good read is a minute old, and its words stand in the place of the repository. Read the words and wait for the next read.
3. A header line, tab row or key row draws on the page: the conversation drew chrome it should not. Compare with `tests/panes/dl_04.rs`, which asserts the health sheet keeps its header line and key row where a conversation draws neither.
4. `band rows` reads other than 1: the band behind your line is gone or has spread to other rows. Compare with `vr_09_the_dark_operator_turn_stands_on_the_band` in `tests/chat.rs`. At 16 colours no band draws at all, so read the frame at 256 colours or truer.
5. The external reply is longer than one line: the model ignored the body. The look checks still hold, so judge them on the rows the reply took.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/claude-code-look.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/style/sheet.rs` | The colour roles and the glyphs with their stand-ins and icons |
| `.skilled/skills/system-skilled-bots/app/design-system/DESIGN.md` | The dark page's tokens, roles and ruled frame |
| `.skilled/skills/system-skilled-bots/app/src/components/turn.rs` | The turn mark and band, the reply mark and the sender row |
| `.skilled/skills/system-skilled-bots/app/src/components/composer.rs` | The input's two rules and its line counts |
| `.skilled/skills/system-skilled-bots/app/src/components/status_line.rs` | The notice words that take the first footer line while one stands |
| `.skilled/skills/system-skilled-bots/app/src/components/footer_keys.rs` | The two quiet footer lines under the input |
| `.skilled/skills/system-skilled-bots/app/src/components/header.rs` | The warning words the first footer line draws in place of the repository |
| `.skilled/skills/system-skilled-bots/app/tests/panes/dl_04.rs` | `dl_04_top_bar_and_key_row_draw_no_band`, which keeps the header line and key row on the health sheet where a conversation draws neither |
| `.skilled/skills/system-skilled-bots/app/tests/panes/dl_15.rs` | `dl_15_composer_stands_on_the_raised_pair`, the input between its two rules with no fill on them |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-185
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/claude-code-look.md`
