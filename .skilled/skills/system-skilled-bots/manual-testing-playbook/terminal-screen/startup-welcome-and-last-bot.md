---
title: "BOT-060 -- The welcome block, the first run page and the bot last chatted with"
description: "This scenario proves that a repository with no bot draws the first-run check page titled `Your AI teammate` on the bot page with `No bot in this repository yet.` and an empty open-bot tab row, that a second visit with two enabled bots and no recorded last bot opens with no bot chosen and no tab until the operator picks one in the bots panel, and that after a chat with the chosen bot the screen opens on the bot last chatted with."
version: 1.0.11.1
---

# BOT-060 -- The welcome block, the first run page and the bot last chatted with

This document is the execution contract for `BOT-060`. It names the verbs, the records and the requirement it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and makes a throwaway world whose checkout holds a config and no bot. The first visit opens the bot page on the first-run check page for a repository with no bot, with the open-bot tab row empty because no bot is open. The operator leaves the screen, adds two bots of one shape, commits them and enables both, and opens the screen again: no bot is chosen and no bot list opens. The operator walks the bots panel to the second bot and sends `hi`. The stub executor answers `stub done`, and the open-bot tab row draws the `pb-two` tab that its page opened. The third visit opens on the bot last chatted with, with its tab and conversation drawn and no list open. The operator then reads the conversation from the CLI.

A separate visit uses `--skilled-tree /nonexistent-tree`. Its failed status read must appear on the bot page instead of the no-bot welcome.

### Why This Matters

The empty state is the first screen a new operator sees, so a wrong greeting is the first thing they read. The empty page has to say there is no bot and show how far setup got rather than an empty list. The silent first choice matters because a list that opens uninvited takes the keys before the operator has read anything, while a screen that talks to no bot at all is a dead end. The last-bot record is what makes reopening the screen a return to a conversation instead of a restart, so a screen that opens on the wrong bot breaks the one piece of memory the operator can check by hand.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the first run check page for a repository with no bot, the empty open-bot tab row, the no-bot choice with two enabled bots and no recorded last bot, the open-bot tabs that follow the bots, and the reopening on the bot last chatted with.
- Real user request: `Show me what the screen says before any bot exists, and that it remembers the bot I talked to last.`
- Prompt: `Show me what the screen says before any bot exists, and that it remembers the bot I talked to last.`
- Expected execution process: build the release binary, open the screen on a world with no bot, read the first-run check page on the bot page, leave, add two bots and commit and enable them, reopen the screen, press `Tab`, show `pb-two` with two presses of `Down` and give its page the keys with `Tab`, press `Enter`, type `hi` and send it, leave, open the screen a third time, then read the conversation with the CLI.
- Expected signals: the first visit draws the first-run check page on the bot page: the title `Your AI teammate`, the sentence `No bot in this repository yet.`, the check lines `bots CLI answered the status read`, `status index built` and `bot none installed`, and the setup line `bots setup sets up this repository and its first bot.`; the open-bot tab row stays empty because no bot is open. The second visit opens with `No bot chosen.` and draws no open-bot tab; the bots panel walk shows `pb-two` and opens no tab until its page takes the keys; the reply `stub done` lands and the third visit opens on the `pb-two` tab with the conversation drawn.
- Desired user-visible outcome: the operator sees an empty state that says what is missing and what closes it, and comes back to the conversation they left, on the bot they last talked to.
- Pass/fail: PASS if the first visit draws the first-run check page with its title, checks and setup line and the open-bot tab row stays empty, the second visit opens with no bot chosen, the bots panel shows `pb-two` and its tab opens, the reply lands, and the third visit opens on `pb-two`. FAIL if the page greets a bot that does not exist, the page drops its title or its setup line, a bot list opens uninvited, the chosen bot is not the last one chatted with, or the conversation is missing on the third visit.
- Additional pass rule: PASS if the failed status error appears on the bot page, it does not stay on `Loading`, and it does not say `No bots in this repository yet.`

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me what the screen says before any bot exists, and that it remembers the bot I talked to last.`

> **A real terminal.** Open it at 120 columns by 30 rows. An empty page needs that room for its words, and below 60 columns a repository with a bot opens on the bots list and `Tab` shows the page. A repository with no bot draws the page at every width. Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **One stub reply.** The stub executor at `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor` answers every chat send with the one-line reply `stub done`, so the reply's text is fixed whatever the clock.

### Commands

Run from the repository root in a POSIX shell. One block, nine checks; each `pui` line opens the live screen and holds the turns its comment names.

```bash
# 1. Build the binary once, then a throwaway world with a config and no bot.
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state" "$W/bin"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
penv() { env HOME="$W/acct" SKILLED_BOTS_STATE_ROOT="$W/state" PATH="$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$@"; }
pbots() { penv "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout"; }
pui() { penv TERM="${TERM:-xterm-256color}" "$UI" --repo "$W/checkout" --skilled-tree "$REPO_ROOT" "$@"; }
pui_missing_tree() { penv TERM="${TERM:-xterm-256color}" "$UI" --repo "$W/checkout" --skilled-tree /nonexistent-tree "$@"; }
# 2. Capture the first line of the failed status read, then open the UI with that missing tree.
STATUS_ERROR="$(penv "$NODE" /nonexistent-tree/.skilled/bin/bots.cjs status --json --repo "$W/checkout" 2>&1)"; STATUS_EXIT=$?
STATUS_LINE="$(printf '%s\n' "$STATUS_ERROR" | sed -n '1p' | sed 's/^bots: //')"
ERROR_LINE="bots: status --json exited $STATUS_EXIT: $STATUS_LINE"
printf 'expected status error: %s\n' "$ERROR_LINE"
pui_missing_tree; echo "failed-read ui exit=$?"
# On that screen, read the bot page's error line, then press Ctrl+D twice to leave.
# 3. Turn 1: open the screen on the repository with no bot. The bot page holds the first-run check page.
#    Read it, then press Ctrl+D twice to leave.
pui
# 4. Turn 3: add two bots of one shape, commit them and enable both.
mkdir -p "$W/checkout/bots/pb-chat" "$W/checkout/bots/pb-two"
printf -- '---\nid: pb-chat\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAnswer the chat.\n' > "$W/checkout/bots/pb-chat/BOT.md"
printf -- '---\nid: pb-two\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAnswer the chat.\n' > "$W/checkout/bots/pb-two/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "two chat bots"
pbots enable pb-chat >/dev/null 2>&1; echo "exit=$?"
pbots enable pb-two >/dev/null 2>&1; echo "exit=$?"
# 5. Turn 4: open the screen again. No bot is chosen and no bot list opens.
#    Press Tab for turn 5, press Down twice to show pb-two, press Tab, then press Enter, type hi
#    and press Enter to send it for turn 6, and press Ctrl+D twice to leave.
pui
# 6. Turn 7: open the screen a third time. The chosen bot is pb-two, the last one chatted with.
#    Read the conversation, then press Ctrl+D twice to leave.
pui
# 7. Turn 8: read the conversation the screen wrote.
pbots chat pb-two --transcript --json; echo "exit=$?"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui pui_missing_tree
```

### Turn 0 -- a failed status read reaches each pane

- Command: `bots-ui --repo "$W/checkout" --skilled-tree /nonexistent-tree`.
- Expected: the bot page shows the status error line printed above as `expected status error`, not `No bots in this repository yet.`, and no `Loading` line remains. `Ctrl+D` twice leaves and the UI command exits 0.

### Turn 1 -- the first-run check page with no bot

- Expected: the bot page draws the first-run check page from its first row: the title `Your AI teammate`, the sentence `No bot in this repository yet.`, the check lines `bots CLI answered the status read` and `status index built` drawn with the done mark, the check line `bot none installed` drawn with the scheduled mark, the nested command `/bots:create to write the first one` under it, and the setup line `bots setup sets up this repository and its first bot.` No `type + Enter` line draws and the open-bot tab row stays empty, because no bot is open.

### Turn 2 -- the page keeps its setup line at every height

- Action: resize the terminal to 16 rows and back to 30, read the page at both heights, then press `Ctrl+D` twice.
- Expected: at both heights the first-run check page keeps the setup line `bots setup sets up this repository and its first bot.`, and with no bot open the open-bot tab row draws no tab.
- Expected: `Ctrl+D` twice leaves. The first press draws `Second Ctrl+D quits` on the status bar.

### Turn 3 -- two bots of one shape, committed and enabled

- Expected: each `pbots enable` line prints `exit=0`, and the quiet commit prints nothing.

### Turn 4 -- no bot is chosen until the panel picks one

- Expected: once the first status read lands, the page draws `No bot chosen.` with `Press Tab and pick one in the bots list.` under it, and the open-bot tab row stays empty. No bot list popup opens, and the composer takes no keys until a bot is chosen from the bots panel.

### Turn 5 -- the bots panel shows pb-two and its page opens the tab

- Expected: the second visit opens with `No bot chosen.` and `Press Tab and pick one in the bots list.` under it, and no tab draws. After `Tab`, the bots panel holds the keys and no row is marked. `Down` shows `pb-chat` and another `Down` shows `pb-two`, and neither press opens a tab, because while the panel holds the keys the page is only its preview and the strip keeps the tabs already open. The next `Tab` gives the page the keys and opens the `pb-two` tab as the strip's only tab, in reverse video, and the welcome names `pb-two · 2 bots ready` with `No run yet` under it, the status bar reads `WRITE` with `Enter type` first, and the composer hint reads `❯ Enter to type`.

### Turn 6 -- hi goes to pb-two and the reply lands

- Expected: after `Enter`, the composer hint names `Message pb-two`. Typing `h` and `i` draws the draft `hi` on the composer row. `Enter` sends: the working line names `pb-two · working…` where the reply will sit, the composer draws no hint while the send is out, and the pane title stays the tab strip's one tab, which names `pb-two` and its close mark, with no message count and no working word. When the send lands, the transcript read brings the conversation back: your turn, a line with the clock time and `You` over `hi`, then the reply, a line with the clock time and `pb-two` over `stub done`. The pane title is still the one `pb-two` tab, now with the done mark `✓` before the name.
- Expected: `Ctrl+D` twice leaves. The first press draws `Second Ctrl+D quits` on the status bar.

### Turn 7 -- the screen reopens on the bot last chatted with

- Expected: the screen opens on Chat with no bot list, and the composer takes the keys at start-up, so its one row reads `❯   Message pb-two` and the status bar names `Enter Send to pb-two` and `Esc Leave`. Once the transcript read lands, the transcript draws the conversation, `hi` under `You` and `stub done` under `pb-two`, and the pane title on the chat pane's first row stays the tab strip's `pb-two` tab, which names the bot and its close mark, with no message count and no conversation title. No welcome block draws, because the conversation holds turns. The chosen bot is `pb-two`, the one the send recorded as the last chatted with.
- Expected: `Ctrl+D` twice leaves.

### Turn 8 -- the CLI reads the conversation the screen wrote

- Expected: the JSON object names `conversationId` `pb-two` and holds two messages, the human turn `hi` and the bot reply `stub done`, with `exit=0`.

### Expected

- The failed-tree UI prints `failed-read ui exit=0`, shows the same status error on the bot page, and never shows `Loading` or `No bots in this repository yet.`
- The first run page on the bot page: `Your AI teammate`, `No bot in this repository yet.`, the three check lines with `bot none installed` drawn scheduled, the nested `/bots:create to write the first one`, and the setup line.
- `exit=0` from both enables on turn 3.
- The second visit opens on `No bot chosen.` with no open tab, and the bots panel picks `pb-chat` then `pb-two`.
- The bots panel moving from no marked row to `pb-chat` then `pb-two`, with the page following each shown bot as the panel's preview and the open-bot tab row drawing no tab for a bot the walk passes over.
- The working line, then `hi` under `You` and `stub done` under `pb-two` on the `pb-two` page.
- The third visit opens the `pb-two` tab in reverse video, names `pb-two` in the composer hint, draws the conversation, and opens no bot list.
- The CLI transcript read names `pb-two` and holds `hi` and `stub done`.

### Evidence

The failed-read expected error line, the bot page with its error line and the failed-tree UI exit, then the normal screen visits, the enable lines and exits, the last visit's pane title and transcript, and the JSON transcript read with its exit.

The three screen visits with their turns read off the screen, both enable lines with their exits, the third visit's pane title and transcript, and the JSON transcript read with its exit. Every quoted line is checked in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/welcome.rs` and `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/first_run.rs` and in the files the anchors table names.

### Pass / Fail

- **Pass**: the first run page draws its title, checks and setup line with an empty open-bot tab row, the second visit opens with no bot chosen, the bots panel shows `pb-two` and its tab opens, the reply lands, and the third visit opens on the `pb-two` tab with the conversation drawn.
- **Fail**: the welcome greets a bot that does not exist, the page drops its title or its setup line, a bot list opens uninvited on the second or third visit, the chosen bot on the third visit is not the one the send recorded, or the conversation read holds no turns.
- **Failed-read pass**: the bot page shows the status error, does not stay on `Loading`, and does not claim that no bots exist.
- **Skip**: only when no interactive terminal is available to run the live screen, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Check that the checkout holds `.skilled/skills/system-skilled-bots/runtime/bots-tui/`.
2. The first visit's page reads `No bot chosen.` or names a bot: a bot folder or a stale status read leaked into the world. Read the first-run form in `first_run.rs` and rebuild the world fresh.
3. The bot page keeps drawing `Loading…`: the first status read never landed. Leave the screen, run `pbots status --json` by hand and read its refusal.
4. The page's title or setup line is missing: the first run body changed. Read `first_run.rs` and restore the title row and the line the page keeps at every height.
5. A bot list opens on the second visit: the start-up choice is broken. Read `chat_first_choice` in `update/chat.rs` and its `start_on_chat` branch.
6. The third visit opens `pb-chat`: the send did not record the last bot, or the record does not read. Read the send's record call in the CLI's chat verb and the checkout scope of `pbots status --json`.
7. The working line never becomes a reply: the stub executor is not on PATH. Read the `penv` PATH line and check the stub folder holds the `codex` stand-in.
8. The transcript read prints no messages: the screen sent to another conversation id. Read the conversation the send names in the CLI and compare it with the read's id.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/startup-welcome-and-last-bot.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/welcome.rs` | The welcome block's forms, its key lines, the folded line and the text a refusal or a failed read draws |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs` | Stores the initial status error for the page to read |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/parse.rs` | Composes the status failure line from the command exit and stderr |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/first_run.rs` | The first run page's title, checks, nested command and setup line |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs` | The start-up choice and the send |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/chat.rs` | The bots the screen can talk to |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/context.rs` | The exit hint |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs` | The key rows the turns press: `Esc`, `Enter`, `h`, `i`, `Ctrl+D`; the panel's `Tab` and `Down` are in `src/keys/shell.rs` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | The hints `Enter to type` and `Message <bot>`, and no hint while a send is out |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs` | The working line drawn where the reply will sit |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs` | The head line of a turn, with its clock time and speaker, and the words under it |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor/codex-stub.cjs` | The stub reply `stub done` |

The welcome block's forms and its key lines are [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/welcome.rs] (`heading`, `key_lines`). The first run page's plain lines and its kept setup command are [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/first_run.rs] (`first_run_body`). The start-up choice is [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs] (`chat_first_choice`, `start_bot`).

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-060
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/startup-welcome-and-last-bot.md`
