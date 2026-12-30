---
title: "BOT-060 -- The welcome block, the first run page and the bot last chatted with"
description: "This scenario proves that a repository with no bot draws the first-run check page titled `Your AI teammate` with `No bot in this repository yet.`, that a second visit with two enabled bots and no recorded last bot opens on the first bot's page with the composer taking the keys and the list closed, that the operator opens the list with `Tab`, picks the second bot with `Down` and opens its page with `Enter`, and that after a chat with the chosen bot the screen opens on the bot last chatted with."
version: 1.0.20.0
---

# BOT-060 -- The welcome block, the first run page and the bot last chatted with

This document is the execution contract for `BOT-060`. It names the verbs, the records and the requirement it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and makes a throwaway world whose checkout holds a config and no bot. The first visit opens the first-run check page for a repository with no bot, and no tab row draws because no row draws the open bots. The operator leaves the screen, adds two bots of one shape, commits them and enables both, and opens the screen again: a bot is chosen at start-up, the first the list orders first, and the composer takes the keys with the list closed. The operator opens the list with `Tab`, steps it to the second bot with `Down` and opens its page with `Enter`, then sends `hi`. The stub executor answers `stub done`. The third visit opens on the bot last chatted with, with its conversation drawn and no list open. The operator then reads the conversation from the CLI.

A separate visit uses `--skilled-tree /nonexistent-tree`. Its failed status read must appear on the page instead of the no-bot welcome.

### Why This Matters

The empty state is the first screen a new operator sees, so a wrong greeting is the first thing they read. The empty page has to say there is no bot and show how far setup got rather than an empty list. The first choice matters because a repository with several bots and no last one opens on the first bot the list orders first, with the start header naming that bot, so the operator sees who a message would reach before typing, and the list is one key away to pick another. The last-bot record is what makes reopening the screen a return to a conversation instead of a restart, so a screen that opens on the wrong bot breaks the one piece of memory the operator can check by hand.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the first run check page for a repository with no bot, the start-up choice with two enabled bots and no recorded last bot, the bots list opening in the place of the input to pick another bot, and the reopening on the bot last chatted with.
- Real user request: `Show me what the screen says before any bot exists, and that it remembers the bot I talked to last.`
- Prompt: `Show me what the screen says before any bot exists, and that it remembers the bot I talked to last.`
- Expected execution process: build the release binary, open the screen on a world with no bot, read the first-run check page, leave, add two bots and commit and enable them, reopen the screen, open the list with `Tab`, show `pb-two` with one press of `Down` and open its page with `Enter`, type `hi` and send it, leave, open the screen a third time, then read the conversation with the CLI.
- Expected signals: the first visit draws the first-run check page: the title `Your AI teammate`, the sentence `No bot in this repository yet.`, the check lines `bots CLI answered the status read`, `status index built` and `bot none installed`, and the setup line `bots setup sets up this repository and its first bot.`; no tab row draws. The second visit opens on `pb-chat`'s page with the composer taking the keys and the list closed; `Tab` opens the list, `Down` picks `pb-two` and opens no tab, `Enter` opens its page; the reply `stub done` lands and the third visit opens on `pb-two` with the conversation drawn.
- Desired user-visible outcome: the operator sees an empty state that says what is missing and what closes it, and comes back to the conversation they left, on the bot they last talked to.
- Pass/fail: PASS if the first visit draws the first-run check page with its title, checks and setup line, the second visit opens on `pb-chat`'s page with the list closed, `Tab` opens the list, `Down` picks `pb-two` and `Enter` opens its page, the reply lands, and the third visit opens on `pb-two`. FAIL if the page greets a bot that does not exist, the page drops its title or its setup line, a tab row or a key legend status bar draws on the page, the chosen bot is not the last one chatted with, or the conversation is missing on the third visit.
- Additional pass rule: PASS if the failed status error appears on the page, it does not stay on `Loading`, and it does not say `No bots in this repository yet.`

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me what the screen says before any bot exists, and that it remembers the bot I talked to last.`

> **A real terminal.** Open it at 120 columns by 30 rows. An empty page needs that room for its words. The conversation is the whole terminal at every width, and the bots list opens in the place of the input only by `Tab`, `Alt+S` (`Option+S` on macOS) or `/bots`. A repository with no bot draws the first-run page at every width. Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **One stub reply.** The stub executor at `.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor` answers every chat send with the one-line reply `stub done`, so the reply's text is fixed whatever the clock.

### Commands

Run from the repository root in a POSIX shell. One block, nine checks; each `pui` line opens the live screen and holds the turns its comment names.

```bash
# 1. Build the binary once, then a throwaway world with a config and no bot.
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/app/target/release/bots-ui"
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
# On that screen, read the page's error line, then press Ctrl+D twice to leave.
# 3. Turn 1: open the screen on the repository with no bot. The page holds the first-run check page.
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
# 5. Turn 4: open the screen again. The start-up choice picks a bot and the list starts closed.
#    Press Tab and Down once for turn 5 to open the list and pick pb-two, press Enter to open
#    its page, type hi and press Enter to send it for turn 6, and press Ctrl+D twice to leave.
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
- Expected: the page shows the status error line printed above as `expected status error`, not `No bots in this repository yet.`, and no `Loading` line remains. `Ctrl+D` twice leaves and the UI command exits 0.

### Turn 1 -- the first-run check page with no bot

- Expected: the page draws the first-run check page from its first row: the title `Your AI teammate`, the sentence `No bot in this repository yet.`, the check lines `bots CLI answered the status read` and `status index built` drawn with the done mark, the check line `bot none installed` drawn with the scheduled mark, the nested command `/bots:create to write the first one` under it, and the setup line `bots setup sets up this repository and its first bot.` No `type + Enter` line draws, and no tab row draws because no row draws the open bots.

### Turn 2 -- the page keeps its setup line at every height

- Action: resize the terminal to 16 rows and back to 30, read the page at both heights, then press `Ctrl+D` twice.
- Expected: at both heights the first-run check page keeps the setup line `bots setup sets up this repository and its first bot.`
- Expected: `Ctrl+D` twice leaves. The first press draws `Second Ctrl+D quits` on the last row, where the page draws its one footer line while no bot is chosen.

### Turn 3 -- two bots of one shape, committed and enabled

- Expected: each `pbots enable` line prints `exit=0`, and the quiet commit prints nothing.

### Turn 4 -- the start-up choice picks a bot and the list starts closed

- Expected: once the first status read lands, a bot is chosen at start-up, the first the list orders first, `pb-chat`. While the transcript read is out the page shows the loading block, `pb-chat · 2 bots ready` with `Loading the conversation.` under it. Once that read lands the conversation is empty, so the page opens on the start header: the name `bots`, the key rows `/`, `/bots`, `Ctrl+N`, `Ctrl+T` and `Ctrl+D`, and the line `pb-chat has no conversation yet. Write a message to start one.`. The composer takes the keys, its row reading a bare `❯` between its two rules. The list starts closed, and no tab row draws anywhere because no row draws the open bots.

### Turn 5 -- the list picks pb-two and Enter opens its page

- Expected: `Tab` opens the bots list in the place of the input, with the page still above it: its title row reads `Bots (2)`, the keys line under it reads `type to search · ↑↓ move · Enter open · / actions · Esc close`, then a blank row, the search row `>` and another blank row, and under those the bot rows stand flat, the pick standing on `pb-chat`, the shown bot.
- Expected: `Down` moves the pick to `pb-two`, while the page above the list stays on `pb-chat` until `Enter` opens the picked bot. The walk opens no tab, because no row draws the open bots.
- Expected: `Enter` opens `pb-two`'s page and closes the list. The page opens on the start header with the line `pb-two has no conversation yet. Write a message to start one.` once the transcript read lands, and the composer takes the keys, its row reading a bare `❯`.

### Turn 6 -- hi goes to pb-two and the reply lands

- Expected: the composer row reads a bare `❯` between its two rules. Typing `h` and `i` draws the draft `❯ hi` on the composer row. `Enter` sends: the working line stands as a fixed row above the input, with one blank row above it and one blank row between it and the input's top rule at 120 columns by 30 rows, its star moving and its words reading `Working…` followed by the facts in brackets, the time from the send's start first, and the composer is empty again. The page keeps no title row: the conversation is the whole terminal, so no tab name, no close mark and no message count draws above the transcript. When the send lands, the transcript read brings the conversation back: your turn, a head row that stands empty over ` ❯ hi`, then the reply, a head row that stands empty over ` ● stub done`, and the turn closes with its own quiet line `✻ Turn took <n>s (HH:MM)` under the reply.
- Expected: `Ctrl+D` twice leaves. The first press draws `Second Ctrl+D quits` on the page's first footer line under the input.

### Turn 7 -- the screen reopens on the bot last chatted with

- Expected: the screen opens on `pb-two`'s page as the whole terminal, with no list open, and the composer takes the keys at start-up, so its row reads a bare `❯`. Once the transcript read lands, the transcript draws the conversation from the first row: a blank row, then `hi` under a head row that stands empty, opening on the prompt mark as ` ❯ hi`, then `stub done` under a head row that stands empty, opening on the round reply mark as ` ● stub done`, with the turn's closing line `✻ Turn took <n>s (HH:MM)` under the reply. No day line draws, because the page holds only today. No page name, no tab row and no status bar draw. No start header draws, because the conversation holds turns. The chosen bot is `pb-two`, the one the send recorded as the last chatted with.
- Expected: `Ctrl+D` twice leaves.

### Turn 8 -- the CLI reads the conversation the screen wrote

- Expected: the JSON object names `conversationId` `pb-two` and holds two messages, the human turn `hi` and the bot reply `stub done`, with `exit=0`.

### Expected

- The failed-tree UI prints `failed-read ui exit=0`, shows the same status error on the page, and never shows `Loading` or `No bots in this repository yet.`
- The first run page: `Your AI teammate`, `No bot in this repository yet.`, the three check lines with `bot none installed` drawn scheduled, the nested `/bots:create to write the first one`, and the setup line.
- `exit=0` from both enables on turn 3.
- The second visit opens on `pb-chat`'s page with the composer taking the keys and the list closed.
- `Tab` opens the list in the place of the input, `Down` moves the pick to `pb-two` while the page above stays on `pb-chat`, and the walk opens no tab because no row draws the open bots. `Enter` opens `pb-two`'s page and closes the list.
- The working line, then `hi` opening on the prompt mark as ` ❯ hi` and `stub done` opening on the round reply mark as ` ● stub done` on the `pb-two` page.
- The third visit opens on `pb-two`'s page, names `pb-two` on the footer's place line, draws the conversation, and opens no bot list.
- The CLI transcript read names `pb-two` and holds `hi` and `stub done`.

### Evidence

The failed-read expected error line, the page with its error line and the failed-tree UI exit, then the normal screen visits, the enable lines and exits, the last visit's transcript, and the JSON transcript read with its exit.

The three screen visits with their turns read off the screen, both enable lines with their exits, the third visit's transcript, and the JSON transcript read with its exit. Every quoted line is checked in `.skilled/skills/system-skilled-bots/app/src/components/welcome.rs` and `.skilled/skills/system-skilled-bots/app/src/components/first_run.rs` and in the files the anchors table names.

### Pass / Fail

- **Pass**: the first run page draws its title, checks and setup line, the second visit opens on `pb-chat`'s page with the list closed, `Tab` opens the list, `Down` picks `pb-two` and `Enter` opens its page, the reply lands, and the third visit opens on `pb-two` with the conversation drawn.
- **Fail**: the welcome greets a bot that does not exist, the page drops its title or its setup line, a tab row or a key legend status bar draws on the page, the third visit opens on the list, the chosen bot on the third visit is not the one the send recorded, or the conversation read holds no turns.
- **Failed-read pass**: the page shows the status error, does not stay on `Loading`, and does not claim that no bots exist.
- **Skip**: only when no interactive terminal is available to run the live screen, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Check that the checkout holds `.skilled/skills/system-skilled-bots/app/`.
2. The first visit's page reads `No bot chosen.` or names a bot: a bot folder or a stale status read leaked into the world. Read the first-run form in `first_run.rs` and rebuild the world fresh.
3. The page keeps drawing `Loading…`: the first status read never landed. Leave the screen, run `pbots status --json` by hand and read its refusal.
4. The page's title or setup line is missing: the first run body changed. Read `first_run.rs` and restore the title row and the line the page keeps at every height.
5. No bot is chosen on the second visit, or the list opens at start-up: the start-up choice is broken. Read `chat_first_choice` in `update/chat.rs` and its `start_on_chat` branch.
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
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/components/welcome.rs` | The welcome block's forms, its key lines, the folded line and the text a refusal or a failed read draws |
| `.skilled/skills/system-skilled-bots/app/src/update/mod.rs` | Stores the initial status error for the page to read |
| `.skilled/skills/system-skilled-bots/app/src/cli/parse.rs` | Composes the status failure line from the command exit and stderr |
| `.skilled/skills/system-skilled-bots/app/src/components/first_run.rs` | The first run page's title, checks, nested command and setup line |
| `.skilled/skills/system-skilled-bots/app/src/update/chat.rs` | The start-up choice and the send |
| `.skilled/skills/system-skilled-bots/app/src/state/chat.rs` | The bots the screen can talk to |
| `.skilled/skills/system-skilled-bots/app/src/state/context.rs` | The exit hint |
| `.skilled/skills/system-skilled-bots/app/src/keys/chat.rs` | The key rows the turns press: `Esc`, `Enter`, `h`, `i`, `Ctrl+D`; the list's `Tab` and `Down` are in `src/keys/shell.rs` |
| `.skilled/skills/system-skilled-bots/app/src/components/composer.rs` | The hints `Message <bot>` and `Answer <bot>` |
| `.skilled/skills/system-skilled-bots/app/src/components/working_line.rs` | The working line drawn as a fixed row above the input, with one blank row above it and one blank row below it from 24 rows on |
| `.skilled/skills/system-skilled-bots/app/src/components/turn.rs` | The head row of a turn, empty while the band and the mark name the speaker, and the mark each turn opens on |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor/codex-stub.cjs` | The stub reply `stub done` |

The welcome block's forms and its key lines are [SOURCE: .skilled/skills/system-skilled-bots/app/src/components/welcome.rs] (`heading`, `key_lines`). The first run page's plain lines and its kept setup command are [SOURCE: .skilled/skills/system-skilled-bots/app/src/components/first_run.rs] (`first_run_body`). The start-up choice is [SOURCE: .skilled/skills/system-skilled-bots/app/src/update/chat.rs] (`chat_first_choice`, `start_bot`).

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-060
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/startup-welcome-and-last-bot.md`
