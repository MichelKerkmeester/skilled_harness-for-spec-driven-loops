---
title: "BOT-083 -- Switching bots in the chat gives each bot its own conversation"
description: "This scenario proves that the bots panel moves the page from `pb-chat` to `pb-two`, which draws its own empty conversation and `❯   Message pb-two`, that showing `pb-chat` again brings its `hi one` turns back, that `b` on the page opens no bot list and changes nothing, that a typed draft stays on its own bot's page and comes back with it, and that a line beginning `@pb-two` sent to `pb-chat` appends its two turns to `pb-chat`'s conversation under `pb-two`."
version: 1.0.21.0
---

# BOT-083 -- Switching bots in the chat gives each bot its own conversation

This document is the execution contract for `BOT-083`. It names the keys, the rows and the two conversations it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and makes a throwaway world holding two enabled chat bots, `pb-chat` and `pb-two`, neither of them ever run. The screen opens on the bot page with no bot chosen, which draws `No bot chosen.` with `Press Tab and pick one in the bots list.` under it, so the operator gives the bots panel the keys, picks `pb-chat` there, hands its page the keys and takes the composer before typing `hi one` and pressing `Enter`. The operator then leaves typing, gives the bots panel the keys again, walks to `pb-two` and hands the keys back to its page, and the pane draws that bot's own conversation, which is empty, with its own tab on the pane's first row and its own empty block. A send there lands in `pb-two`'s file. Walking the panel back to `pb-chat` brings the first bot's two turns back, read from the file rather than held in memory. A `b` pressed on the page leaves the bot exactly as it was, because no key opens a bot list of its own. A draft typed under one bot stays on that bot's page and comes back with it while the bot shown next draws its own empty draft, and a line beginning `@pb-two` typed in `pb-chat`'s chat is appended to `pb-chat`'s conversation under `pb-two`. The operator leaves with `Ctrl+D` twice and reads both conversations as JSON.

### Why This Matters

One composer serves every bot, so the tab on the pane's first row, the transcript and the send must all move together when the panel shows another bot. A pane that keeps the old transcript under the new tab reads as a conversation that was silent when it was not, and a pane that sends to the bot it used to show delivers a message to the wrong bot with nothing on screen to say so. The removed `b` key matters for the same reason in reverse: a key that quietly retargets the composer or opens a list over the conversation costs work that was never confirmed. The draft belongs to the page it was typed on and comes back when that page does, which is worth proving rather than assuming, because a draft carried across the switch would send one bot's half-written line to another bot. An at-bot prefix is the other place a single composer carries a line somewhere unexpected: the line is stored in the conversation the operator is looking at while the bot that answers it is named inside the text, so the reply's head and the file, not the tab, are what say where it went.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the bots panel moves the chat between two bots with each bot's own transcript and empty state, that `b` on the page changes nothing, that a typed draft stays with its own bot's page, and that a line beginning `@pb-two` sent to `pb-chat` appends both of its turns to `pb-chat`'s conversation under `pb-two`.
- Real user request: `Show me each bot's own conversation when I switch between them, and tell me where a line that names another bot goes.`
- Prompt: `Show me each bot's own conversation when I switch between them, and tell me where a line that names another bot goes.`
- Expected execution process: build the release binary, make the world with two enabled chat bots, open the screen on the bot page with no bot chosen, pick `pb-chat` in the bots panel, take the composer's keys and send `hi one`, leave typing and give the bots panel the keys with `Tab`, walk to `pb-two` and hand the keys back with `Tab`, send `hi two`, walk the panel back to `pb-chat`, press `b` on the page and see nothing change, type a draft, walk the panel away and back and see it come back with its own bot's page, then send `@pb-two hi there` to `pb-chat`, leave with `Ctrl+D` twice and read both conversations as JSON.
- Expected signals: at the open the page draws `No bot chosen.` with `Press Tab and pick one in the bots list.` under it and the pane's first row carries no tab, and the panel's pick of `pb-chat` leaves the tab strip reading ` pb-chat × ` with the composer row `❯   Message pb-chat` once it takes the keys. After the walk to `pb-two` that strip names `pb-two` in its shown tab with the block heading `pb-two · 2 bots ready`, the line `No run yet` and the send line `send to pb-two`, and the composer row reads `❯   Message pb-two` once it takes the keys back. Every turn draws as a head naming the time and the speaker, `You` for the operator and the bot's own name for its reply, with the message text on the row under it, so `hi two` and `stub done` stand under `You` and `pb-two`, and `hi one` comes back under `You` and `pb-chat` after the switch back. The same strip survives a `b` pressed on the page. The draft row `❯ draft kept` stays on `pb-chat`'s page, `pb-two` draws its own empty draft, and the addressed line draws under `pb-chat`'s strip with its reply head naming `pb-two`. Both transcript objects name `"botId"` `pb-chat` for the first two messages and `pb-two` for the addressed pair.
- Desired user-visible outcome: the operator watches the pane change bots in one key path and reads, from the tab strip, each turn's head and the two files, which conversation each line went into and which bot answered it.
- Pass/fail: PASS if each bot draws its own tab on the pane's first row, its own transcript and its own empty state, `b` on the page changes nothing, the draft stays on its own bot's page and comes back with it, the addressed reply's head names `pb-two` and the file does too while the conversation stays `pb-chat`'s, and both reads exit 0 with the message counts above. FAIL if a transcript survives a switch, a tab names another bot than the transcript under it, `b` opens a list or changes the bot, the draft crosses the switch, or the addressed line reaches `pb-chat` instead of `pb-two`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me each bot's own conversation when I switch between them, and tell me where a line that names another bot goes.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **Executor stand-in.** `pui` and `pbots` put the shipped test executor first on `PATH`, so both bots' `runtime: {kind: cli-codex}` resolves to a stub that never calls a model. The stub answers every send with the one line `stub done`, so both bots reply with the same words and the tab strip and each reply's head are what tell them apart here.

> **The size matters.** Open the screen at 80 columns by 24 rows, which leaves the pane 20 text rows, the terminal's rows less the header line, the rule under it, the open-bot tab row and the status bar. The composer draws between its two grey rules from 9 text rows and as one bare row at 8 or fewer, and a terminal under 24 columns or 8 rows draws the too-small line alone, `Too small · Ctrl+D exit` from 23 columns and `Ctrl+D exit` under that, so the rows this scenario reads need the room.

> **A send is fast.** The stub answers in well under a second, so the working line is drawn for a frame at most and a slow eye may never catch it. The turns, the tab strip and the two reads are the pass, and the working line is read from the frame that catches it.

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

### Turn 1 -- the screen opens on no bot and the panel gives pb-chat its page and the keys

- Action: in the shell where step 1 defined `pui`, run `pui`, look at the bot page once the first reads have landed, then press `Tab`, press `Down` until the page shows `pb-chat`, press `Tab`, and press `Enter`.
- Expected: the screen opens on the bot page with no bot chosen, because the world defines two bots and records no last chat. The start-up path takes the bot last chatted with, else the only bot, and with the checkout naming several bots and recording no chat it takes none, so no tab opens and the composer keeps no keys (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:343`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:355`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/render_keys.rs:2973`).
- Expected: the page draws `No bot chosen.` with `Press Tab and pick one in the bots list.` under it, and the pane's first row carries no tab.

```text
No bot chosen.
Press Tab and pick one in the bots list.
```

- Expected: `Tab` gives the bots panel the keys and `Down` shows `pb-chat` without opening a tab, because while the panel holds the keys the page is only its preview. The next `Tab` gives its page the keys and opens the only tab, so the pane's first row is the tab strip, which names the open bots and nothing more. It draws ` pb-chat × ` for the one open tab, the bot's name between a state mark and a close mark, with no state mark while that bot has nothing waiting and nothing finished to report, and the page carries no message count and no conversation title at all (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs:199`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs:1054`).
- Expected: the empty block stands on the page with the heading `pb-chat · 2 bots ready` over the line `No run yet`, and it draws no key line under them, because the footer already lists the keys (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/welcome.rs:245`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/welcome.rs:167`).
- Expected: `Enter` gives the composer the keys, so its row reads `❯   Message pb-chat`, the words a composer draws only while it holds the keys, and its two grey rules draw with the top rule naming `pb-chat` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs:47`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs:111`).

```text
 pb-chat ×

❯   Message pb-chat
```

The empty block is centred in the pane, so the two fences above draw the rows each one names, not adjacent rows of one run of text.

### Turn 2 -- hi one goes to pb-chat and its reply lands

- Action: with the composer holding the keys, type `hi one` and press `Enter` once, then watch the pane until the reply lands.
- Expected: while typing, the composer draws the draft as it was typed, `❯ hi one`, and the words `Message pb-chat` give way to it.
- Expected: while the send is out the working line stands where the reply will land, its mark one of `⠋ ⠙ ⠹ ⠸ ⠼ ⠴ ⠦ ⠧ ⠇ ⠏`, stepping every 250 ms, and the tab strip keeps reading ` pb-chat × ` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs:63`).

```text
⠋ pb-chat · working… 0s · Esc to stop
```

- Expected: when the send returns, both turns draw, a blank row between them keeps the reply off the message above, and no count and no conversation title draw anywhere on the pane. The operator's turn opens on its head, the clock time, two spaces and `You`, and its words stand on the band seven cells in. The reply opens on its own head, the time, two spaces and the name of the bot the message's `botId` names, and its words start in that same column, with no mark in front of a plain reply (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs:32`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs:199`).

```text
Today

<time>  You
       hi one

<time>  pb-chat
       stub done
```

The tab strip stands on the pane's first row and the `Today` line opens the day, so this fence draws the two turns and the rows they take, not one run of adjacent text.

- Expected: the operator's head says `You` rather than the account name, so the login `bots` records in the message's `by` key appears in the file and never on the pane. Read it from the transcript in step 3 (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs:39`).
- Expected: the reply stands on the page with no band or raised sheet behind it, and the operator's row stands on the grey band, padded with band cells to the pane's text width (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs:120`).
- Expected: if a read lands while the send is still out, the operator's turn may draw alone with a blank row and the working line under it until the reply lands (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:641`). Record which of the two the run draws.
- Expected: no notice row stands after a send that exits 0, because the screen drops the executor's audit note before it reads the send's first stderr line as that send's warning (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/write.rs:316`). The row directly above the composer's top rule is therefore absent, with no `✗` mark and no `Enter sends it again` on the pane, and the two messages stand as the file gives them.

### Turn 3 -- Tab gives the bots panel the keys

- Action: press `Esc` once to leave typing, then press `Tab`.
- Expected: `Esc` leaves typing while keeping the draft, and `Tab` gives the keys to the bots panel, so the status bar names the panel's keys, `Enter open`, `Tab page` and `↑↓ bot` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs`).
- Expected: the panel lists both bots, each once, and marks `pb-chat`, the bot the page shows.

### Turn 4 -- Down shows pb-two and Tab gives its page the keys

- Action: press `Down` until the page shows `pb-two`, then press `Tab`.
- Expected: each step of the panel's highlight shows that bot's page, and the change of bot clears the transcript of the conversation left behind before the new read is issued, so `hi one` and `stub done` never draw under `pb-two` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs`).
- Expected: once the read lands the page draws `pb-two`'s own empty conversation, with the send line naming `pb-two`.
- Expected: `Tab` gives the keys back to the page with the composer at rest. Read `❯ Enter to type` first, then press `Enter` once to take the keys, when the row reads `❯   Message pb-two`.

```text
❯   Message pb-two
```

### Turn 5 -- hi two goes to pb-two and its reply lands

- Action: with `pb-two` chosen and the composer holding the keys, type `hi two` and press `Enter`, then watch the pane until the reply lands.
- Expected: while the send is out the working line reads `⠋ pb-two · working… 0s · Esc to stop` and the tab strip still names `pb-two` in its shown tab.
- Expected: when it lands the reply's head names `pb-two` where the operator's head names `You`, and no count draws on the pane. The two turns stand as the fence below gives them.

```text
<time>  You
       hi two

<time>  pb-two
       stub done
```

- Expected: the send went to `pb-two`'s own conversation, so none of it appears in `pb-chat`'s conversation, and step 3's two reads settle that by naming `pb-two` in both of this send's entries.

### Turn 6 -- walking the panel back to pb-chat brings its own conversation back

- Action: press `Esc` to leave typing, press `Tab`, press `Up` until the page shows `pb-chat`, then press `Tab`.
- Expected: the two turns that were there before the switch draw again, read from the conversation file rather than held in the view, because a change of bot clears the rows and reads the chosen conversation again (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs`).
- Expected: each head carries the clock time its own message was written at, taken from that message's `at`, so read the shape of the line, the time then two spaces then the speaker, and not a fixed word (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs:44`).

```text
<time>  You
       hi one

<time>  pb-chat
       stub done
```

### Turn 7 -- b on the page opens no bot list and changes nothing

- Action: with the page holding the keys and the composer at rest, press `b`.
- Expected: `b` is no key on the page, so nothing opens, no read starts and the page still shows `pb-chat` with `hi one` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs`). The bots panel and the command menu are the only ways to pick a bot.
- Expected: the status bar names no `b` key.

### Turn 8 -- a typed draft stays on its own bot's page and comes back with it

- Action: press `Enter` to take the keys, type `draft kept`, press `Esc` to leave typing, press `Tab`, press `Down` until the page shows `pb-two`, press `Tab`, then press `Enter` once more to take the keys.
- Expected: leaving typing keeps the draft, which is the arm's stated reason for existing (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs:174`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:762`).
- Expected: the switch does not carry it. `choose_chat_bot` calls `swap_page`, which keeps the page the shown bot holds, draft and all, then puts back the page `pb-two` left behind or opens a fresh page for a bot shown for the first time, and a fresh page clears the draft (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:373`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/tabs.rs:40`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/tabs.rs:154`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/tabs.rs:196`).
- Expected: so `pb-two` draws its own draft, which is empty. The draft is drawn only while the composer holds the keys, and at rest the composer draws `Enter to type` instead.
- Expected: the row reads `❯   Message pb-two` with nothing after it, while `draft kept` is still held on `pb-chat`'s page.

```text
❯   Message pb-two
```

- Expected: walking the panel back to `pb-chat` puts its own page back, and the draft comes back with it. Press `Esc`, then `Tab`, then `Up` until the page shows `pb-chat`, then `Tab`, then `Enter`, and the row reads `❯ draft kept` under `pb-chat`'s tab.

```text
❯ draft kept
```

The two turns of turn 2 stand between the tab strip and this row, and the draft row is the composer's own.

- Expected: name the consequence in the evidence: the draft belongs to the page it was typed on, so `Enter` on `pb-two` would send only what `pb-two`'s draft holds. Clear `pb-chat`'s draft with `Ctrl+U` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs:265`), then press `Esc`, before the next turn.

### Turn 9 -- the @pb-two line sent to pb-chat lands in pb-chat's conversation under pb-two

- Action: with the draft cleared and `pb-chat` shown, press `Enter` to take the keys, type `@pb-two hi there`, then press `Enter`.
- Expected: in the screen `@` at a word start types itself into the draft and opens the at-sign list, which offers `@pb-two` as the name is typed, and the space after the name closes the list and types itself, so every key lands in the draft. The operator's own turn draws as it was typed, never as markdown, so the draft and the turn both read `@pb-two hi there` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs:269`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:1221`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs:40`).
- Expected: the routing happens at the send, in the CLI and not in the pane. The pane runs `bots chat pb-chat --message "@pb-two hi there"`, whose conversation is `pb-chat`, and the address parser splits the leading token, refuses a name with no `BOT.md` as `bot-unknown` and a bare `@pb-two` as `address-without-message`, and returns `pb-two` as the bot the message routes to while the address stays in the stored text (`.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:582`).
- Expected: so the human line is appended to `pb-chat`'s conversation file with `"botId": "pb-two"`, `pb-two`'s run answers it, and the reply is appended to that same file with `"botId": "pb-two"`. The bot recorded as the last one chatted with is `pb-chat`, the conversation's own bot and not the addressed one (`.skilled/bin/bots.cjs:2204`).
- Expected: the two new turns stand under the two that were already there, the reply's head naming `pb-two` while the tab strip still names `pb-chat` in its shown tab. The strip names the conversation and the reply's head names the bot that answered, so that pair is what tells the operator where the line went. The operator's own head still reads `You`, so it says nothing about the bot.

```text
<time>  You
       @pb-two hi there

<time>  pb-two
       stub done
```

- Expected: the two turns of turn 2 stand above these, their heads carrying the time each message was written at.
- Expected: while the send is out the working line takes the bot of the newest human line the pane holds, so it reads `pb-chat · working…` until a read carrying the addressed line lands and `pb-two · working…` after that (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs:42`). Record which name the frame draws.
- Expected: `conversations/at-bot-routing.md` proves the same routing from the CLI alone, so the two scenarios rest on one mechanism and a disagreement between them is a real defect.

### Turn 10 -- the screen is left and both conversations are read

- Action: press `Ctrl+D` twice, the second press while the exit hint stands, then run the two reads of step 3 in the shell.
- Expected: the first `Ctrl+D` draws `Second Ctrl+D quits` at the right end of the status bar and the screen stays open, and the second closes it with the shell prompt back.
- Expected: `chat pb-chat --transcript --json` exits 0 and prints one object with `"version": 1`, `"conversationId": "pb-chat"` and four messages in file order. `hi one` and its reply carry `"botId": "pb-chat"`. `@pb-two hi there` and its reply carry `"botId": "pb-two"`.
- Expected: the two human entries carry the operator's account name in `"by"` and `"runId": null`, because a human message belongs to no run, and both bot entries carry `"by": "bot"`.
- Expected: `chat pb-two --transcript --json` exits 0 and prints one object with `"conversationId": "pb-two"` and two messages, both carrying `"botId": "pb-two"`.
- Expected: neither file holds a line the other conversation drew, so the two bots never shared a message and each read's count matches the conversation it names.

### Expected

- The open frame `No bot chosen.` with `Press Tab and pick one in the bots list.` under it and no tab, then the panel's pick of `pb-chat` with the tab strip reading ` pb-chat × ` and the composer row `❯   Message pb-chat`, then the turns `hi one` under `<time>  You` and `stub done` under `<time>  pb-chat`.
- The bots panel listing `pb-chat` and `pb-two`, and each walk of its highlight showing that bot's page.
- The tab strip naming `pb-two` in its shown tab with the block heading `pb-two · 2 bots ready`, the line `No run yet` and the send line `send to pb-two`, and the composer row `❯   Message pb-two` once it takes the keys back.
- The turns `hi two` and `stub done` under the heads `You` and `pb-two`, then `hi one` and `stub done` under `You` and `pb-chat` again after the switch back.
- The page unchanged after `b`, with no list drawn and no `b` key on the status bar.
- The draft row `❯ draft kept` back on `pb-chat` under its tab while `pb-two` drew its own empty draft, which is the source's per-page draft answer shown on screen.
- The turns `@pb-two hi there` and `stub done` at the foot of `pb-chat`'s own, the reply's head naming `pb-two`.
- `Second Ctrl+D quits` on the first press, the shell prompt after the second, and both reads at `exit=0` with counts `4` and `2` and the `"botId"` values named above.

### Evidence

Copy the open frame on `No bot chosen.`, the panel frame with both bots, the picked frame with its tab strip and composer row, the `pb-two` empty frame before and after its read, the `hi one` turns on both sides of the switch with their heads, the frame after `b`, the empty draft on `pb-two` after the switch and the `draft kept` row back on `pb-chat`, and the addressed turns with the reply's head naming `pb-two`. Note that no notice row stands after the first send, and note whether the working line named `pb-chat` or `pb-two` during the addressed send. Copy both transcript objects whole with their exits, and note that the account name appears in the `"by"` of the human entries and nowhere on the pane.

### Pass / Fail

- **Pass**: each bot draws its own tab on the pane's first row, its own transcript and its own empty state, the reply's head naming the bot that answered, `b` on the page changes nothing, the draft stays on its own bot's page and comes back with it, the addressed reply's head carries `pb-two` and `pb-chat`'s file does too while the conversation stays `pb-chat`'s, and both reads exit 0 with four and two messages.
- **Fail**: a transcript survives a switch, a tab names another bot than the transcript under it, `b` opens a list or changes the bot, the draft crosses the switch, or the addressed line reaches `pb-chat` instead of `pb-two`.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Read the crate table in the 020 terminal UX build spec before running any turn.
2. The screen opens on `No bots installed.` instead of `No bot chosen.`: the first status read listed no bot. Read the two `exit=` lines of the enable step, then `$W/checkout/bots/pb-two/BOT.md`.
3. `b` types a `b` into the draft: the composer is still in the typing context, where a printable key is text. Press `Esc` first, then `b`, and read the typing rows in the key table.
4. `b` opens a list or changes the bot: a key row still binds `b` on the page. Read the page rows in `src/keys/chat.rs`.
5. The panel walk shows a third bot first: the panel lists every bot of the checkout in its groups, so keep pressing until the page shows the bot the turn names.
6. `pb-two`'s pane still draws `hi one`: the transcript was not cleared before the read. Read `clear_transcript` and the two callers that must run before the fetch.
7. The `pb-two` transcript holds the addressed line: it went to the chosen bot instead of the one named in the text. Read the `"botId"` of the human entry in the `pb-chat` transcript and the address parser, then the argv of the send.
8. The addressed reply's head names `pb-chat`: the address never reached the CLI, so the pane sent plain text. Read the `Effect` the send produced and the message text in the file, where the stored text must still begin `@pb-two`.
9. `bots: bot-unknown: pb-two` on the notice row: the checkout holds no `BOT.md` under `$W/checkout/bots/pb-two`, or the enable step failed. Read the two `exit=` lines and the folder before the code.
10. The draft follows the operator to another bot: something carried it across the switch. Read `swap_page` and `capture_page`, where the draft belongs to the page it was typed on, before calling it a screen fault.
11. The tab strip carries a state mark in front of the bot's name: that bot needs you, has failed or has finished a run, and `mark` in `src/components/tab_strip.rs` draws the glyph of that group. A bot with no run yet carries no mark, which is why the picked frame reads as the name and its close mark alone.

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
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/chat.rs` | The chat's two modes and the bots the screen can talk to |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs` | The change of bot, the transcript clear and the arm that leaves typing with the draft kept |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs` | Each turn's head, the time and the speaker, and the text rows under it |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs` | The working line a send in flight draws, named for the bot of the newest human line |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | The prompt row that names what `Enter` does and the bot it sends to |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/welcome.rs` | The empty conversation block, its heading, its last-run line and its key lines |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs` | The `Esc`, `Enter` and `Ctrl+U` rows the turns press, and no row for `b` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | The order the tab strip, the transcript and the composer draw in |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs` | The pane's first row, the open bots' tabs with the shown bot's state mark and close mark |
| `.skilled/bin/bots.cjs` | The chat verb, the conversation id it resolves and the reply it appends |
| `.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts` | The address parser and the conversation file |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor` | The stand-in executor, so no model is called |

The pane's transcript read and its send are [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/003-chat-pane-and-proof/spec.md:138]. The at-bot grammar, the stored prefix and the refusals are [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/001-chat-ux-and-pane-map/spec.md:137].

---

## 5. SOURCE METADATA

- Group: Conversations
- Playbook ID: BOT-083
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `conversations/chat-switch-bot.md`
