---
title: "BOT-077 -- The first chat send draws the human turn, the working line and the reply"
description: "This scenario proves that a first chat send from the composer draws the operator's turn as the row ` ❯ hello there` opening on the prompt mark, the working line ` ✻ Working… (0s)` while the send is out, the reply as the row ` ● stub done` opening on the round reply mark, and that the transcript read after exit holds two messages, `human` then `bot`."
version: 1.0.14.0
---

# BOT-077 -- The first chat send draws the human turn, the working line and the reply

This document is the execution contract for `BOT-077`. It names the keys, the rows and the transcript it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary, makes a throwaway world holding one chat bot, and opens the screen. It opens on the bot page with the bot already chosen and the composer holding the keys, so the operator types `hello there` and presses `Enter` with no other key. The send goes out, the operator's turn stands at once as the row ` ❯ hello there` opening on the prompt mark `❯` over what was typed, with the quiet mark `sending…` at its right end while the send is out, before the bot's file holds the message, the working line stands as a fixed row above the input with one blank row above it and one blank row below it while the send is out, and the reply then draws opening on the round reply mark `●` over `stub done`. The transcript opens on the first row of the terminal. The operator leaves with `Ctrl+D` twice and reads the conversation as JSON, which holds the same two messages, the human one first.

### Why This Matters

The first send is the one an operator uses to find out whether the screen talks to the bot at all. A send that draws nothing, a reply that never lands and a file that holds one message leave three different faults that look the same from the composer, and the operator cannot tell a slow bot from a broken one or a send that never left. The composer's row naming the bot is how the operator knows the line went to the bot they meant, and the read after exit is how they know it was written rather than only drawn.

---

## 2. SCENARIO CONTRACT

- Objective: Prove a first chat send from the composer draws the operator's turn, the working line while the send is out and the bot reply on the page, and that the read after exit holds two messages, `human` then `bot`.
- Real user request: `Send my bot a first message from the screen and show me it answered, then show me the conversation that was saved.`
- Prompt: `Send my bot a first message from the screen and show me it answered, then show me the conversation that was saved.`
- Expected execution process: build the binary, make the world with one chat bot, open the screen on the bot page with the composer holding the keys, type `hello there` and press `Enter`, watch the turns land, leave with `Ctrl+D` twice, then read the transcript as JSON.
- Expected signals: the composer row `❯ Message pb-chat` before the send. The working line ` ✻ Working… (0s)` while the send is out. The operator's turn as the row ` ❯ hello there` opening on the prompt mark. The run's row `<hh:mm>  ✓ done in <n>s` between the two turns. The reply as the row ` ● stub done` opening on the round reply mark. No message count on any row. `exit=0` and one transcript object carrying `"version": 1`, `"conversationId": "pb-chat"` and two messages whose `"role"` values are `human` then `bot`.
- Desired user-visible outcome: the operator sees the line they typed turn into a reply on the page, and finds the same two messages in the file once the screen is gone.
- Pass/fail: PASS if the two turns draw in that order, each opening on its own mark, and the read after exit holds two messages with roles `human` then `bot`. FAIL if a turn is missing, a turn opens on the wrong mark or the read holds another count, order or role.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Send my bot a first message from the screen and show me it answered, then show me the conversation that was saved.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **Executor stand-in.** `pui` and `pbots` put the shipped test executor first on `PATH`, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model. The stub answers every send with the one line `stub done`, so no turn here waits on a model.

> **The size matters.** Open the screen at 80 columns by 24 rows. A conversation takes the whole terminal, so the transcript opens on the first row. The input stands between two rules and grows to 30 percent of the terminal rows, at least five, and two quiet footer lines stand under it. One blank row stands above the composer's top rule from 24 rows on. A terminal under 24 columns or 8 rows draws the too-small line in whichever form fits: `Too small <cols>x<rows> · needs 24x8 · Ctrl+D Exit`, then `Too small · Ctrl+D Exit`, then `Ctrl+D Exit` alone. The rows this scenario reads need the room.

> **A send is fast.** The stub answers in well under a second, so the working line is drawn for a frame at most and a slow eye may never catch it. The turns and the read are the pass. The working line is read from the frame that catches it.

### Commands

Run from the repository root in a POSIX shell. One block, three turns: the block builds the binary and the world once, opens the screen, and reads the transcript once the screen has exited. The second block removes the world.

```bash
# 1. Build the binary once, then a throwaway world with one chat bot.
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui"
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
# 2. Open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
pui
# 3. Read what the scenario changed: the two messages the first send appended.
pbots chat pb-chat --transcript --json; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- the screen opens on the chat with the composer holding the keys

- Action: in the shell where step 1 defined `pui`, run `pui`, and look at the bot page once the first reads have landed.
- Expected: the screen opens on the bot page, and the transcript opens on the first row of the terminal. No row on the page counts the conversation's messages.
- Expected: the welcome block opens the page on its first row while the transcript holds no turn, its heading `pb-chat · 1 bot ready` centred across the transcript and `No run yet` under it, because the bot has not run. It draws no key line under them, because a chosen bot's block gives its last run in place of the keys.
- Expected: the composer's row, between its two rules, reads `❯ Message pb-chat`, the words a composer draws only while it holds the keys. Typing goes to `pb-chat` with no key pressed first.

```text
pb-chat · 1 bot ready
No run yet

❯ Message pb-chat
```

The welcome block opens the page on its first row while the transcript holds no turn, so the block above quotes the welcome rows and the composer row rather than the rows between them.

### Turn 2 -- the typed line goes out and its reply lands

- Action: with the composer focused, type `hello there` and press `Enter` once, then watch the page until the reply lands.
- Expected: while typing, the composer draws the draft as it was typed, `❯ hello there`, and the words `Message pb-chat` give way to it, because the words say what the next key does and the draft is what it acts on.
- Expected: while the send is out, the working line stands as a fixed row above the input, with one blank row above it and one blank row below it at this height of 24 rows. The working line reads ` ✻ Working… (0s)` where the star is one of `✻ ✽ ✶ ✢`, stepping every 250 ms, and the time in brackets counts whole seconds since the send. The operator's turn stands at once as the row ` ❯ hello there` with the quiet mark `sending…` at its right end while the send is out, before the bot's file holds the message.

```text
 ❯ hello there

 ✻ Working… (0s)
```

- Expected: when the send returns, the reply draws under the operator's turn, the blank row between them keeping the reply off the message above, and no count and no conversation title draw anywhere on the page. Each turn opens on its mark hung in the gap before the words: the prompt mark `❯` on the operator's own turn and the round reply mark `●` on a plain reply, and the words of each turn start three cells in, a blank, the mark and a blank, so every wrapped row keeps that column. No head row carries a clock or a speaker name any more; the day line draws the day's name alone and the clock stands on the run row only.
- Expected: once the page has read the run, its row `<hh:mm>  ✓ done in <n>s` stands between the two turns with a blank row above and under it and `Ctrl+T Steps` at its right end, because the newest run keeps a row that leads to its steps.

```text
 ❯ hello there

<hh:mm>  ✓ done in <n>s                  Ctrl+T Steps

 ● stub done
```

- Expected: no row on the page names the speaker or carries the message's clock time, because the band and the mark name the speaker already. No age row stands under a turn.
- Expected: a body this short keeps its newest rows at the bottom of the transcript, so these rows stand just above the blank row over the composer's top rule rather than at the top of the page.
- Expected: watch the notice row, the last body row above the blank row that parts the body from the composer's top rule. `bots-ui` drops the executor's audit note, `[executor-audit] child stdout 10 bytes, not echoed`, before it picks a warning, and on a send that exits 0 a notice may carry only a line the bots CLI wrote itself, marked `bots: `, so after a send that appended both messages no notice row stands and the two messages stay as they are.

### Turn 3 -- the screen is left and the conversation is read

- Action: press `Ctrl+D` twice, the second press while the exit hint stands, then run the read of step 3 in the shell.
- Expected: the first `Ctrl+D` draws `Second Ctrl+D quits` on the first footer line under the input and the screen stays open, and the second closes the screen with the shell prompt back.
- Expected: the read prints one JSON object with `exit=0`, carrying `"version": 1`, `"conversationId": "pb-chat"` and a `messages` array of two entries in the order they were appended.
- Expected: the first entry carries `"role": "human"`, `"text": "hello there"`, the operator's own account name in `"by"` and `"runId": null`, because a human message belongs to no run. The second carries `"role": "bot"`, `"text": "stub done"`, `"by": "bot"` and a `"runId"` naming the run the message answered.

### Expected

- The composer row `❯ Message pb-chat` on the first landed frame.
- The working line ` ✻ Working… (0s)` for the frames the send is out, with one blank row above it and one blank row below it at 24 rows, and the sent line carrying `sending…` at its right end.
- The operator's turn as the row ` ❯ hello there`, then the run's row `<hh:mm>  ✓ done in <n>s`, then the reply as the row ` ● stub done`.
- The notice row's state recorded, whether no notice row stands or one shows the executor audit line with `Enter sends it again`.
- `Second Ctrl+D quits` on the first footer line after the first press, the shell prompt after the second, and `exit=0` with two messages, `human` then `bot`, from the read.

### Evidence

Copy the first landed frame with the composer row. Copy the frame that catches the working line. Copy the frame with the two turns and their marks, and note whether the notice row drew the executor audit line. Copy the whole transcript object with `exit=0`, and note the `"by"` of the human message and the run id the bot message carries.

### Pass / Fail

- **Pass**: the composer holds the keys before the send, the operator's turn and the reply draw in that order, each opening on its own mark, and the read after exit prints `exit=0` with two messages whose roles are `human` then `bot`.
- **Fail**: the send draws no turn, the reply is missing, a turn opens on the wrong mark, or the read holds another count, another order or another role.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Read the crate table in the 020 terminal UX build spec before running any turn.
2. The screen opens on another bot, or the composer names no bot: the first status read has not landed, or it lists no bot. Wait one poll, then read `chat_first_choice` and `welcome_form` for the bot the read lists.
3. No turn draws and the page's rows stand as they did: the send was refused, and a refusal puts the text back in the composer and names its reason on the notice row. Read the draft and the notice row before the transcript.
4. The operator's turn draws and no reply follows it: the run failed or parked. Read the notice row, then the transcript read in the shell, where a bot message beginning `failed:` or `needs you:` is the outcome the run wrote.
5. The transcript holds the operator's turn and no reply under it: one message was appended, or the page drew a read that landed before the reply. The read after exit settles it, because two entries there mean the page drew a stale read.
6. The working line never draws: the stub answered within one frame, so the line stood for less than a tick. Read the line's source before calling it missing, because the row stands only while the shown bot has a run at work.
7. The reply opens on `◇` instead of the round mark `●`: the stored role word is not `bot`, so the page draws a role this build does not know. Read the bot message's `"role"` in the JSON read.
8. The notice row reads `× [executor-audit] child stdout 10 bytes, not echoed · Enter sends it again` after a send that appended both messages: the send's own stderr line became its warning and the page drew it as a failure. Do not press `Enter` to send again, because the two messages are already there and the empty draft sends nothing. Report the row against the notice's warning path.
9. `bots: bot-unknown: pb-chat`: the checkout does not define the bot the config read names. Read `$W/checkout/bots/pb-chat/BOT.md` and the `exit=` of the enable step.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `conversations/chat-first-send-and-reply.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs` | The operator's turn, the reply turn and the mark each opens on, with its tests for the operator turn's inset and the marks a reply opens on |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs` | The working line a run at work draws as a fixed row above the input, with one blank row above it and one blank row below it from 24 rows on |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | The prompt row that names what Enter does and the bot it sends to |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | The order the transcript, the notice row, the composer and the footer lines draw in, with its tests for the turn rows |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs` | The send and its landing |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | Every transcript line the page draws |
| `.skilled/bin/bots.cjs` | The chat verb and the transcript read |

The send the turns prove is [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/002-conversation-runtime-and-chat-verb/spec.md:152]. The message keys, with `runId: null` on a human message and `by: "bot"` on a bot message, are [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/002-conversation-runtime-and-chat-verb/spec.md:154]. The transcript envelope is [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/002-conversation-runtime-and-chat-verb/spec.md:157]. The star frames are in `SHEET` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs` and the 250 ms tick is `WORKING_TICK` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs`.

---

## 5. SOURCE METADATA

- Group: Conversations
- Playbook ID: BOT-077
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `conversations/chat-first-send-and-reply.md`
