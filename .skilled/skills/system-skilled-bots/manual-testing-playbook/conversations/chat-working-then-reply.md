---
title: "BOT-078 -- A send out draws the working line and the waiting draft sends once the reply lands"
description: "This scenario proves that a send out draws the working line with its star and its elapsed count while the composer stays empty and Enter sends nothing, that a line typed meanwhile waits as the queued block above the working line and keeps its text, that the whole reply lands at once after about six seconds on the row that opens on the round reply mark `●`, under the operator's turn, and that the waiting line sends itself as the second turn the moment the reply lands."
version: 1.0.19.0
---

# BOT-078 -- A send out draws the working line and the waiting draft sends once the reply lands

This document is the execution contract for `BOT-078`. It names the keys, the drawn rows and the composer states it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator sends one line to a chat bot whose stand-in executor waits six seconds before it answers. While the send is out the sent line stands on the page at once as the operator's own message, with the quiet mark `sending…` at its right end, before the bot's file holds it, the working line stands above the input with a star that steps a quarter second at a time and a time in brackets that counts from the send, and the composer stays empty. The operator types a second line meanwhile: `Enter` holds it on the queued block above the working line as the one line waiting behind the send, and sends nothing while the send is out. When the answer lands it lands whole, the working line goes, and the waiting line goes out by itself as the second turn. A read of the throwaway state root then holds both exchanges in order.

### Why This Matters

A send that takes seconds is the one moment a chat screen can invite a mistake: a second Enter on an empty draft must not send a line, and a transcript that hides the wait reads as a dead screen. The working line answers both by standing above the input while the bot works and counting the cost of the wait. The draft half matters because an operator who keeps writing while the bot works must not lose the words when the reply lands: `Enter` holds the line as one queued row, that row keeps its text through the landing, and the landing sends it as the next turn, while a second `Enter` can never start a send of its own because one line waits at a time. The reply landing whole is the third fact, because this chat streams no tokens: an operator watching the transcript needs the whole reply to land in one step, never in pieces.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the working line, the empty composer and the `Enter` that sends nothing while a send is out, the line that waits on the row above the composer meanwhile, the reply that lands whole when the stand-in answers, and the second turn that waiting line becomes without another `Enter`.
- Real user request: `Send my bot a check and show me it is working while it waits, keep my next line typed meanwhile, and send it once the reply lands.`
- Prompt: `Send my bot a check and show me it is working while it waits, keep my next line typed meanwhile, and send it once the reply lands.`
- Expected execution process: build the world with a stand-in executor that answers after six seconds, open the screen, send `check main`, watch the working line and the composer while the send is out, type `and the release notes` and press `Enter` to hold it as the queued line, wait for the reply and the second send it starts, press `Enter` again on the empty composer, wait for the second reply, then leave the screen and read the conversation.
- Expected signals: the working line draws a star frame and `Working… (0s)` with the star stepping every 250 ms through `✻ ✽ ✶ ✢` and the time in brackets climbing, above the input with one blank row above it and one blank row below it from 24 rows on, the sent line carrying the quiet mark `sending…` at its right end while the send is out, the composer's row a bare `❯` in every send state, a second `Enter` sends nothing and holds the line on the queued block above the working line as ` Queued: and the release notes` with ` ↳ Sends when this reply is in · Alt+Up takes it back` under it, the reply `Checked the three merges. All green.` lands whole after about six seconds on the row that opens on the round reply mark `●`, under the operator's turn `check main` that opens on the prompt mark `❯`, the turn closes with the line ` ✻ Turn took <n>s (<hh:mm>)` under that reply, the queued block goes and its line goes out as the second turn the moment that reply lands, and no row draws the open bots or a message count. The transcript read holds four messages in order.
- Desired user-visible outcome: the operator sees the wait counted where the reply will stand, sees the line they typed meanwhile wait on the row above the composer and go out as the next turn, and sees both exchanges in the conversation on disk.
- Pass/fail: PASS if the working line counts the send out while the composer stays empty and `Enter` sends nothing, the line typed meanwhile waits as the queued row, keeps its text and survives the reply landing to go out as the second turn on its own, the reply lands whole, and the transcript read holds both exchanges. FAIL if an `Enter` during the send starts a second send while the first is out, sends the line out of order or loses it, the queued row never goes out, the reply never lands or lands in pieces, or the transcript read misses an exchange.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Send my bot a check and show me it is working while it waits, keep my next line typed meanwhile, and send it once the reply lands.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **Executor stand-in.** This scenario writes its own executor at `$W/bin/codex`, ahead of the shipped stub on PATH, because the shipped stub answers at once and the scenario needs a send that stays out. The stand-in answers `--version`, reads the prompt from stdin and discards it, waits six seconds and prints `$W/reply.md`, so no model is called.

### Commands

Run from the repository root in a POSIX shell. One block, seven turns: the block builds the binary once, writes the stand-in, opens the screen once and reads the conversation after it. The second block removes the world.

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
# 2. Write the stand-in executor: it answers --version, reads the prompt from stdin and discards it, waits six seconds, then prints the reply.
printf 'Checked the three merges. All green.\n' > "$W/reply.md"
printf '#!/bin/sh\nif [ "$1" = "--version" ]; then echo "codex-cli 0.0.0-standin"; exit 0; fi\ncat >/dev/null\nsleep 6\ncat "%s/reply.md"\n' "$W" > "$W/bin/codex" && chmod +x "$W/bin/codex"
# 3. Open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
pui
# 4. Turn 7: read the conversation the screen left in the throwaway state root.
pbots chat pb-chat --transcript --json; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- the screen opens with the bot chosen and the composer holding the keys

- Action: open the screen and wait for the first status read to choose the bot.

```text
 bots

 /           for commands
 /bots       to see 1 bot
 Ctrl+N      to open the next bot that needs you
 Ctrl+T      to read each step
 Ctrl+D      twice to leave

 pb-chat has no conversation yet. Write a message to start one.

 ❯
```

- Expected: the rows above are the start header, opening the page on its first rows while the transcript holds no turn: a blank row, the name `bots`, the key rows, then the line `pb-chat has no conversation yet. Write a message to start one.`
- Expected: the composer holds the keys, and its one row between the two rules is a bare `❯`. At rest the conversation page draws no hint words in the input; the footer's first line names the place and the bot.

### Turn 2 -- the send goes out and the working line stands above the input

- Action: type `check main` and press `Enter`.

```text
 ✻ Working… (0s)
```

- Expected: the draft leaves the composer and the working line stands as a fixed row above the input, with one blank row above it and one blank row below it from 24 rows on: a star frame, then `Working… (0s)` with the time in brackets and no clock in front of the star. It does not scroll with the transcript. Once the page knows the run the brackets end on `Ctrl+T steps`, or on `Ctrl+T shows them` once the steps are counted.
- Expected: the sent line stands on the page at once as the operator's own message, before the bot's file holds it: the row ` ❯ check main` opening on the prompt mark stands under a blank row at the foot of the transcript while the send is out, with the quiet mark `sending…` at its right end.
- Expected: no row draws the open bots, and the start header folds for as long as the send is out.
- Expected: the composer is empty: its row is a bare `❯`.
- Expected: the composer's row stays a bare `❯` while the send is out, because the conversation page draws no hint words at rest and no `Enter Send` or `Enter Queue` word draws on the row; what `Enter` does while the send is out is proven on the queued block in Turn 3.

### Turn 3 -- the draft waits as the queued line and Enter sends nothing while the send is out

- Action: type `and the release notes`, then press `Enter`.

```text
 Queued: and the release notes
 ↳ Sends when this reply is in · Alt+Up takes it back

 ✽ Working… (1s)

───────────────────
 ❯
```

- Expected: the block catches one instant of the working line: the star steps through the frames `✻ ✽ ✶ ✢` one frame every 250 ms, and the time in brackets counts the seconds since the send, `(1s)`, then `(2s)`, climbing while the stand-in sleeps.
- Expected: the typing went into the draft first, so the composer's row reads `❯ and the release notes` until `Enter`.
- Expected: the `Enter` sends nothing and holds the line instead: the draft leaves the row the operator typed it in, the queued block reads ` Queued: and the release notes` with ` ↳ Sends when this reply is in · Alt+Up takes it back` under it in the muted ink above the working line, the working line stands above the input with one blank row above it and one blank row below it from 24 rows on, the composer's row is a bare `❯`, and the first send stays the only send out. On a narrow window the second row shortens to ` ↳ Alt+Up takes it back`.
- Expected: the composer offers no send while a line waits, because one line waits at a time.
- Expected: the operator's turn `check main` stands at once as the row ` ❯ check main` that opens on the prompt mark, drawn from the send itself before the bot's file holds the message. Once a read carries the message its own turn stands in the same place, so the words never stand twice. No row of the transcript draws the open bots, a message count or a working word either way.

### Turn 4 -- the reply lands whole and the queued line goes out

- Action: wait under the working line.

```text
 ❯ check main

 ● Checked the three merges. All green.

 ✻ Turn took <n>s (<hh:mm>)

 ❯ and the release notes

 ✻ Working… (0s)
```

- Expected: after about six seconds the first working line goes and the transcript draws the two turns: the operator's `check main` as the row ` ❯ check main` and, under a blank line, the reply `Checked the three merges. All green.` as the row ` ● Checked the three merges. All green.` that opens on the round reply mark.
- Expected: no row of a turn carries its clock time or names its speaker, because the mark names the speaker and no head row carries a clock: with one speaker the head row stays empty, and a day line draws only over a page that holds a day other than today. The operator's turn opens on the prompt mark `❯` and the reply on the round reply mark `●`, a blank on each side of the mark, so both turns' words start three cells in.
- Expected: once the page has read the finished run, the turn closes with one quiet line under the reply, ` ✻ Turn took <n>s (<hh:mm>)`, the star in the mark's column. Every ended run keeps the line that closes its turn, so this line stays when the second send goes out; only the run the working line still stands for draws none.
- Expected: the whole reply lands at once: no row of it draws before the read the send's landing issues brings it, because this chat streams no tokens.
- Expected: the queued line leaves its block and goes out by itself: the queued block is gone, the composer's row is a bare `❯`, the sent line stands at once as the operator's own row ` ❯ and the release notes` under a blank row at the foot of the transcript with the quiet mark `sending…` at its right end, and the second working line stands above the input with one blank row above it and one blank row below it from 24 rows on, counting `(0s)` and climbing.
- Expected: the operator's turn stands on the grey `#221f1e` band, the one fill in the transcript, padded with band cells to the page's text width, and the reply stands on the page with no raised sheet behind it, so the band alone tells the turns apart.

### Turn 5 -- Enter on the empty composer holds nothing while the second send is out

- Action: press `Enter` while the second send is out.

```text
 ❯ and the release notes

 ✶ Working… (1s)

 ❯
```

- Expected: the `Enter` sends nothing and holds nothing: the draft is empty, so no queued block appears above the working line, and the composer's row stays a bare `❯`.
- Expected: the second send stays the only send out, because an empty draft queues nothing: the working line keeps its row with its time climbing, and the sent line stands at once as the row ` ❯ and the release notes` above the working line, with the quiet mark `sending…` at its right end while the send is out, before the bot's file holds it.

### Turn 6 -- the second reply lands and the conversation holds two exchanges

- Action: wait under the working line again.

```text
 ❯ check main

 ● Checked the three merges. All green.

 ✻ Turn took <n>s (<hh:mm>)

 ❯ and the release notes

 ● Checked the three merges. All green.

 ✻ Turn took <n>s (<hh:mm>)
```

- Expected: after about six more seconds the second working line goes and the second exchange stands under the first in the same shapes: `and the release notes` as the row ` ❯ and the release notes`, a blank line, `Checked the three merges. All green.` as the row ` ● Checked the three merges. All green.`, a blank line, then the line ` ✻ Turn took <n>s (<hh:mm>)` that closes the second turn. The first exchange keeps the closing line it drew when it landed, because every ended run keeps the line that closes its turn.
- Expected: the composer offers the line again, because no send is out: its row is a bare `❯`.
- Expected: both replies read the same words, because the stand-in prints the one reply file it wrote, so the transcript holds two exchanges, `check main` and `and the release notes`, with one reply under each.
- Expected: the first exchange keeps the rows it drew when it landed, so it stays put while the screen stays open.

### Turn 7 -- the conversation on disk holds both exchanges in order

- Action: press `Ctrl+D`, read the hint, then press `Ctrl+D` again inside its two second window, and run the block's transcript read.
- Expected: the first `Ctrl+D` draws the exit hint on the first footer line and does not quit: `Second Ctrl+D quits`, with no drop form, because no line is queued and no draft is unsent, the waiting line having gone out as the second turn.
- Expected: the transcript read prints `exit=0` and a JSON whose `messages` array holds four entries in order: `human` `check main`, `bot` `Checked the three merges. All green.`, `human` `and the release notes`, `bot` `Checked the three merges. All green.`.

### Expected

- The working line counts the send out, its star stepping every 250 ms and its time in brackets climbing, while the composer stays empty and `Enter` sends nothing.
- The line typed meanwhile waits as ` Queued: and the release notes` with ` ↳ Sends when this reply is in · Alt+Up takes it back` under it, above the working line, keeps its text through the reply landing and goes out as the second turn without another `Enter`.
- The reply `Checked the three merges. All green.` lands whole after about six seconds on the row that opens on the round reply mark `●` and the working line goes. The operator's turn opens on the prompt mark `❯` and the reply on the round reply mark `●`, and no row of either carries a clock time or a speaker name. Each ended turn closes with the line ` ✻ Turn took <n>s (<hh:mm>)` under its reply.
- The transcript read holds four messages in order.

### Evidence

Copy the frame at four decisive moments: the working line with its star and elapsed count while the composer is empty, the queued block above the working line with the dead `Enter` while the send is out, the two turns after the reply lands, the operator's row opening on `❯` and the reply's on `●`, and the second working line under them, and the second exchange after the second send returns. Keep the build's `exit=0` and the transcript read with its four messages.

### Pass / Fail

- **Pass**: the working line counts the send out while the composer stays empty and `Enter` sends nothing, the line typed meanwhile waits as the queued row, keeps its text and survives the reply landing to go out as the second turn on its own, the reply lands whole, and the transcript read holds four messages.
- **Fail**: an `Enter` during the send starts a second send while the first is out, sends the line out of order or loses it, the queued line is lost or never goes out, the reply never lands or lands in pieces, or the transcript read misses an exchange.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Read `.skilled/skills/system-skilled-bots/app/README.md` before running any turn.
2. The screen opens on the no-bot welcome and stays there: the first status read failed or lists no bot. Read the status read the screen issues and confirm the checkout lists `pb-chat`.
3. The working line never draws: the send never went out. Confirm the executor first on PATH is the stand-in at `$W/bin/codex`, which `penv` puts ahead of the shipped stub.
4. The working line draws no elapsed count: the send's clock never started. Read the instant the line counts from in `working_began` in `.skilled/skills/system-skilled-bots/app/src/layout/chat.rs` and the length it formats there in `run_length` in `.skilled/skills/system-skilled-bots/app/src/state/timeline.rs`.
5. A line typed during the send goes out at once or is lost: the chat rows lost their conditions. Read the `Enter Send` row in `CHAT_ROWS` in `.skilled/skills/system-skilled-bots/app/src/keys/chat.rs` and confirm `When::NotSending` is still on it, then the `Enter Queue` row there and confirm `When::Sending` and `When::NotQueued` are still on it.
6. The reply never lands and the send stays out past the six seconds: the stand-in never printed. Run `cat "$W/reply.md"` and confirm the reply file exists and the stand-in prints it.
7. The queued row never goes out when the reply lands: the landing lost its second send. Read `on_chat_sent` and `end_chat_send` in `.skilled/skills/system-skilled-bots/app/src/update/chat.rs`.
8. The transcript read holds another count: an exchange never landed or the read named another conversation. Run the read again and compare it against the four messages the turns drew.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `conversations/chat-working-then-reply.md` | Canonical per-feature execution contract |
| [../../skilled-bot-execution/feature-catalog/conversations/bot-conversations.md](../../skilled-bot-execution/feature-catalog/conversations/bot-conversations.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/components/working_line.rs` | Draws the working line, its star mark and the elapsed count |
| `.skilled/skills/system-skilled-bots/app/src/components/turn.rs` | Draws the mark a turn opens on and the words after it |
| `.skilled/skills/system-skilled-bots/app/src/components/composer.rs` | Draws the draft between two rules, a bare `❯` at rest on the conversation page |
| `.skilled/skills/system-skilled-bots/app/src/components/welcome.rs` | Draws the start header the page shows before the first send |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs` | Assembles the chat page the turns draw in, with the queued block above the working line |
| `.skilled/skills/system-skilled-bots/app/src/state/chat.rs` | Holds the send in flight, the draft the composer draws and the one line queued behind it |
| `.skilled/skills/system-skilled-bots/app/src/update/chat.rs` | The send's landing, the read it issues and the waiting line it sends |
| `.skilled/skills/system-skilled-bots/app/src/keys/chat.rs` | Binds `Enter Send` while no send is out and `Enter Queue` while one is |
| `.skilled/skills/system-skilled-bots/app/src/event.rs` | Ticks the working mark every 250 ms while a run works |
| `.skilled/skills/system-skilled-bots/app/tests/chat.rs` | Asserts a send stays with its bot, a typed line queues while a send is out and a failed send restores its draft |

The working line's mark, words and elapsed count are in `line` in `.skilled/skills/system-skilled-bots/app/src/components/working_line.rs`. The line a send carries on the page before the read brings it is `chat_sent_line` in `.skilled/skills/system-skilled-bots/app/src/layout/chat.rs`. A turn's head row draws empty while the band and the mark name the speaker, in `head_line`, and the marks a turn opens on are drawn in `bar_line` for the operator's row and `reply_line` for a reply's row in `.skilled/skills/system-skilled-bots/app/src/components/turn.rs`. The `Enter Send` row bound only while no send is out and the `Enter Queue` row that holds the typed line are in `CHAT_ROWS` in `.skilled/skills/system-skilled-bots/app/src/keys/chat.rs`. The `queued` block above the working line is `queued_rows` in `.skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs`. The hint words the composer can draw, only while a refusal holds it or a question of the bot waits, come from `chat_hint` in `.skilled/skills/system-skilled-bots/app/src/components/composer.rs`. The star frames are in `SHEET` in `.skilled/skills/system-skilled-bots/app/src/style/sheet.rs` and the 250 ms working tick is `WORKING_TICK` in `.skilled/skills/system-skilled-bots/app/src/event.rs`. The send's landing, the read it issues and the waiting line it sends are in `on_chat_sent` and `end_chat_send` in `.skilled/skills/system-skilled-bots/app/src/update/chat.rs`.

---

## 5. SOURCE METADATA

- Group: Conversations
- Playbook ID: BOT-078
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `conversations/chat-working-then-reply.md`
