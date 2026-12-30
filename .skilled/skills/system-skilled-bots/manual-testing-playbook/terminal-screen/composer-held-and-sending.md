---
title: "BOT-062 -- A send out draws the working line and a refusal holds the composer"
description: "This scenario proves that a send out draws the working line with its star and its elapsed count while the composer stays empty and a second Enter sends nothing, that the reply lands when the stand-in executor answers after eight seconds, and that a bot dropped from the checkout while the screen is open refuses the next send, keeps the draft, draws the refusal in the transcript and then on the notice row with its next step, and holds the composer at rest with `Enter` unbound."
version: 1.0.18.0
---

# BOT-062 -- A send out draws the working line and a refusal holds the composer

This document is the execution contract for `BOT-062`. It names the keys, the drawn rows and the composer states it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator sends one line to a chat bot whose stand-in executor waits eight seconds before it answers. While the send is out the sent line stands in the transcript with `sending…` at its right end, the working line steps a star a quarter second at a time and counts the seconds since the send, the composer stays empty, and a second Enter sends nothing. When the answer lands the working line goes away and one quiet line closes the turn in the talk under the reply, the composer offers the line again, and a read of the throwaway state root holds both turns. The operator then drops the bot from the checkout in a second shell while the screen stays open and sends again: the runtime refuses the send as `bot-unknown`, the transcript and then the notice row draw the refusal and the next step, the draft is kept, and once the composer is at rest it draws the refusal in place of the draft and `Enter` is unbound.

### Why This Matters

A send that takes seconds is the one moment a chat screen can invite a mistake: a second Enter on an empty draft must not send a line, and a transcript that hides the wait reads as a dead screen. The working line answers both by standing directly above the input, counting the cost of the wait, and `Ctrl+C Stop` asks whether the run at work must stop, the way to end it. The held side matters because a refusal no typed line can fix must not leave an operator typing into a row that cannot send: the words in the composer's place, the sentence on the notice row and the next step under it all have to come from the refusal itself, and Enter has to stand down until the hold is lifted.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the working line, the silent composer and the dead second Enter while a send is out, the reply that lands, and the words, the notice sentence, the next step and the unbound Enter row a held composer's refusal carries.
- Real user request: `Send my bot a slow question and show me it is working while it waits, then show me what the composer does once the bot is gone.`
- Prompt: `Send my bot a slow question and show me it is working while it waits, then show me what the composer does once the bot is gone.`
- Expected execution process: build the world with a stand-in executor that answers after eight seconds, open the screen, send `slow one`, watch the working line and the composer while the send is out, wait for the reply, drop the bot from the checkout in a second shell while the screen stays open, send again, then leave typing.
- Expected signals: the working line draws a star frame and `Working…` with the elapsed seconds in brackets, with one blank row above it and one blank row below it at 100 columns by 30 rows, while the sent line carries `sending…` at its right end and the composer's row stands bare on its prompt `❯` and a second Enter sends nothing, the reply `done after a pause` lands after about eight seconds, and the stored conversation holds both turns. After the drop the refused send keeps the draft and the refused line stands in the transcript over `× bots: bot-unknown: pb-chat` with `back in the input · Enter sends it again` at its right edge. The next poll's read is refused with the notice row reading `× pb-chat is not a bot in this repository. · Ctrl+P refresh` over `Pick another bot in the bots list, or run /bots:create.`, and an Enter then reads `× Not sent: the last read failed · Ctrl+P refresh`. At rest the notice row after `r` reads `× pb-chat is not a bot in this repository. · r retry` while the composer reads `❯ bot-unknown: pb-chat` and `Enter` does nothing.
- Desired user-visible outcome: the operator sees the wait counted at the foot of the page, sees the composer stand down while it waits, and sees a refused send keep the draft and say what to do next.
- Pass/fail: PASS if the working line counts the send out while the composer stays empty and a second Enter sends nothing, the reply lands, and the dropped bot's send is refused with the notice sentence, the next step, the kept draft and the held composer at rest. FAIL if the working line does not count, a second Enter sends a line, the reply never lands, the refused send drops the draft or appends a turn, or `Enter` still sends while the composer is held.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Send my bot a slow question and show me it is working while it waits, then show me what the composer does once the bot is gone.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **Executor stand-in.** This scenario writes its own executor at `$W/bin/codex`, ahead of the shipped stub on PATH, because the shipped stub answers at once and the scenario needs a send that stays out. The stand-in answers `--version`, reads the prompt from stdin and discards it, waits eight seconds and prints `$W/reply.md`, so no model is called.

> **Two shells.** Turns 1 to 6 run in one `pui` session and turn 7 leaves it and reads the state root. Turn 5 drops the bot from a second shell while the screen stays open: step 1 echoes the world path, and the second shell sets `W` to it before running the drop line printed in turn 5.

### Commands

Run from the repository root in a POSIX shell. One block, seven turns: the block builds the binary once, opens the screen twice, and reads the conversation and the source between the two sessions. The second block removes the world.

```bash
# 1. Build the binary once, then a throwaway world with one chat bot.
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
printf -- '---\nid: pb-chat\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAnswer the chat.\n' > "$W/checkout/bots/pb-chat/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "chat bot"
penv() { env HOME="$W/acct" SKILLED_BOTS_STATE_ROOT="$W/state" PATH="$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$@"; }
pbots() { penv "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout"; }
pui() { penv TERM="${TERM:-xterm-256color}" "$UI" --repo "$W/checkout" --skilled-tree "$REPO_ROOT" "$@"; }
pbots enable pb-chat >/dev/null 2>&1; echo "exit=$?"
# 2. Write the stand-in reply the chat send answers with: it waits eight seconds, then prints.
printf 'done after a pause\n' > "$W/reply.md"
printf '#!/bin/sh\nif [ "$1" = "--version" ]; then echo "codex-cli 0.0.0-standin"; exit 0; fi\ncat >/dev/null\nsleep 8\ncat "%s/reply.md"\n' "$W" > "$W/bin/codex" && chmod +x "$W/bin/codex"
# 3. Open the screen. Do turns 1 to 6 in it, then press Ctrl+D twice to leave.
pui
# 4. Turn 7: read the conversation the screen left in the throwaway state root. The drop took the bot
# out of the checkout, so the chat verb refuses its address and the stored file is the read.
CHAT="$W/state/local%2Fbots-playbook/conversations/pb-chat.jsonl"
grep -c '"role"' "$CHAT"; echo "exit=$?"
grep -o '"role":"[a-z]*","text":"[^"]*"' "$CHAT"; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- the composer takes the keys on the bot page

- Action: open the screen at 100 columns by 30 rows, so the notice row holds its whole sentence, and wait for the first status read to choose the bot.
- Expected: once the bot is chosen the composer holds the keys, and its one row stands bare on its prompt `❯` between two rules.
- Expected: while the first read is in flight the block above the transcript names the bot and its count, `pb-chat · 1 bot ready`, with `Loading the conversation.` under it. Once the read lands on an empty conversation the start header stands there instead: the name `bots`, the keys that matter and the line `pb-chat has no conversation yet. Write a message to start one.`

### Turn 2 -- the send goes out and the working line stands above the input

- Action: type `slow one` and press `Enter`.
- Expected: the draft leaves the composer and stands in the transcript opening on the prompt mark as ` ❯ slow one` with `sending…` at its right end, under a blank row. The working line stands as a fixed row above the input, reading ` ✻ Working… (0s)` with no clock in front, with one blank row above it and one blank row between it and the input's top rule at 100 columns by 30 rows. Once the page knows the run the line ends on `Ctrl+T steps`, and on `Ctrl+T shows them` once it has counted the run's steps, and `Ctrl+C Stop` asks whether the run at work must stop.
- Expected: no open-bot tab row draws above the transcript: a conversation draws no header line, no page name and no tab row, so the transcript opens on the first row.
- Expected: the start header clears for as long as the send is out, so it never covers the working line.

### Turn 3 -- the send is out: the star steps, the composer stays empty and Enter sends nothing

- Action: watch the working line, then press `Enter` a second time.
- Expected: the star steps through the frames `✻ ✽ ✶ ✢` one frame every 250 ms, and the words count the seconds the run has taken, `Working… (1s)`, then `Working… (2s)`, climbing while the stand-in sleeps.
- Expected: the composer stays empty: its row stands bare on its prompt `❯`, and no key legend bar draws under the input on a conversation.
- Expected: the second `Enter` sends nothing: the send stays out and the draft stays empty, because `Enter Queue` holds typed words only and an empty draft has none.

### Turn 4 -- the reply lands after about eight seconds

- Action: wait under the working line.
- Expected: after about eight seconds the working line goes away and one quiet line closes the turn in the talk under the reply, reading ` ✻ Turn took <n>s (HH:MM)` with the clock the run began at in brackets, and the count of steps inside the same brackets once the page has read them, as ` ✻ Turn took 8s (8 steps · 22:42)`. The operator's turn `slow one` stays above it under a head row that stands empty, opening on the prompt mark as ` ❯ slow one`, and the reply `done after a pause` stands under it below a head row that stands empty, opening on the round reply mark as ` ● done after a pause`. Each turn opens on its own mark.
- Expected: no open-bot tab row draws above the transcript once the reply lands either, and the composer offers the line again: its row stands bare on its prompt `❯`.

### Turn 5 -- the bot is dropped while the screen is open and the send is refused

- Action: in a second shell, set `W` to the world path step 1 printed and run `git -C "$W/checkout" rm -rq bots/pb-chat && git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -qm drop; echo "exit=$?"`. Back in the screen, type `are you there` and press `Enter`.
- Expected: the drop prints `exit=0`.
- Expected: the runtime refuses the send as `bot-unknown`, so no turn is stored and the draft is kept: the composer still reads `❯ are you there`. The transcript shows the refused line `are you there` and under it `× bots: bot-unknown: pb-chat` with `back in the input · Enter sends it again` at the right edge.
- Expected: within one poll, up to ten seconds, the read of the conversation is refused too. The notice row reads `× pb-chat is not a bot in this repository. · Ctrl+P refresh` and the row under it reads `Pick another bot in the bots list, or run /bots:create.` The transcript adds `Messages from the last successful read stay on screen.`
- Action: once the notice row stands, press `Enter` a second time.
- Expected: nothing is sent, because the screen could not read the conversation back. The notice row reads `× Not sent: the last read failed · Ctrl+P refresh` and the composer still reads `❯ are you there`. An `Enter` pressed before the notice row stands sends the line again and is refused the same way.

### Turn 6 -- at rest the composer is held and Enter is unbound

- Action: with the notice row standing, press `Esc`, then press `r` to read the conversation again. Before the refused read lands the composer is not held, and `r` would be a letter of the draft.
- Expected: the composer's row reads `❯ bot-unknown: pb-chat`, the refusal drawn in place of the draft.
- Expected: the read that `r` asks for is refused as `bot-unknown`, so the notice row says the refusal in words with the key that works at rest, `× pb-chat is not a bot in this repository. · r retry`, and the row under it reads `Pick another bot in the bots list, or run /bots:create.`
- Expected: no key legend bar draws on the page, and `Enter` does nothing, because the main `Enter` row binds only while the composer is not held. A held page takes no message, so `r` is a key here and not a letter.
- Expected: the tab keys bind only while more than one tab is open, and this world holds one bot, so no tab key does anything here. `PgUp` and `PgDn` still page the talk.
- Expected: `Tab` opens the bots list in the place of the input with the transcript above it, the way out the next step names, and `Tab` or `Esc` closes it and gives the keys back to the page.

### Turn 7 -- the conversation on disk holds both turns and no refused line

- Action: press `Ctrl+D`, read the hint, then press `Ctrl+D` again inside its two second window, and run the block's read of the stored conversation.
- Expected: the first `Ctrl+D` draws the exit hint on the first quiet footer line under the input and does not quit: `Second Ctrl+D quits`, or its unsent-draft form `Second Ctrl+D quits and drops the unsent draft to pb-chat` while the refused draft is kept.
- Expected: the stored conversation holds two messages, because the refused send appended nothing: the read prints `2` over `exit=0`, then the human entry `"role":"human","text":"slow one"` over the bot entry `"role":"bot","text":"done after a pause"`, over `exit=0`.

### Expected

- The working line counts the send out, its star stepping every 250 ms and its seconds climbing, while the composer stays empty and a second `Enter` sends nothing.
- The reply `done after a pause` lands after about eight seconds and the stored conversation holds both turns.
- After the drop, the refused send keeps `are you there` and the transcript shows the refused line over `× bots: bot-unknown: pb-chat` and `back in the input · Enter sends it again`. Within one poll the notice row reads `× pb-chat is not a bot in this repository. · Ctrl+P refresh` over `Pick another bot in the bots list, or run /bots:create.`, a second `Enter` reads `× Not sent: the last read failed · Ctrl+P refresh`, and at rest after `r` the row reads `× pb-chat is not a bot in this repository. · r retry` over the same step.
- At rest the composer reads `❯ bot-unknown: pb-chat` and `Enter` does nothing.

### Evidence

Copy the frame at five decisive moments: the working line with its star and elapsed count over the empty composer, the two turns after the reply lands, the refused send with the draft kept and the refused line in the transcript, the failed read's sentence with the step under it, and the held composer at rest with its notice row. Keep the build's `exit=0`, the drop's `exit=0` and the stored conversation's two messages, which the refused send did not grow.

### Pass / Fail

- **Pass**: the working line counts the send out while the composer stays empty and a second `Enter` sends nothing, the reply lands, the stored conversation holds both turns, the refused send keeps the draft and names itself in the transcript, the failed read draws the sentence and the next step, a second `Enter` after it reads `Not sent: the last read failed`, and the held composer at rest reads `❯ bot-unknown: pb-chat` with `Enter` doing nothing.
- **Fail**: the working line does not count, a second `Enter` sends a line, the reply never lands, the stored conversation misses a turn, the refused send drops the draft or stores a turn, or `Enter` still sends while the composer is held.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Confirm the crate stands at `.skilled/skills/system-skilled-bots/app` with its `Cargo.toml` before running any turn.
2. The screen opens on the no-bot welcome and stays there: the first status read failed or lists no bot. Read the status read the screen issues and confirm the checkout lists `pb-chat`.
3. The working line never draws: the send never went out. If the composer holds `slow one` over an empty second row, `Enter` came right behind the letters and was read as a paste, so press `Backspace` and `Enter`. Else read the send effect the screen issues and confirm the executor at `$W/bin/codex` is the one first on PATH.
4. The working line draws no elapsed count: the send's clock never started. Read the send's start time and the elapsed label the working line formats from it.
5. A second `Enter` sends a second line: the empty draft was not empty. Read the `Enter Queue` row in `.skilled/skills/system-skilled-bots/app/src/keys/chat.rs` and confirm it holds typed words only.
6. The reply never lands and the send stays out past the eight seconds: the stand-in never printed. Run `cat "$W/reply.md"` and confirm the reply file exists and the stand-in prints it.
7. The send after the drop is answered: the drop was not committed, so the checkout still defines the bot. Run `git -C "$W/checkout" log --oneline -1` and confirm the `drop` commit.
8. The composer at rest shows the draft instead of `bot-unknown: pb-chat`: the refused read had not landed when `Esc` was pressed. Wait one poll. If it stays, read `HELD_REASONS` and `chat_held` in `.skilled/skills/system-skilled-bots/app/src/state/chat.rs`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/composer-held-and-sending.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/components/working_line.rs` | Draws the working line, its star mark and the elapsed count |
| `.skilled/skills/system-skilled-bots/app/src/components/composer.rs` | Draws the composer's hint, the draft and the held refusal in their place |
| `.skilled/skills/system-skilled-bots/app/src/components/footer_keys.rs` | `footer_place_line` draws the exit hint on the first quiet footer line under the input |
| `.skilled/skills/system-skilled-bots/app/src/components/welcome.rs` | Draws the start header and the centred blocks the pane shows before the first send |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs` | Assembles the chat pane: the transcript, the notice row, the working line and the composer |
| `.skilled/skills/system-skilled-bots/app/src/screens/mod.rs` | `draw_shell` draws the conversation over the whole terminal, with no page frame around it |
| `.skilled/skills/system-skilled-bots/app/src/state/chat.rs` | Holds the send in flight, the held-composer words and the refusal's next step |
| `.skilled/skills/system-skilled-bots/app/src/update/chat.rs` | The EnterText guard a held composer refuses |
| `.skilled/skills/system-skilled-bots/app/src/keys/chat.rs` | Binds `Enter Send` while no send is out and the main `Enter` row while the composer is not held |
| `.skilled/skills/system-skilled-bots/app/src/style/sheet.rs` | Holds the working line's star frames and the glyphs the turns and the notice draw |
| `.skilled/skills/system-skilled-bots/app/src/event.rs` | Ticks the working mark every 250 ms while a send is out |
| `.skilled/skills/system-skilled-bots/app/tests/chat.rs` | Asserts a held composer offers no typing and keeps its step |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-062
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/composer-held-and-sending.md`
