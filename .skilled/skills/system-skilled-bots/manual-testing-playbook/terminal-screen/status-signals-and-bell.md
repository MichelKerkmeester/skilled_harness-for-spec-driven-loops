---
title: "BOT-070 -- The footer's first line, the bell and the terminal title"
description: "This scenario proves that the terminal title reads `bots` on launch and `! 1 waiting - bots` once one item waits on an answer, that a chat send that finishes draws `✓ pb-chat done` on the first quiet footer line under the input for about five seconds, that a double-click copy draws `Copied <n> characters with <tool>` there for about three, that a first `Ctrl+C` draws `Second Ctrl+C quits` there for one to two seconds, that a parked ask draws the cue `? pb-release needs you · /bots or Option+N` (Option on macOS, Alt elsewhere) at the right edge of that line and raises the bots list's `? 1 needs you` count and the terminal title to `! 1 waiting - bots`, and raises one `bots: pb-release asks: Ship the release notes now or wait for review?` notification under `--bell`, and that exit puts the old title back."
version: 1.1.13.0
---

# BOT-070 -- The footer's first line, the bell and the terminal title

This document is the execution contract for `BOT-070`. It names the transient lines the first quiet footer line under the input holds on a conversation, the `--bell` notification and the terminal title, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary, makes a throwaway world with a chat bot and an asking bot, and opens the screen with `--bell` at 80 columns by 24 rows. The launch frame names `bots` in the terminal title, and the first status read chooses `pb-chat` for the page, so the operator sends `hello` to it at once, waits for the reply, and watches the first quiet footer line under the input name the finished send as `✓ pb-chat done` for about five seconds before the line gives its usual words back. The operator then double-clicks a word of the reply, and the copy's toast stands on that line for about three seconds. In a second shell the operator sends one message to `pb-release`, whose run parks as a question, and the send exits 5. Within one poll the footer line carries the cue `? pb-release needs you · /bots or Option+N`, Option on macOS and Alt elsewhere, at its right edge while the page and the draft stay as they were, the bots list opened with `Alt+S` (`Option+S` on macOS) counts the item in its title row's `? 1 needs you`, the title becomes `! 1 waiting - bots`, and `--bell` posts one notification named `bots: pb-release asks: Ship the release notes now or wait for review?` on iTerm2, WezTerm, Ghostty or Kitty. Inside tmux it posts the wrapped notification and rings the plain bell. On any other terminal it rings the plain bell. The operator presses `Ctrl+C` once and reads `Second Ctrl+C quits` on the footer line for one to two seconds, then leaves with `Ctrl+D` twice and finds the old title back. The block ends by reading the conversation and the inbox the two sends left.

### Why This Matters

The first quiet footer line under the input is the one line every conversation shares, so a signal that never draws there is a signal the operator misses however wide the screen is. The five-second finish line is the difference between knowing a send landed and staring at a transcript wondering whether the working line will ever resolve. The needs-you notice matters because an item that waits in silence is an item that expires unread, and the title and the bell matter because the operator is usually looking at another window when a bot asks, which is exactly who the title count and the notification are for. The exit hint matters because a key that quits on a second press has to say so before the first press does damage, and the restored title matters because a screen that leaves its own name behind mislabels every shell that follows.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the first quiet footer line under the input draws the finished-send line, the copy toast and the exit hint, each for its own window, that a parked ask draws the waiting cue on that line and raises the bots list's `Needs you` count, the waiting title and one `--bell` notification, and that exit restores the title the screen pushed out.
- Real user request: `Show me a run finishing, a copy landing and an item waiting for me, ring when something needs me, and leave my terminal title alone on the way out.`
- Prompt: `Show me a run finishing, a copy landing and an item waiting for me, ring when something needs me, and leave my terminal title alone on the way out.`
- Expected execution process: build the binary, open the screen once with `--bell`, send `hello` to the bot the first read chose, double-click a word of the reply, send the ask from a second shell, press `Ctrl+C` once, leave with `Ctrl+D` twice, then read the conversation and the inbox.
- Expected signals: the title reads `bots` on the launch frame; the first quiet footer line under the input reads `✓ pb-chat done` for about five seconds after the reply lands, then gives its usual words back; the toast reads `Copied <n> characters with <tool>`, `Copied 4 characters with pbcopy` for the stub's `done`, for about three seconds; the ask prints `bots: answer it with: bots answer <item id> <text>` and exits 5; within one poll the footer line carries the cue `? pb-release needs you · /bots or Option+N`, Option on macOS and Alt elsewhere, at its right edge and the bots list opened with `Alt+S` (`Option+S` on macOS) counts the item in its title row's `? 1 needs you`, the title reads `! 1 waiting - bots` and one notification named `bots: pb-release asks: Ship the release notes now or wait for review?` posts on iTerm2, WezTerm, Ghostty or Kitty and inside tmux the plain bell rings with it. The plain bell rings on any other terminal; `Esc` then `Ctrl+C` once reads `Second Ctrl+C quits` on the footer line for one to two seconds; the second `Ctrl+D`, pressed while the hint stands, closes the screen and the old title comes back; the transcript holds the two turns and the inbox holds one open item.
- Desired user-visible outcome: the operator sees what changed named on one row for exactly as long as it is news, hears it outside the terminal when it needs them, and gets the terminal's own title back on leaving.
- Pass/fail: PASS if the title, the finished line, the toast, the waiting count, the waiting title, the notification and the exit hint each draw the words named in their turn and hold them for the window named, the ask exits 5, and the old title is back after exit. FAIL if a line is missing or outlasts its window, the notice reads the plural form for one item, the bell rings again on a second read at the same count, the ask exits other than 5, or the screen's title is still on the terminal after it leaves.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me a run finishing, a copy landing and an item waiting for me, ring when something needs me, and leave my terminal title alone on the way out.`

> **No live state.** The world holds its own bots under a throwaway folder, and `pbots` and `pui` both read that folder's state root, so nothing here touches the operator's own bots.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`, which needs the `pi` CLI logged in to opencode-go and network access. The reply's words and the copied word's length differ between the two; every other line is the same.

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor. Turn 4 sends a line, so it needs a plain shell.

> **The size matters.** Resize the terminal to 80 columns by 24 rows before the first turn, so the frame the turns read is the one they name.

> **The bell depends on the terminal.** Under `--bell` a new waiting item posts one notification on iTerm2, WezTerm and Ghostty. Kitty gets its own OSC 99 notification. Inside tmux the wrapped notification goes out and the plain bell rings too. Any other terminal gets the plain bell. Both are the documented behaviour, so Turn 4 passes either way and names which one the operator's terminal took.

> **The bell waits for the screen to lose focus.** The screen asks its terminal to report focus. A terminal that reports it gets the notification or the bell only while the screen's window or pane is not the focused one, so run the second shell in another window or pane and keep it in front until the notice shows. A terminal that never reports focus, such as tmux with `focus-events off`, rings as before whatever has focus.

### Commands

Run from the repository root in a POSIX shell. One block, six turns: the block builds the binary and the world once, opens the screen, and reads the conversation and the inbox once the screen has exited. The second block removes the world.

```bash
# 1. Build the binary once, then a throwaway world with one chat bot and one asking bot.
#    VARIANT=stub uses the shipped stand-in executor and VARIANT=external cli-pi bots on
#    opencode-go deepseek-v4.1-flash. pb-chat sorts before pb-release, so the first read chooses pb-chat for the page.
VARIANT="${VARIANT:-stub}"
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/app/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-chat" "$W/checkout/bots/pb-release" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
if [ "$VARIANT" = external ]; then
  RT='runtime: {kind: cli-pi, model: opencode-go/deepseek-v4.1-flash}\nsandbox: read-only\nisolation: shared\ndelivery: local-only\nbudget: {maxIterations: 1, maxDurationMinutes: 5, timeoutSeconds: 180}'
  printf -- "---\nid: pb-chat\ntrigger: {kind: manual}\n$RT\n---\nReply to the chat in one short line. Do not run tools or edit files.\n" > "$W/checkout/bots/pb-chat/BOT.md"
  printf -- "---\nid: pb-release\ntrigger: {kind: manual}\n$RT\n---\nYou are a test bot. Do not run tools or edit files. Reply with exactly this one line and nothing else:\n[NEEDS-DECISION] Ship the release notes now or wait for review?\n" > "$W/checkout/bots/pb-release/BOT.md"
else
  printf -- '---\nid: pb-chat\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAnswer the chat.\n' > "$W/checkout/bots/pb-chat/BOT.md"
  printf -- '---\nid: pb-release\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nPrepare the release notes.\nSTUB:decide=Ship the release notes now or wait for review?\nSTUB:option=ship now\nSTUB:option=wait for review\n' > "$W/checkout/bots/pb-release/BOT.md"
fi
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second shell can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the
# screen, both in this world. The external variant keeps HOME and PATH, where pi and its login live.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
for b in pb-chat pb-release; do "$W/pbots" enable "$b" >/dev/null 2>&1; done; echo "exit=$?"
# 2. Turn 1: open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
"$W/pui" --bell
# 3. Turn 4: while the screen is open, run this in a second shell, with W set to the world path
#    step 1 printed. The screen needs one poll, up to ten seconds, to show what the ask parks.
#    "$W/pbots" chat pb-release --message "Ask a question."; echo "exit=$?"
# 4. Read what the scenario changed: the chat turn and the open item.
"$W/pbots" chat pb-chat --transcript --json; echo "exit=$?"
"$W/pbots" inbox; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W"
```

### Turn 1 -- the launch frame names the title `bots`

- Action: launch with `"$W/pui" --bell` at 80 columns by 24 rows and look at the terminal title before and after the first read lands.
- Expected: the title reads `bots` from the first frame, written before the first read lands, and it stays `bots` while nothing waits on an answer.
- Expected: once the first status read has landed the screen holds two bots and remembers none, so the read chooses `pb-chat` for the page, the first bot in its order. While the transcript read is out the page shows the loading block, `pb-chat · 2 bots ready` with `Loading the conversation.` under it; once that read lands the conversation is empty, so the page opens on the start header: the name `bots`, the key rows `/`, `/bots`, `Ctrl+N`, `Ctrl+T` and `Ctrl+D`, and the line `pb-chat has no conversation yet. Write a message to start one.`, and the input stands between two rules at the foot with a bare `❯`, and two quiet footer lines stand under it.
- Expected: `pb-chat` is the bot the send of Turn 2 talks to, because the page already shows it with the composer holding the keys.

### Turn 2 -- a finished send names the bot and done for five seconds

- Action: type `hello`, press `Enter`, and watch the first quiet footer line under the input from the moment the reply lands.
- Expected: the reply lands under the sent line, `stub done` on the stub variant and the model's one line on the external one, and the footer line reads `✓ pb-chat done`, drawn from the mark for a done run, the bot's name and the outcome word, in place of the repository folder, branch and bot name it usually names.
- Expected: the line stands for about five seconds, then gives its usual words back. A second look minutes later still finds those usual words, never the finish line.

### Turn 3 -- a copy's toast stands on the footer line for three seconds

- Action: double-click one word of the reply, `done` on the stub variant, so the double-click selects the word and the release copies it, then look at the footer line at once.
- Expected: the toast stands on the first quiet footer line under the input, in place of its usual words, and reads `Copied <n> characters with <tool>`, `Copied 4 characters with pbcopy` for `done` on macOS, where the count is the selected word's characters and the tool is the one that took the copy. The words are `Copied <n> characters with <tool>`, so a copy another tool took names that tool in the tool's place.
- Expected: the toast stands for about three seconds, then gives the line its usual words back. The composer, the transcript and the checkout are unchanged, so a copy is screen news alone.

### Turn 4 -- the ask raises the count, the title and one bell

- Action: keep the screen open on the bot page, and run the line of step 3 in a second shell in another window or pane, with `W` set to the world path step 1 printed. Keep that shell in front until the notification shows. Read the second shell's output, then wait one poll, up to ten seconds, and look at the screen.
- Expected: the second shell's last stderr line reads `bots: answer it with: bots answer <item id> <text>`, naming the parked item's own id, and the line prints `exit=5`, the code for a run parked on a decision.
- Expected: the first quiet footer line carries the cue `? pb-release needs you · /bots or Option+N` at its right edge, beside the repository folder, branch and `pb-chat` it usually names. Option on macOS, Alt elsewhere. The shown bot, the draft and the scroll do not move, because another bot's question never takes the page.
- Expected: with `Alt+S` (`Option+S` on macOS) the bots list opens in the place of the input with the page above it. Its title row reads `Bots (2)` with `? 1 needs you` at the right edge, the keys line under it, then a blank row, the search row `>` and another blank row, and under those the bot rows stand flat: the parked bot first on its needs-you mark `?` with the words `Needs you · Ship the release notes now or wait for review?` beside its name, cut with an ellipsis where the width runs out, and its age at the right end. No group heading stands over any row. `Esc` closes the list and gives the page back unchanged. The page itself draws no row of open bots and no count of them.
- Expected: the terminal title reads `! 1 waiting - bots`, the waiting count and the brand the title carries while anything waits.
- Expected: `--bell` posts exactly one notification named `bots: pb-release asks: Ship the release notes now or wait for review?` on iTerm2, WezTerm, Ghostty or Kitty. Inside tmux the wrapped notification goes out and the plain bell rings with it. It rings nothing more on later polls at the same count. On any other terminal the plain bell rings once instead. A screen that is piped or never notified gets the bell alone. A second poll at one open item rings nothing, because the bell answers an item no earlier notice named, not a count.

### Turn 5 -- Ctrl+C once draws the exit hint

- Action: with the composer empty, press `Esc` if the composer is typing, because `Ctrl+C` while typing only stops typing, so the input's row reads a bare `❯` at rest. Then press `Ctrl+C` once and look at the first quiet footer line under the input.
- Expected: the footer line reads `Second Ctrl+C quits`, the hint that names the second press before the first one does anything, and the screen stays open.
- Expected: the hint stands for one to two seconds, counted from the tick before the press, then the line gives its usual words back. A `Ctrl+C` pressed after the hint has gone arms it again rather than leaving.

### Turn 6 -- exit puts the old title back

- Action: press `Ctrl+D` twice, the second press inside the two seconds the hint stands, then look at the terminal title the shell hands back, and run the two reads of step 4 in the first shell.
- Expected: the first `Ctrl+D` draws `Second Ctrl+D quits` on the first quiet footer line, and the second closes the screen with the shell prompt back.
- Expected: the title is the one the terminal held before the screen pushed `bots` on, because the guard saved the title on entry and pops it back on leaving, however the screen leaves.
- Expected: `"$W/pbots" chat pb-chat --transcript --json` holds the sent `hello`, its reply (`stub done` on the stub variant) and `exit=0`, and `"$W/pbots" inbox` lists one open item for `pb-release` carrying the question `Ship the release notes now or wait for review?` with `exit=0`.

### Expected

- The title reads `bots` on the launch frame and `! 1 waiting - bots` once one item waits.
- `✓ pb-chat done` on the first quiet footer line under the input for about five seconds after the reply lands.
- `Copied <n> characters with <tool>` on that line for about three seconds after the release, `Copied 4 characters with pbcopy` for `done` on macOS.
- The ask exits 5 with `bots: answer it with: bots answer <item id> <text>` on stderr.
- The footer line's cue `? pb-release needs you · /bots or Option+N`, Option on macOS and Alt elsewhere, and the bots list's title row `Bots (2)` with `? 1 needs you` at its right edge counting the parked item, with no row of open bots on the page, and the title `! 1 waiting - bots`, all within one poll of the ask.
- One `bots: pb-release asks: Ship the release notes now or wait for review?` notification under `--bell` on iTerm2, WezTerm, Ghostty or Kitty. Inside tmux the plain bell rings with the wrapped notification. Any other terminal gets one plain bell. Nothing repeats on a second read at the same count.
- `Second Ctrl+C quits` alone on the footer line for one to two seconds after the first press.
- The second `Ctrl+D` closes the screen, the old title is back, and the transcript and inbox reads hold the two turns and the open item.

### Evidence

Copy the launch frame with its title reading `bots`. Copy the footer line with `✓ pb-chat done` and again after the five seconds with its usual words back. Copy the line with the toast and note the copied count against the word selected. Keep the second shell's full output with `exit=5`. Copy the frame with the footer line's waiting cue, the bots list's title row `Bots (2)` with `? 1 needs you` and the title `! 1 waiting - bots`, and name the notification or bell the terminal took. Copy the line with `Second Ctrl+C quits`, the shell prompt after the two `Ctrl+D` presses with the restored title, and both closing reads with their exits.

### Pass / Fail

- **Pass**: every named line draws in its turn, holds its own window and then gives way, the ask exits 5, the bell answers the new item once and never again for it, and the old title is back after exit.
- **Fail**: a line is missing, draws the wrong words, or outlasts its window; the bell rings again at the same count; the ask exits other than 5; or the screen's title survives its own exit.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, when the release binary fails to build, or for the external variant when `pi` is missing or not logged in to opencode-go, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Read the crate table in the 020 terminal UX build spec before running any turn.
2. The finish line never draws: the send's run never reached a done read. Read the transcript read first; if the reply is there, read `finished_parts` in `status_line.rs` and the five-second window `FINISHED_MS` in `state/status.rs`.
3. The footer line's cue names the shown bot or counts it: the cue names only the other bots that wait, each once, and never moves the page or the draft. Read `waiting_other_bots` and `footer_place_line` in `footer_keys.rs`.
4. The title stays `bots` after the ask: the title is rewritten only when the open count changed, so the inbox read may not have landed yet. Wait one more poll, then read `retitle` in `app.rs`.
5. No bell and no notification: `--bell` was not on the launch line, or the count never rose through a read while the screen watched. Launch with `"$W/pui" --bell` and send the ask while the screen is open, not before it.
6. The plain bell rings instead of a notification: the terminal is not iTerm2, WezTerm, Ghostty or Kitty and the screen is not inside tmux, so the bell is the documented fallback. Read the `TERM_PROGRAM` allow-list in `notify_osc.rs` and the `--bell` row of the crate README.
7. The screen opens on the too-small line — the full `Too small <cols>x<rows> · needs 24x8 · Ctrl+D Exit` while it fits the width, else `Too small · Ctrl+D Exit`, else `Ctrl+D Exit` alone: the terminal is under 24 columns or 8 rows. Resize and relaunch.
8. The ask exits 4 with `bot-unknown`: the `pb-release` bot was not written or not committed. Rerun step 1 and check the two `BOT.md` files before the commit line runs.
9. The second `Ctrl+D` leaves the screen open: the two presses were more than two seconds apart, so the hint had gone and the press armed it again. Press again inside the window.
10. No bell and no notification although the count rose: the screen's window had the focus when the read landed, and a terminal that reports focus is not rung while the operator looks at the screen. Send the ask again from a second shell kept in front, or read `ring` in `app.rs`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/status-signals-and-bell.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/components/status_line.rs` | The transient line's priority: the exit hint, the toast, the failure, the flag, then the finished line, which a conversation draws on its first footer line |
| `.skilled/skills/system-skilled-bots/app/src/state/status.rs` | The five-second and three-second windows and the open count the title reads |
| `.skilled/skills/system-skilled-bots/app/src/state/context.rs` | The two-second window and the exit hint's words |
| `.skilled/skills/system-skilled-bots/app/src/app.rs` | `title_text`, the title writes on launch and on a count change, and `ring_on_new`, the new-item rule the bell answers |
| `.skilled/skills/system-skilled-bots/app/src/notify_osc.rs` | The terminal allow-list, the Kitty notification form, the tmux wrap and the plain-bell fallback |
| `.skilled/skills/system-skilled-bots/app/src/terminal.rs` | The `Title` mode saved on entry and popped on exit |
| `.skilled/skills/system-skilled-bots/app/src/components/footer_keys.rs` | `page_footer` and `footer_place_line`: the two quiet lines under the input, where a conversation draws the exit hint, the toast, the failure and the finished line, and the cue for another bot's question |
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | `list_title_line` and `list_keys_line`: the bots list's title row with its waiting count and its key row |
| `.skilled/skills/system-skilled-bots/app/src/clipboard.rs` | The copy toast's words and the tool list they name |
| `.skilled/skills/system-skilled-bots/app/README.md` | The title sentence, the `--bell` flag row and the footer line a conversation draws instead of a status bar |
| `.skilled/bin/bots.cjs` | The chat send that drains a queued run and exits 5 on a parked decision |
| `.skilled/skills/system-skilled-bots/backend/lib/run-context.ts` | The exit code table with 5 for `awaiting-decision` |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-070
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/status-signals-and-bell.md`
