---
title: "BOT-080 -- A send to a disabled bot draws the refused turn's closing line and the send's exit line, and the next send after enable works"
description: "This scenario proves that a chat send to a bot a disabled switch holds is refused by the run and not by the verb, so the line lands and the refusal comes back as the turn's closing line ` ✻ Turn stopped after <n>s (<hh:mm>) · disabled` with the send's exit line beside `Enter sends it again` on the notice row, and that after `pbots enable` and a refresh the next send lands `stub done` while the file after exit holds four messages."
version: 1.0.18.0
---

# BOT-080 -- A send to a disabled bot draws the refused turn's closing line and the send's exit line, and the next send after enable works

This document is the execution contract for `BOT-080`. It names the switch, the keys and the rows it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary, makes a throwaway world holding one chat bot, and disables the bot after the enable, so the runtime's disabled switch holds it. The screen opens on the bot page with the bot already chosen and the composer holding the keys, so the operator types `are you there` and presses `Enter` with no other key. The verb does not refuse the send: a disabled bot is read when the run starts, not when the line is sent, so the line is appended, one run is dispatched, and the run is refused under the disabled switch before any executor starts. The drain appends one bot message whose text is `failed: disabled`, the pane closes the turn with the line ` ✻ Turn stopped after <n>s (<hh:mm>) · disabled` and leaves that message out, because the line says the same, and it draws the send's exit line beside `Enter sends it again` on the notice row above the blank row that parts the body from the composer's top rule. The sent line comes back in the draft, because a send whose run failed after the message was appended puts its text back for `Enter` to send again, so the operator clears it with `Ctrl+U` before typing the second line, and the line stays as the newest composer history line.

The operator then enables the bot from a second shell, runs the menu's `refresh` entry in the screen, and the pane redraws the same turn and closing line. The next send lands the stub's reply `stub done`, and the file after exit holds four messages: the line, the refused run's reply, the second line and the reply.

### Why This Matters

A disabled bot is the state an operator creates on purpose and then forgets, and the screen carries no flag for it: the status read this build makes reports the bot `ok` while the switch holds, so the first thing that names the state is the refusal itself. The closing line names the reason word, and the notice row names the send's own exit, so the operator can tell a refused run from a lost line and from a bot that has not answered yet. The line the two classes draw is the other half. A verb refusal, exit 2 or 4, appends nothing and puts the text back in the composer, and a run refusal, exit 1, has already appended the line and puts the text back as well, behind a key that sends it again, so the two are read apart by the closing line the refusal drew rather than by where the text went. The recovery from the run refusal is an enable and a new send, and this scenario clears the returned line rather than sending it twice.

---

## 2. SCENARIO CONTRACT

- Objective: Prove a chat send to a bot a disabled switch holds is refused by the run and not by the verb, so the line lands and the refusal comes back as the turn's closing line ` ✻ Turn stopped after <n>s (<hh:mm>) · disabled` with the send's exit line beside `Enter sends it again` on the notice row, and that after `pbots enable` and a refresh the next send lands its reply.
- Real user request: `Send my bot a message while it is disabled, show me the refusal on the screen, then enable it and show me the next message gets through.`
- Prompt: `Send my bot a message while it is disabled, show me the refusal on the screen, then enable it and show me the next message gets through.`
- Expected execution process: build the binary, make the world with one chat bot, disable the bot after the enable, open the screen at 80 columns by 24 rows with the composer holding the keys, type `are you there` and press `Enter`, read the refused turn's closing line, the line back in the draft and the notice row, clear the draft with `Ctrl+U`, enable the bot from a second shell, press `Esc` and run the menu's `refresh` entry, type `still there?` and send it, watch the reply land, leave with `Ctrl+D` twice, then read the transcript as JSON.
- Expected signals: the transcript opens on the first row of the terminal. The working line ` ✻ Working… (0s)` as a fixed row above the input, with one blank row above it and one blank row below it at 80 columns by 24 rows, while the send is out, and the sent line carrying the quiet mark `sending…` at its right end. The refused turn's closing line ` ✻ Turn stopped after <n>s (<hh:mm>) · disabled`, standing at the end of the turn in place of the refused message. The notice row `× bots: chat --message exited 1: <request id> quarantined: disabled · Enter sends it again`, whose id the row clips with a `…` before the key at 80 columns. The sent line back in the draft as `❯ are you there`, then a bare `❯` once `Ctrl+U` clears it, with that line kept as the newest history line. `bots: pb-chat no longer disabled` with `exit=0` from the second shell and the same turn and closing line redrawn after the menu's `refresh` entry. The reply `stub done` as the row ` ● stub done` opening on the round reply mark, with the refused send's notice row gone and only the blank air row over the composer's top rule left. `exit=0` and one transcript object carrying `"version": 1`, `"conversationId": "pb-chat"` and four messages whose texts are `are you there`, `failed: disabled`, `still there?` and `stub done`.
- Desired user-visible outcome: the operator sees the disabled bot's refusal as a closing line that names the reason and a row that names the send's own exit, enables the bot from a second shell, and finds the next message answered.
- Pass/fail: PASS if the refused turn's closing line, the notice row with the exit line and `Enter sends it again`, the redraw after the enable and the landed reply all draw as named here, and the read after exit holds the four messages. FAIL if the closing line is missing or names another reason word, the notice row is missing or names another line or key, the enable fails, the reply is missing or the file holds another count, order or text.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Send my bot a message while it is disabled, show me the refusal on the screen, then enable it and show me the next message gets through.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **No live state.** The world holds one chat bot of its own under a throwaway folder, with its own state root and account home, so nothing here touches the operator's own bots or conversations. The disable in step 1 writes a switch under that state root and nothing anywhere else.

> **Executor stand-in.** `pui` and `pbots` put the shipped test executor first on `PATH`, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model. The stub answers every send with the one line `stub done`. The refused first send never reaches it, because the disabled switch is read before any executor starts, so no audit note runs for that send.

> **The size matters.** Open the screen at 80 columns by 24 rows. A conversation takes the whole terminal, so the transcript holds every row above the input. On a conversation page the composer stands between its two rules at every height, so a failure keeps its notice row in the body above the composer's top rule at any terminal size, with the blank air row between them from 24 rows on. A terminal under 24 columns or 8 rows draws the too-small line in whichever form fits: `Too small <cols>x<rows> · needs 24x8 · Ctrl+D Exit`, then `Too small · Ctrl+D Exit`, then `Ctrl+D Exit` alone. The longest row this scenario reads is the notice row, and at 80 columns the send's exit line runs past it, because that line names the request the run quarantined. The row clips that id with a `…` and keeps the key label whole.

> **A send is fast.** The refusal reads a switch under the run's lease and the stub answers in well under a second, so the working line is drawn for a frame at most and a slow eye may never catch it. The turns, the closing lines and the notice row are the pass. The working line is read from the frame that catches it.

### Commands

Run from the repository root in a POSIX shell. One block, five turns: the block builds the binary once, disables the bot, opens the screen and reads the conversation once the screen has exited. The command that has to run in a second shell is given in Turn 3, and the second block removes the world.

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
# The switch this scenario proves: the bot is disabled after the enable, so its next run is refused.
pbots disable pb-chat 2>/dev/null; echo "exit=$?"
# 2. Open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
pui
# 5. Read what the scenario changed: the four messages the two sends appended.
pbots chat pb-chat --transcript --json; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- the screen opens on the chat with the bot disabled and the composer holding the keys

- Action: in the shell where step 1 defined `pui`, run `pui`, and look at the bot page once the first reads have landed. Step 1 printed `bots: pb-chat disabled` with `exit=0`, so the switch holds before the screen opens.
- Expected: the screen draws nothing for the disable. The status read this build makes reports the bot `ok` while the switch holds, so the pane looks like any conversation that holds no message.
- Expected: the transcript opens on the first row of the terminal. No row of the page counts the conversation's messages.
- Expected: no row names the open bots or the shown bot above the page: a conversation page draws no tab strip, no pane title row and no schedule line.
- Expected: the start header opens the page on its first rows while the transcript holds no turn: a blank row, the name `bots`, the key rows `/` for commands, `/bots` to see 1 bot, `Ctrl+N` to open the next bot that needs you, `Ctrl+T` to read each step and `Ctrl+D` twice to leave, then the line `pb-chat has no conversation yet. Write a message to start one.`
- Expected: the composer's row, between its two accent rules, is a bare `❯`. At rest the conversation page draws no hint words in the input; the footer's first line names the place and the bot. Typing goes to `pb-chat` with no key pressed first.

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

The start header opens the page on its first rows while the transcript holds no turn, so the block above quotes the header rows and the composer row rather than the rows between them. The composer's top rule is plain and names no bot.

### Turn 2 -- the send to the disabled bot comes back as the refused turn's closing line and the notice row

- Action: with the composer focused, type `are you there` and press `Enter` once.
- Expected: while typing, the composer draws the draft as it was typed, `❯ are you there`, because the words that say what Enter does give way to the text it acts on.
- Expected: while the send is out, the working line stands as a fixed row above the input, with one blank row above it and one blank row below it at this height of 24 rows. The working line reads ` ✻ Working… (0s)`, where the star is one of `✻ ✽ ✶ ✢`, stepping every 250 ms, and the time in brackets counts whole seconds since the send. The sent line stands at once as the operator's own row ` ❯ are you there` at the foot of the transcript, with the quiet mark `sending…` at its right end while the send is out, before the bot's file holds it.

```text
 ❯ are you there

 ✻ Working… (0s)
```

- Expected: the verb appends the line and dispatches one run, and the run is refused under the disabled switch before any executor starts, so no reply of the stub's kind exists for this send. The drain appends one bot message whose text is `failed: disabled`. Once the run is read, the page closes the turn with one quiet line, ` ✻ Turn stopped after <n>s (<hh:mm>) · disabled`, and leaves that message out, because the line says the same. The word is `stopped` and not `failed`, because a refusal under a switch carries no failure class. The reason `disabled` is the switch `pbots disable pb-chat` wrote. Until that read lands the message may draw as a turn that opens on the failed mark, ` × failed: disabled`. The transcript then holds the operator's line and the closing line, and no row of the page counts them.

```text
 ❯ are you there

 ✻ Turn stopped after <n>s (<hh:mm>) · disabled
```

- Expected: no row carries the message's clock time or names the speaker, because the band and the mark name the speaker already and no head row carries a clock — a day line draws only over a page that holds a day other than today — and no age row stands under a turn. The operator's row stands on the page with no side rule framing the pane.
- Expected: the notice row is the last body row above the blank row over the composer's top rule, and it opens on the failed mark `×`, then the send's exit line, then the separator and the key. The exit line is the CLI's `bots: chat --message exited 1` and then the sentence the send's own stderr carried, which is `bots: <request id> quarantined: disabled`, because the verb names the request it quarantined and the cause before it returns its exit. The working line the send wrote first is dropped, so that sentence is what the row carries. The request id takes the line past the row's width at 80 columns, so the row clips the id with a `…` before the separator. The key label reads `Enter sends it again`, because the chat is still typing.

```text
× bots: chat --message exited 1: <request id>… · Enter sends it again
```

- Expected: the send appended the line and the run then failed under the switch, so the line comes back in front of the draft: the composer draws `❯ are you there` and `Enter` sends that line again. The notice row keeps its key while a draft is there for `Enter` to send. The line is the newest composer history line too, so `Up` recalls it once it has left the draft.
- Action: press `Ctrl+U` once, the key that clears the whole draft, and read the composer and the notice row.
- Expected: the draft is empty and the composer is a bare `❯` again. The notice row keeps the refused send's line and drops its key label, so it reads `bots: chat --message exited 1: <request id> quarantined: disabled` with no failed mark in front of it, and the mark and the key leaving give the sentence the whole row, so the whole id shows and the `…` cuts the cause word instead. The resend key stands only while a draft is there for `Enter` to send.

### Turn 3 -- a second shell enables the bot and a refresh reads the conversation again

- Action: leave the screen running and, in a second terminal, run the enable from the repository root. The path in `W` is the one the first shell printed after `world:` at step 1.

```bash
# Second shell, from the repository root. W is the path the first shell printed after `world:`.
W="<world path from the first shell>"
node .skilled/bin/bots.cjs enable pb-chat --repo "$W/checkout" 2>/dev/null; echo "exit=$?"
```

- Expected: the enable prints `bots: pb-chat no longer disabled` with `exit=0`, so the switch that held the bot is gone. The world's own config names the state root, so the enable needs `--repo` and nothing else from the first shell.
- Expected: the screen draws nothing new for the enable. A switch is read when a run starts, not pushed to a running screen, so the pane is unchanged until the operator acts.
- Action: back in the screen, press `Esc` once, then press `Ctrl+P`, type `refresh` and press `Enter`.
- Expected: `Ctrl+U` left the composer typing with an empty draft, so `Esc` leaves typing first. At rest the row the composer draws is a bare `❯`, and the notice row's key comes back with the mode as `Enter Type`, because at rest `Enter` focuses the composer rather than sending.

```text
 ❯
```

- Expected: the menu's `refresh` entry, whose words are `read everything again now`, reads every surface again, the transcript included. The pane redraws the same turn and closing line, because a refresh reads, it does not clear a send's line: the notice row keeps standing with the exit line and the key, back as `Enter Type` while the chat is at rest.

### Turn 4 -- the next send after the enable lands its reply

- Action: press `Enter` once, type `still there?`, then press `Enter` once.
- Expected: the first `Enter` puts the composer in typing mode, and the row is a bare `❯` again. The notice row's key leaves while the draft is empty and returns as `Enter sends it again` on the first typed letter, because the resend key stands only while a draft is there for `Enter` to send. The draft then draws as it is typed, `❯ still there?`.
- Expected: while the send is out, the transcript holds the turn and the closing line it read, the sent line stands at once as the operator's own row ` ❯ still there?` at the foot with the quiet mark `sending…` at its right end, and the working line stands as a fixed row above the input, with one blank row above it and one blank row below it at this height of 24 rows.

```text
 ✻ Turn stopped after <n>s (<hh:mm>) · disabled

 ❯ still there?

 ✻ Working… (0s)
```

- Expected: this run is not refused, because the switch is gone. The stub answers `stub done`, the drain appends one bot message for the answer, and the turn opens on the round reply mark `●`, the fourth message the file will hold. The turn that answered closes with the line ` ✻ Turn took <n>s (<hh:mm>)` under the reply. The refused turn keeps its closing line, ` ✻ Turn stopped after <n>s (<hh:mm>) · disabled`.

```text
 ❯ are you there

 ✻ Turn stopped after <n>s (<hh:mm>) · disabled

 ❯ still there?

 ● stub done

 ✻ Turn took <n>s (<hh:mm>)
```

- Expected: the notice row is cleared. A send that exits 0 keeps no warning of its own, and an executor's audit note is dropped before a warning is picked, because the note reports how much child output the run kept back and never a failure to show. So no notice row stands above the blank row over the composer's top rule, with no failed mark and no `Enter sends it again` on any row.
- Expected: the row's presence, not its mark, is what tells the two sends apart. The refused first send wrote no audit note, because no executor started, so its exit line stood on the row until this send cleared it. A row that offers a key draws the failed mark whatever its line means, so the mark the refusal drew was no verdict on the send. Read the transcript to judge a send.
- Expected: the draft is empty again, because a send that exits 0 puts nothing back, so the composer is a bare `❯`.

### Turn 5 -- the screen is left and the conversation is read

- Action: press `Ctrl+D` twice, the second press while the exit hint stands, then run the read of step 5 in the shell.
- Expected: the first `Ctrl+D` draws `Second Ctrl+D quits` on the first footer line and the screen stays open, and the second closes the screen with the shell prompt back.
- Expected: the read prints one JSON object with `exit=0`, carrying `"version": 1`, `"conversationId": "pb-chat"` and a `messages` array of four entries in the order they were appended, so the refused run's reply was kept rather than rolled back.
- Expected: the first entry carries `"role": "human"`, `"text": "are you there"`, the operator's own account name in `"by"` and `"runId": null`, because a human message belongs to no run. The second carries `"role": "bot"`, `"text": "failed: disabled"`, `"by": "bot"` and a `"runId"` naming the run the switch refused. The third is the second human line, a new message with a new id. The fourth carries `"role": "bot"`, `"text": "stub done"`, `"by": "bot"` and the second run's id.

```text
"role": "human", "text": "are you there"
"role": "bot", "text": "failed: disabled"
"role": "human", "text": "still there?"
"role": "bot", "text": "stub done"
```

The block above is the four messages reduced to the two keys this scenario reads, in the order the object prints them, not a copy of the object's layout.

### Expected

- The composer row a bare `❯` between its two rules in the first landed frame, with no row that names the switch and no row that counts the messages.
- The working line ` ✻ Working… (0s)` for the frames the first send is out.
- The refused turn's closing line ` ✻ Turn stopped after <n>s (<hh:mm>) · disabled`, standing at the end of the turn in place of the refused message.
- The notice row `× bots: chat --message exited 1: <request id> quarantined: disabled · Enter sends it again` on the last body row above the blank row over the composer's top rule, with the id clipped by a `…` before the key.
- The sent line back in the draft as `❯ are you there`, then `Ctrl+U` clearing it to a bare `❯` and the row dropping its key, so the whole id shows and the `…` cuts the cause word.
- `bots: pb-chat no longer disabled` with `exit=0` from the second shell, then the same turn and closing line redrawn after `Esc` and the menu's `refresh` entry, with the row's key back as `Enter Type` at rest.
- The reply `stub done` as the row ` ● stub done`, with the refused send's notice row gone and only the blank air row over the composer's top rule left.
- `Second Ctrl+D quits` on the first footer line on the first press, the shell prompt after the second, and `exit=0` with four messages in the order human, bot, human, bot, whose texts are `are you there`, `failed: disabled`, `still there?` and `stub done`.

### Evidence

Copy the first landed frame with the transcript on its first row and the composer row between its two rules. Copy the frame that catches the working line. Copy the frame with the refused turn's closing line, the line back in the draft and the notice row whole, and note the quarantine sentence the exit line carries after its colon and the `…` the row puts in the id. Copy the frame after `Ctrl+U`, with the composer a bare `❯` and the row's key gone. Copy the second shell's enable output with its exit. Copy the frame after the refresh, with the row's key back as `Enter Type`. Copy the frame with four messages and the reply, and note that no notice row stands above the blank air row over the composer's top rule. Copy the whole transcript object with `exit=0`, and note the `"by"` of the human messages and the two run ids the bot messages carry.

### Pass / Fail

- **Pass**: the refused send draws its turn's closing line ` ✻ Turn stopped after <n>s (<hh:mm>) · disabled` and its notice row with the exit line and `Enter sends it again`, the sent line comes back in the draft and `Ctrl+U` clears it to a bare `❯`, the enable prints `bots: pb-chat no longer disabled`, the refresh redraws the same rows, the next send lands `stub done` with no notice row above the blank air row over the composer's top rule, and the read after exit prints `exit=0` with four messages whose texts are `are you there`, `failed: disabled`, `still there?` and `stub done`.
- **Fail**: the closing line is missing or names another reason word, the notice row is missing or names another line or key, the line does not come back in the draft, the enable fails or prints another word, the reply is missing, a notice row still stands after the reply, or the file holds another count, another order or another text.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the app crate is missing. Check that the checkout holds `.skilled/skills/system-skilled-bots/app/` before running any turn.
2. No notice row after a refused send: on a conversation page the composer stands between its rules at every height, so the row always has its place in the body above the composer's top rule, above the blank air row from 24 rows on, and the terminal's height is never the cause. A refusal the transcript already shows as a failed turn is not said a second time on the row, so read the refused turn's closing line and the send's exit line before calling the row missing.
3. The row reads `bots: chat --message exited 1: ` and the turn lands as `failed:`: the recursion guard failed the dispatch because the screen ran inside an AI session, and a chat send reports that as a failed run, never as exit 3. Run it from a plain terminal.
4. The turn reads `failed: paused`: the bot was paused rather than disabled, so the word names the switch that holds it. The screen flow is the same either way; only the reason word differs.
5. The turn reads another reason than `disabled`, such as `routine-fatigued`: a bot the fatigue threshold switched off reports its own cause. Read the reason word against the switch that is set in the world's state root.
6. The start header still stands and the row names a refusal sentence: the send appended nothing, which is exit 2 or 4, so the text came straight back to the draft. Read the sentence, then press `Enter` to send the kept line again without recalling it.
7. The row's sentence names another request or another cause than `quarantined: disabled`: the exit line carries the sentence the send's stderr wrote, so another sentence means the run took another route. Read the sentence against the switch the world's state root holds. An executor's audit note is never that sentence, because the screen drops it before a warning is picked.
8. The next send still draws `failed: disabled` after the enable: the enable ran against another checkout, or `W` in the second shell is not the path the first shell printed. Compare the two, then enable and send again.
9. Pressing `Enter` right after `Ctrl+U` sends nothing: the clear emptied the draft. Press `Up` first, which recalls the line, or type the new line.
10. The mark draws as `x`, the bullet as `+` and the separator as `-`: the screen is in its `--ascii` form, so every glyph falls back. Run without `--ascii`.
11. The working line never appears: the refusal and the stub answer in milliseconds, so the send can return before a frame draws the line. Read the line's source before calling it missing, because the row stands only while the shown bot has a run at work, a send from this page included.
12. The first footer line holds `✓ pb-chat done` at its left end for five seconds after a run finishes: a run that just finished holds those words, and the refusal's own words stay on the turn and the notice row, which are the rows this scenario reads.
13. The page names neither the conversation's own title nor a count of its messages: the transcript opens on the first row, so the pass reads the turns the transcript holds. The title `are you there` that the list read derives from the conversation's first human line stands in the Detail panel's `title` field, and the count stands in its `messages` field, which the menu's `fields` entry opens under the transcript.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `conversations/chat-refused-send.md` | Canonical per-feature execution contract |
| [../../skilled-bot-execution/feature-catalog/conversations/bot-conversations.md](../../skilled-bot-execution/feature-catalog/conversations/bot-conversations.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/components/turn.rs` | The `×` mark a reply whose text begins `failed: ` opens on, and the prompt mark the operator's own turn opens on |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs` | The notice row's mark, its clipped sentence, the separator and the key label, and the row's place above the blank row over the composer |
| `.skilled/skills/system-skilled-bots/app/src/update/chat.rs` | `on_chat_sent` puts the text back for a run that failed after the message was appended and for a send that appended nothing, and `ChatClear` empties a draft for `Ctrl+U` |
| `.skilled/skills/system-skilled-bots/app/src/layout/chat.rs` | `chat_notice` picks the line and the key |
| `.skilled/skills/system-skilled-bots/app/src/state/chat.rs` | `notice_key_label` renames the key with the mode |
| `.skilled/skills/system-skilled-bots/app/src/update/reads.rs` | `refresh` reads again without clearing a send's line |
| `.skilled/skills/system-skilled-bots/app/src/cli/write.rs` | The chat send's exit classes, where exit 2 and 4 mean nothing was appended, the exit line the row draws, and the audit note `without_progress` drops before a warning is picked |
| `.skilled/skills/system-skilled-bots/app/src/components/composer.rs` | The composer between two rules: a bare `❯` at rest, hint words only while a refusal holds it or a question of the bot waits |
| `.skilled/skills/system-skilled-bots/app/src/components/timeline_event.rs` | The line that closes a turn, ` ✻ Turn stopped after <n>s (…) · disabled` for the refused run, with the facts that give way on a narrow row |
| `.skilled/skills/system-skilled-bots/app/src/components/schedule_line.rs` | The schedule line a previewed bot page draws, absent from a conversation page |
| `.skilled/skills/system-skilled-bots/app/src/components/detail_block.rs` | The Detail panel the menu's `fields` entry opens under the transcript, carrying the conversation's `title` and its `messages` count |
| `.skilled/skills/system-skilled-bots/app/src/components/working_line.rs` | The working line a run at work draws as a fixed row above the input, with one blank row above it and one blank row below it from 24 rows on |
| `.skilled/skills/system-skilled-bots/app/src/keys/chat.rs` | The `Enter Type`, `Esc Read`, `Up` history, `Ctrl+U Clear` and `Ctrl+D Exit` rows |
| `.skilled/bin/bots.cjs` | `sendMessage` appends the line, drains the request and returns the run's exit |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | The disabled switch read under the run's lease that refuses the run before any executor starts |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | The single appender: a quarantined chat request appends the bot message whose text is `failed: <reason>` |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | The audit note and byte count a run writes to stderr, which the screen drops before a warning is picked |

---

## 5. SOURCE METADATA

- Group: Conversations
- Playbook ID: BOT-080
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `conversations/chat-refused-send.md`
