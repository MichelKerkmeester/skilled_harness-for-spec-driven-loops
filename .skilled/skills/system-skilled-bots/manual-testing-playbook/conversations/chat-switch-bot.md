---
title: "BOT-083 -- Switching bots in the chat gives each bot its own conversation"
description: "This scenario proves that the bots list moves the page from `pb-chat` to `pb-two`, which draws its own empty conversation and `❯ Message pb-two`, that showing `pb-chat` again brings its `hi one` turns back, that `b` on the page opens no bot list and types a letter, that a typed draft stays on its own bot's page and comes back with it, and that a line beginning `@pb-two` sent to `pb-chat` is stored in `pb-chat`'s conversation under `pb-two`'s id and draws on `pb-two`'s page under that conversation, never on `pb-chat`'s page."
version: 1.0.25.0
---

# BOT-083 -- Switching bots in the chat gives each bot its own conversation

This document is the execution contract for `BOT-083`. It names the keys, the rows and the two conversations it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and makes a throwaway world holding two enabled chat bots, `pb-chat` and `pb-two`, neither of them ever run. The screen opens on `pb-chat`'s page with the composer already holding the keys, because the start-up path chooses the bot last chatted with, else the first bot by attention, and with two bots that have never run and no last chat recorded the attention order keeps the status read's own order, which names `pb-chat` first. The operator types `hi one` and presses `Enter` with no other key first. The operator then leaves typing, opens the bots list again, walks to `pb-two` and presses `Enter`, and the page draws that bot's own conversation, which is empty, with its own empty block. A send there lands in `pb-two`'s file. Walking the list back to `pb-chat` brings the first bot's two turns back, read from the file rather than held in memory. A `b` pressed on the page leaves the bot exactly as it was, because no key opens a bot list of its own. A draft typed under one bot stays on that bot's page and comes back with it while the bot shown next draws its own empty draft, and a line beginning `@pb-two` typed in `pb-chat`'s chat is appended to `pb-chat`'s conversation under `pb-two`'s id, which the read takes off `pb-chat`'s page, so the line and its reply draw on `pb-two`'s page under the conversation they were typed in. The operator leaves with `Ctrl+D` twice and reads both conversations as JSON.

### Why This Matters

One composer serves every bot, so the transcript and the send must move together when the list shows another bot. A page that keeps the old transcript under the new bot reads as a conversation that was silent when it was not, and a page that sends to the bot it used to show delivers a message to the wrong bot with nothing on screen to say so. The removed `b` key matters for the same reason in reverse: a key that quietly retargets the composer or opens a list over the conversation costs work that was never confirmed. The draft belongs to the page it was typed on and comes back when that page does, which is worth proving rather than assuming, because a draft carried across the switch would send one bot's half-written line to another bot. An at-bot prefix is the other place a single composer carries a line somewhere unexpected: the line is stored in the conversation the operator is looking at while the bot that answers it is named inside the text, so the file and the page the turns draw on, not any row of open bots and no head row, are what say where it went.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the bots list moves the chat between two bots with each bot's own transcript and empty state, that `b` on the page opens no list and types a letter, that a typed draft stays with its own bot's page, and that a line beginning `@pb-two` sent to `pb-chat` appends both of its turns to `pb-chat`'s conversation under `pb-two`'s id and draws them on `pb-two`'s page under that conversation, never on `pb-chat`'s page.
- Real user request: `Show me each bot's own conversation when I switch between them, and tell me where a line that names another bot goes.`
- Prompt: `Show me each bot's own conversation when I switch between them, and tell me where a line that names another bot goes.`
- Expected execution process: build the release binary, make the world with two enabled chat bots, open the screen on `pb-chat`'s page with the composer holding the keys and send `hi one`, leave typing and open the bots list with `Tab`, walk to `pb-two` and press `Enter`, send `hi two`, walk the list back to `pb-chat`, press `b` on the page and see it land as a letter in the message box, type a draft, walk the list away and back and see it come back with its own bot's page, then send `@pb-two hi there` to `pb-chat` and watch the page keep only its own turns, walk the list to `pb-two` and read the conversation named `pb-chat` there, where the addressed turns draw, leave with `Ctrl+D` twice and read both conversations as JSON.
- Expected signals: at the open the screen shows `pb-chat`'s page with the block heading `pb-chat · 2 bots ready` over `No run yet` and the composer row `❯ Message pb-chat` already holding the keys, and the first footer line names the repository folder and branch. The list opens as a layer over the whole terminal and names both bots. After the walk to `pb-two` the page draws the block heading `pb-two · 2 bots ready` and the line `No run yet`, and the composer row reads `❯ Message pb-two` once it takes the keys back. On each single-bot page every message is addressed to the shown bot, so no head row names a speaker: each turn's head row draws empty and stands where a blank separated the turns before, and the turns open on their marks, ` ❯ hi two` and ` ● stub done` on `pb-two`'s page and ` ❯ hi one` and ` ● stub done` back on `pb-chat`'s after the switch back. After the addressed send the page still shows `pb-chat` reading its own conversation and neither the line nor the reply draws on it, the read taking every turn that names another bot off the page, so no head row on any page names a speaker and none carries a clock time. The same page survives a `b` pressed on it. The draft row `❯ draft kept` stays on `pb-chat`'s page and `pb-two` draws its own empty draft, and the addressed turns draw on `pb-two`'s page under the conversation named `pb-chat`, every head row drawing empty there as on `pb-chat`'s page. Both transcript objects name `"botId"` `pb-chat` for the first two messages and `pb-two` for the addressed pair.
- Desired user-visible outcome: the operator watches the page change bots in one key path and reads, from each page's own heading, the turns' marks and the two files, which conversation each line went into, and sees the addressed turns on the page of the bot that answered them.
- Pass/fail: PASS if each bot draws its own transcript and its own empty state, `b` on the page opens no list and types a letter, the draft stays on its own bot's page and comes back with it, the addressed line and its reply are stored in `pb-chat`'s conversation under `pb-two`'s id and draw on `pb-two`'s page under that conversation while neither draws on `pb-chat`'s page, no head row names a speaker or carries a clock time, and both reads exit 0 with the message counts above. FAIL if a transcript survives a switch, the page names another bot than the transcript under it, `b` opens a list or changes the bot, the draft crosses the switch, an addressed line or reply draws on `pb-chat`'s page, a head row names a speaker, or the addressed line is answered by `pb-chat` instead of `pb-two`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me each bot's own conversation when I switch between them, and tell me where a line that names another bot goes.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **Executor stand-in.** `pui` and `pbots` put the shipped test executor first on `PATH`, so both bots' `runtime: {kind: cli-codex}` resolves to a stub that never calls a model. The stub answers every send with the one line `stub done`, so both bots reply with the same words and the page each reply stands on is what tells them apart here.

> **The size matters.** Open the screen at 80 columns by 24 rows. A conversation takes the whole terminal, so the transcript opens on the first row and keeps every row above the input. The input stands between two rules and grows to 30 percent of the terminal rows, at least five, so seven rows at 24, and two quiet footer lines stand under it. One blank row stands above the composer's top rule from 24 rows on. A terminal under 24 columns or 8 rows draws the too-small line alone, `Too small · Ctrl+D Exit` from 23 columns and `Ctrl+D Exit` under that, so the rows this scenario reads need the room.

> **A send is fast.** The stub answers in well under a second, so the working line is drawn for a frame at most and a slow eye may never catch it. The turns and the two reads are the pass, and the working line is read from the frame that catches it.

### Commands

Run from the repository root in a POSIX shell. One block, three steps: the block builds the binary and the world once, opens the screen, and reads both conversations once the screen has exited. The second block removes the world.

```bash
# 1. Build the binary once, then a throwaway world with two chat bots.
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-chat" "$W/checkout/bots/pb-two" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state" "$W/bin"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-chat\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAnswer the chat.\n' > "$W/checkout/bots/pb-chat/BOT.md"
printf -- '---\nid: pb-two\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAnswer the second chat.\n' > "$W/checkout/bots/pb-two/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "two chat bots"
penv() { env HOME="$W/acct" SKILLED_BOTS_STATE_ROOT="$W/state" PATH="$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$@"; }
pbots() { penv "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout"; }
pui() { penv TERM="${TERM:-xterm-256color}" "$UI" --repo "$W/checkout" --skilled-tree "$REPO_ROOT" "$@"; }
pbots enable pb-chat >/dev/null 2>&1; echo "exit=$?"
pbots enable pb-two >/dev/null 2>&1; echo "exit=$?"
# 2. Open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
pui
# 3. Read what the scenario changed: the two conversations the turns appended to.
pbots chat pb-chat --transcript --json; echo "exit=$?"
pbots chat pb-two --transcript --json; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- the screen opens on pb-chat's page with the composer holding the keys

- Action: in the shell where step 1 defined `pui`, run `pui`, and look at the page once the first reads have landed. No key is pressed.
- Expected: the screen opens on `pb-chat`'s page with the composer already holding the keys. The start-up path chooses the bot last chatted with, else the first bot by attention: with the checkout naming two bots and recording no last chat, no bot is remembered, and the attention order falls back to the status read's own order, which names `pb-chat` before `pb-two`, because both bots stand idle with no run and the sort keeps the read's order (`chat_first_choice` and `start_bot` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs`, `bots_by_attention` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/attention.rs`, and `tx_26_the_screen_starts_on_chat_with_the_composer_focused` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/render_keys.rs`).
- Expected: `Tab` opens the bots list as a layer over the whole terminal: the list starts closed, the page shows the bot the rules pick first, and the list is one key away.

```text
pb-chat · 2 bots ready
No run yet
```

- Expected: the empty block opens the page on its first row, its heading `pb-chat · 2 bots ready` centred across the transcript over the line `No run yet`, and it draws no key line under them (`welcome_rows`, `heading` and `never_ran` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/welcome.rs`).
- Expected: the composer already holds the keys, so its row reads `❯ Message pb-chat`, the words a composer draws only while it holds the keys, and its two rules draw plain (`chat_hint` and `chat_composer_block` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs`).

```text
❯ Message pb-chat
```

The empty block opens the page on its first row while the transcript holds no turn, so the fences above draw the rows each one names, not adjacent rows of one run of text.

### Turn 2 -- hi one goes to pb-chat and its reply lands

- Action: with the composer holding the keys, type `hi one` and press `Enter` once, then watch the page until the reply lands.
- Expected: while typing, the composer draws the draft as it was typed, `❯ hi one`, and the words `Message pb-chat` give way to it.
- Expected: while the send is out the working line stands as a fixed row above the input, with one blank row above it and one blank row below it at this height of 24 rows, its star one of `✻ ✽ ✶ ✢`, stepping every 250 ms (`line` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs`). The operator's turn stands at once as the row ` ❯ hi one` with the quiet mark `sending…` at its right end while the send is out, before the bot's file holds the message.

```text
 ❯ hi one

 ✻ Working… (0s)
```

- Expected: when the send returns, the reply draws under the operator's turn, a blank row between them keeps the reply off the message above, and no count and no conversation title draw anywhere on the page. Every message on this page is addressed to `pb-chat`, the shown bot, so no name stands: each turn's head row draws empty and stands where a blank separated the turns before, exactly one blank row between the two turns' visible text. The operator's turn opens on ` ❯ `, a blank, the prompt glyph and a blank, and its words start three cells in, on the band. The reply opens on ` ● `, a blank, the reply mark and a blank, and its words start in that same column (`head_line`, `bar_line` and `reply_line` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs`).

```text
Today

 ❯ hi one

 ● stub done
```

The `Today` line opens the day on the first row of the transcript, so this fence draws the two turns and the rows they take, not one run of adjacent text.

- Expected: the operator's head row draws empty on this page, so it names no one, and the login `bots` records in the message's `by` key appears in the file and never on the page. No head row draws a name anywhere in this scenario: the read takes every turn that names another bot off the page, so every kept message is addressed to the shown bot. Read it from the transcript in step 3 (`head_line` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs`, which asks `names_stand`).
- Expected: the reply stands on the page with no band or raised sheet behind it, and the operator's row stands on the grey band, padded with band cells to the page's text width (`bar_line` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs`).
- Expected: the operator's turn stands at once when the send goes out, drawn from the send itself with a blank row and the working line under it until the reply lands (`chat_sent_line` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs`). Once a read carries the message its own turn stands in the same place, so the words never stand twice.
- Expected: no notice row stands after a send that exits 0, because the screen drops the executor's audit note before it reads the send's first stderr line as that send's warning (`without_progress` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/write.rs`). No notice row stands above the blank row over the composer's top rule, with no `×` mark and no `Enter sends it again` on the page, and the two messages stand as the file gives them.

### Turn 3 -- Tab opens the bots list over the page

- Action: press `Esc` once to leave typing, then press `Tab`.
- Expected: `Esc` leaves typing while keeping the draft, and `Tab` opens the bots list as a layer over the whole terminal (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs`).
- Expected: the list names both bots, each once, and marks `pb-chat`, the bot the page shows.

### Turn 4 -- Down shows pb-two and Enter gives its page the keys

- Action: press `Down` until the list marks `pb-two`, then press `Enter`.
- Expected: each step of the list's highlight shows that bot's page behind the layer, and the change of bot clears the transcript of the conversation left behind before the new read is issued, so `hi one` and `stub done` never draw under `pb-two` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs`).
- Expected: `Enter` shows the picked bot and closes the list. Once the read lands the page draws `pb-two`'s own empty conversation, its heading naming `pb-two`.
- Expected: the composer rests at the foot of the page. The row reads `❯ Message pb-two` in the quiet ink. Press `Enter` once to take the keys.

```text
❯ Message pb-two
```

### Turn 5 -- hi two goes to pb-two and its reply lands

- Action: with `pb-two` chosen and the composer holding the keys, type `hi two` and press `Enter`, then watch the page until the reply lands.
- Expected: while the send is out the working line reads ` ✻ Working… (0s)`, above the input with one blank row above it and one blank row below it at this height of 24 rows, and the sent line carries the quiet mark `sending…` at its right end.
- Expected: when it lands both turns draw with empty head rows, because every message on this page is addressed to `pb-two`, the shown bot, so no name stands: the operator's turn opens on ` ❯ ` and the reply on ` ● `, and no count draws on the page. The two turns stand as the fence below gives them.

```text
 ❯ hi two

 ● stub done
```

- Expected: the send went to `pb-two`'s own conversation, so none of it appears in `pb-chat`'s conversation, and step 3's two reads settle that by naming `pb-two` in both of this send's entries.

### Turn 6 -- walking the list back to pb-chat brings its own conversation back

- Action: press `Esc` to leave typing, press `Tab` to open the bots list, press `Up` until the list marks `pb-chat`, then press `Enter`.
- Expected: the two turns that were there before the switch draw again, read from the conversation file rather than held in the view, because a change of bot clears the rows and reads the chosen conversation again (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs`).
- Expected: each turn's head row draws empty on this page, because every message in the conversation is addressed to `pb-chat`, the shown bot, so no name stands and no clock time draws on any head row. The turns open on their marks, ` ❯ ` for the operator and ` ● ` for the reply, and the blank-looking row between them is the empty head row standing where a blank separated the turns before (`head_line` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs`, which asks `names_stand` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs`).

```text
 ❯ hi one

 ● stub done
```

### Turn 7 -- b on the page opens no bot list and types a letter

- Action: with the page holding the keys and the composer at rest, press `b`, then press `Ctrl+U` to clear it and `Esc` to leave the message.
- Expected: `b` is a letter on the page, so it starts a message, `❯ b`. No list opens, no read starts and the page still shows `pb-chat` with `hi one` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs`). The bots list, the command menu and `Alt+J` and `Alt+K`, which show the next or the previous bot straight from the page (`Alt+J/K Bots` rows in `CHAT_ROWS` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs`), are the ways to pick a bot, and `b` is not one of them.
- Expected: the footer lines name no `b` key.

### Turn 8 -- a typed draft stays on its own bot's page and comes back with it

- Action: press `Enter` to take the keys, type `draft kept`, press `Esc` to leave typing, press `Tab` to open the bots list, press `Down` until the list marks `pb-two`, press `Enter`, then press `Enter` once more to take the keys.
- Expected: leaving typing keeps the draft, which is the arm's stated reason for existing (`Esc Read` row in `CHAT_ROWS` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs`, and the `Action::Close` arm of `chat_action` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs`).
- Expected: the switch does not carry it. `choose_chat_bot` calls `swap_page`, which keeps the page the shown bot holds, draft and all, then puts back the page `pb-two` left behind or opens a fresh page for a bot shown for the first time, and a fresh page clears the draft (`choose_chat_bot` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs`, `swap_page` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/tabs.rs`, and `capture_page`, `restore_page` and `fresh_page` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/tabs.rs`).
- Expected: so `pb-two` draws its own draft, which is empty. A draft is drawn at rest too, in the quiet ink, so an empty row here means an empty draft.
- Expected: the row reads `❯ Message pb-two` with nothing after it, while `draft kept` is still held on `pb-chat`'s page.

```text
❯ Message pb-two
```

- Expected: walking the list back to `pb-chat` puts its own page back, and the draft comes back with it. Press `Esc`, then `Tab`, then `Up` until the list marks `pb-chat`, then `Enter`, then `Enter`, and the row reads `❯ draft kept` on `pb-chat`'s page.

```text
❯ draft kept
```

The two turns of turn 2 stand on the page above the input, and the draft row is the composer's own.

- Expected: name the consequence in the evidence: the draft belongs to the page it was typed on, so `Enter` on `pb-two` would send only what `pb-two`'s draft holds. Clear `pb-chat`'s draft with `Ctrl+U` (`Ctrl+U Clear` row in `CHAT_ROWS` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs`), then press `Esc`, before the next turn.

### Turn 9 -- the @pb-two line sent to pb-chat lands in pb-chat's conversation under pb-two

- Action: with the draft cleared and `pb-chat` shown, press `Enter` to take the keys, type `@pb-two hi there`, then press `Enter`.
- Expected: in the screen `@` at a word start types itself into the draft and opens the at-sign list, which offers `@pb-two` as the name is typed, and the space after the name closes the list and types itself, so every key lands in the draft. The operator's own turn draws as it was typed, never as markdown, so the draft and the turn both read `@pb-two hi there` (`@ File` row in `CHAT_ROWS` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs`, the `Action::OpenFileList` arm of `chat_action` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs`, and `bar_line` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs`).
- Expected: the routing happens at the send, in the CLI and not on the page. The page runs `bots chat pb-chat --message "@pb-two hi there"`, whose conversation is `pb-chat`, and the address parser splits the leading token, refuses a name with no `BOT.md` as `bot-unknown` and a bare `@pb-two` as `address-without-message`, and returns `pb-two` as the bot the message routes to while the address stays in the stored text (`parseAddress` in `.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts`).
- Expected: so the human line is appended to `pb-chat`'s conversation file with `"botId": "pb-two"`, `pb-two`'s run answers it, and the reply is appended to that same file with `"botId": "pb-two"`. The bot recorded as the last one chatted with is `pb-chat`, the conversation's own bot and not the addressed one (`recordLastChat` called with `chat.defaultBot` in `sendMessage` in `.skilled/bin/bots.cjs`).
- Expected: when the send returns the screen reads the transcript again, and the read takes every turn that names another bot off the page (`own_turns` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/chat.rs`, applied by the `Surface::Chat` arm of `store_read` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/reads.rs`), so neither the addressed line nor the reply draws on `pb-chat`'s page. The page keeps only the `hi one` exchange of turn 2, every head row drawing empty and no clock time drawing on any of them, because every kept message is addressed to the shown bot.

```text
 ❯ hi one

 ● stub done
```

- Expected: while the send is out the working line reads ` ✻ Working… (<n>s)` above the input with one blank row above it and one blank row below it at this height of 24 rows and names no bot. The sent line carries the quiet mark `sending…` at its right end.
- Expected: `conversations/at-bot-routing.md` proves the same routing from the CLI alone, so the two scenarios rest on one mechanism and a disagreement between them is a real defect.

### Turn 10 -- the addressed turns draw on pb-two's page under the conversation they were typed in

- Action: press `Esc` to leave typing, press `Tab` to open the bots list, press `Down` until the list marks `pb-two`, then press `Enter`. Then press `Ctrl+P`, type `conversation` and press `Enter` on the entry that names `pb-chat`, once the list read has landed and the entry stands in the menu.
- Expected: `pb-two`'s page opens on its own conversation first, which holds the `hi two` exchange of turn 5; record the rows it draws. The menu's entry reads `pb-chat: hi one`, the conversation's id and the title its first human message gives it; record it exactly as drawn. Choosing it reads the conversation named `pb-chat` on `pb-two`'s page, and the read keeps only the turns that name `pb-two`: the addressed line `@pb-two hi there` as typed and its reply. The `hi one` exchange does not draw there, because it names `pb-chat`. Every head row draws empty on this page too, because every kept message is addressed to the shown bot, and no clock time draws on any head row.

```text
 ❯ @pb-two hi there

 ● stub done
```

### Turn 11 -- the screen is left and both conversations are read

- Action: press `Ctrl+D` twice, the second press while the exit hint stands, then run the two reads of step 3 in the shell.
- Expected: the first `Ctrl+D` draws `Second Ctrl+D quits` on the first footer line under the input and the screen stays open, and the second closes it with the shell prompt back.
- Expected: `chat pb-chat --transcript --json` exits 0 and prints one object with `"version": 1`, `"conversationId": "pb-chat"` and four messages in file order. `hi one` and its reply carry `"botId": "pb-chat"`. `@pb-two hi there` and its reply carry `"botId": "pb-two"`.
- Expected: the two human entries carry the operator's account name in `"by"` and `"runId": null`, because a human message belongs to no run, and both bot entries carry `"by": "bot"`.
- Expected: `chat pb-two --transcript --json` exits 0 and prints one object with `"conversationId": "pb-two"` and two messages, both carrying `"botId": "pb-two"`.
- Expected: the addressed pair stands in `pb-chat`'s file under `pb-two`'s id and in no other file, so each read's count matches the conversation it names.

### Expected

- The open frame on `pb-chat`'s page with the block heading `pb-chat · 2 bots ready` over `No run yet` and the composer row `❯ Message pb-chat` already holding the keys, then the turns `hi one` opening on ` ❯ ` and `stub done` opening on ` ● `, each under an empty head row.
- The bots list naming `pb-chat` and `pb-two`, and each walk of its highlight showing that bot's page behind the layer.
- The page drawing the block heading `pb-two · 2 bots ready` and the line `No run yet`, and the composer row `❯ Message pb-two` once it takes the keys back.
- The turns `hi two` and `stub done` opening on ` ❯ ` and ` ● ` under empty head rows, then `hi one` and `stub done` the same way again after the switch back.
- The same bot and transcript after `b`, with `❯ b` in the message box, no list drawn and no `b` key on the footer lines.
- The draft row `❯ draft kept` back on `pb-chat`'s page while `pb-two` drew its own empty draft, which is the source's per-page draft answer shown on screen.
- The page keeping only the `hi one` exchange after the addressed send, and the turns `@pb-two hi there` and `stub done` drawing on `pb-two`'s page under the conversation named `pb-chat`, every head row empty on both pages.
- `Second Ctrl+D quits` on the first footer line after the first press, the shell prompt after the second, and both reads at `exit=0` with counts `4` and `2` and the `"botId"` values named above.

### Evidence

Copy the open frame on `pb-chat`'s page with its block heading and composer row, the list frame with both bots, the `pb-two` empty frame before and after its read, the `hi one` turns on both sides of the switch with their empty head rows, the frame after `b`, the empty draft on `pb-two` after the switch and the `draft kept` row back on `pb-chat`, and the addressed turns as they draw on `pb-two`'s page under the conversation named `pb-chat`, with every head row empty. Note that no notice row stands after the first send, and that the working line names no bot during the addressed send. Copy both transcript objects whole with their exits, and note that the account name appears in the `"by"` of the human entries and nowhere on the page.

### Pass / Fail

- **Pass**: each bot draws its own transcript and its own empty state, `b` on the page opens no list and types a letter, the draft stays on its own bot's page and comes back with it, the addressed line and its reply are stored in `pb-chat`'s file under `pb-two`'s id and draw on `pb-two`'s page under the conversation named `pb-chat` while neither draws on `pb-chat`'s page, no head row names a speaker or carries a clock time, and both reads exit 0 with four and two messages.
- **Fail**: a transcript survives a switch, the page names another bot than the transcript under it, `b` opens a list or changes the bot, the draft crosses the switch, an addressed line or reply draws on `pb-chat`'s page, a head row names a speaker, or the addressed line is answered by `pb-chat` instead of `pb-two`.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Read the crate table in the 020 terminal UX build spec before running any turn.
2. The screen opens on `No bots in this repository yet.` instead of `pb-chat`'s page: the first status read listed no bot. Read the two `exit=` lines of the enable step, then `$W/checkout/bots/pb-two/BOT.md`.
3. `b` types nothing at rest: a letter on the page starts a message. Check that the page holds the keys, not the bots list, and read the page rows in the key table.
4. `b` opens a list or changes the bot: a key row still binds `b` on the page. Read the page rows in `src/keys/chat.rs`.
5. The list walk shows a third bot first: the list names every bot of the checkout in its groups, so keep pressing until the list marks the bot the turn names.
6. `pb-two`'s page still draws `hi one`: the transcript was not cleared before the read. Read `clear_transcript` and the two callers that must run before the fetch.
7. The `pb-two` transcript holds the addressed line: the send went to `pb-two`'s own conversation instead of `pb-chat`'s. Read the `"botId"` of the human entry in the `pb-chat` transcript and the address parser, then the argv of the send.
8. An addressed line or reply draws on `pb-chat`'s page: the read kept a turn that names another bot. Read `own_turns` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/chat.rs` and the `Surface::Chat` arm of `store_read` in `src/update/reads.rs`.
9. `bots: bot-unknown: pb-two` on the notice row: the checkout holds no `BOT.md` under `$W/checkout/bots/pb-two`, or the enable step failed. Read the two `exit=` lines and the folder before the code.
10. The draft follows the operator to another bot: something carried it across the switch. Read `swap_page` and `capture_page`, where the draft belongs to the page it was typed on, before calling it a screen fault.
11. The addressed turns draw nowhere on `pb-two`'s page: the menu's entry naming `pb-chat` was not chosen, or the list read has not landed. Run `pbots chat pb-two --list --json` and look for `pb-chat`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `conversations/chat-switch-bot.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/chat.rs` | `own_turns` keeps only the shown bot's turns, so a line addressed to another bot draws on that bot's page and never on this one |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/reads.rs` | `store_read` applies `own_turns` to every chat read, taking the turns that name another bot off the page |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs` | The change of bot, the transcript clear, the arm that leaves typing with the draft kept and `choose_conversation`, which reads a named conversation on the shown bot's page |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs` | `head_line` draws the head row empty while `names_stand` is false, and the text rows under it |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | `names_stand` decides whether any head row names a speaker |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs` | The working line a run at work draws as a fixed row above the input, with one blank row above it and one blank row below it from 24 rows on, naming no bot |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | The prompt row that names what `Enter` does and the bot it sends to |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/welcome.rs` | The empty conversation block, its heading, its last-run line and its key lines |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs` | The `Esc`, `Enter` and `Ctrl+U` rows the turns press, and no row for `b` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | The order the transcript, the composer and the footer lines draw in |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_panel.rs` | The bots list as a layer over the whole page |
| `.skilled/bin/bots.cjs` | The chat verb, the conversation id it resolves and the reply it appends |
| `.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts` | The address parser, the conversation file and the list that names every conversation holding one of a bot's messages |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor` | The stand-in executor, so no model is called |

The pane's transcript read and its send are [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/003-chat-pane-and-proof/spec.md:138]. The at-bot grammar, the stored prefix and the refusals are [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/001-chat-ux-and-pane-map/spec.md:137].

---

## 5. SOURCE METADATA

- Group: Conversations
- Playbook ID: BOT-083
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `conversations/chat-switch-bot.md`
