---
title: "BOT-077 -- The first chat send draws the human turn, the working line and the reply"
description: "This scenario proves that a first chat send from the composer draws the operator's turn as the head row `<hh:mm>  You` over `hello there`, the working line `<hh:mm>  ⠋ working 0s` while the send is out, the reply as the head row `<hh:mm>  pb-chat` over `stub done` under the tab strip holding `pb-chat` and its close mark, and that the transcript read after exit holds two messages, `human` then `bot`."
version: 1.0.12.0
---

# BOT-077 -- The first chat send draws the human turn, the working line and the reply

This document is the execution contract for `BOT-077`. It names the keys, the rows and the transcript it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary, makes a throwaway world holding one chat bot, and opens the screen. It opens on the bot page with the bot already chosen and the composer holding the keys, so the operator types `hello there` and presses `Enter` with no other key. The send goes out, the working line stands where the reply will land while it is out, and the two turns then draw: the operator's head row with the clock time and `You` over what was typed, then the reply's head row naming `pb-chat` over `stub done`, under the pane's first row, the tab strip holding `pb-chat` and its close mark. The operator leaves with `Ctrl+D` twice and reads the conversation as JSON, which holds the same two messages, the human one first.

### Why This Matters

The first send is the one an operator uses to find out whether the screen talks to the bot at all. A send that draws nothing, a reply that never lands and a file that holds one message leave three different faults that look the same from the composer, and the operator cannot tell a slow bot from a broken one or a send that never left. The head row over the reply is how the operator knows the line went to the bot they meant, and the read after exit is how they know it was written rather than only drawn.

---

## 2. SCENARIO CONTRACT

- Objective: Prove a first chat send from the composer draws the operator's turn, the working line while the send is out and the bot reply under the pane's first row, the tab strip holding `pb-chat` and its close mark, and that the read after exit holds two messages, `human` then `bot`.
- Real user request: `Send my bot a first message from the screen and show me it answered, then show me the conversation that was saved.`
- Prompt: `Send my bot a first message from the screen and show me it answered, then show me the conversation that was saved.`
- Expected execution process: build the binary, make the world with one chat bot, open the screen on the bot page with the composer holding the keys, type `hello there` and press `Enter`, watch the turns land, leave with `Ctrl+D` twice, then read the transcript as JSON.
- Expected signals: the composer row `❯ Message pb-chat` before the send. The working line `<hh:mm>  ⠋ working 0s` while the send is out. The operator's turn as the head row `<hh:mm>  You` over the row `       hello there`. The run's row `<hh:mm>  ✓ done in <n>s` between the two turns. The reply as the head row `<hh:mm>  pb-chat` over the row `       stub done`. The pane's first row holding the tab strip `pb-chat ×`, the open bot's name and its close mark, with no message count on any row. `exit=0` and one transcript object carrying `"version": 1`, `"conversationId": "pb-chat"` and two messages whose `"role"` values are `human` then `bot`.
- Desired user-visible outcome: the operator sees the line they typed turn into a reply under the tab strip that holds the open bot's name and its close mark, and finds the same two messages in the file once the screen is gone.
- Pass/fail: PASS if the two turns draw in that order with their head rows over their own words under the tab strip on the pane's first row and the read after exit holds two messages with roles `human` then `bot`. FAIL if a turn is missing, the strip names another bot, a head row names another bot or the read holds another count, order or role.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Send my bot a first message from the screen and show me it answered, then show me the conversation that was saved.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **Executor stand-in.** `pui` and `pbots` put the shipped test executor first on `PATH`, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model. The stub answers every send with the one line `stub done`, so no turn here waits on a model.

> **The size matters.** Open the screen at 80 columns by 24 rows. A body of 8 text rows or fewer draws the composer as one bare row with no rules, and a terminal under 24 columns or 8 rows draws `Too small · Ctrl+D Exit` alone, so the rows this scenario reads need the room.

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
- Expected: the screen opens on the bot page, and the pane's first row holds the tab strip, which reads ` pb-chat ×`, the chosen bot's name and its close mark and nothing more. No row on the pane counts the conversation's messages.
- Expected: the welcome block stands under the strip while the transcript holds no turn, its heading `pb-chat · 1 bot ready` over the line `No run yet`, because the bot has not run. It draws no key line under them, because a chosen bot's block gives its last run in place of the keys, which the footer already lists.
- Expected: the composer's row, between its two grey rules, reads `❯ Message pb-chat`, the words a composer draws only while it holds the keys. Typing goes to `pb-chat` with no key pressed first.

```text
 pb-chat ×

❯ Message pb-chat
```

The welcome block stands between the strip and the composer row, so the block above quotes the strip on the pane's first row and the composer row rather than adjacent rows.

### Turn 2 -- the typed line goes out and its reply lands

- Action: with the composer focused, type `hello there` and press `Enter` once, then watch the pane until the reply lands.
- Expected: while typing, the composer draws the draft as it was typed, `❯ hello there`, and the words `Message pb-chat` give way to it, because the words say what the next key does and the draft is what it acts on.
- Expected: while the send is out, the transcript holds one row, the working line where the reply will land, and the tab strip above keeps the open bot's name alone. The working line reads `<hh:mm>  ⠋ working 0s` where the mark is one of `⠋ ⠙ ⠹ ⠸ ⠼ ⠴ ⠦ ⠧ ⠇ ⠏`, stepping every 250 ms, and the elapsed label counts whole seconds since the send.

```text
 pb-chat ×

<hh:mm>  ⠋ working 0s
```

- Expected: when the send returns, both turns draw, the blank row between them keeping the reply off the message above, and the tab strip on the pane's first row keeps the open bot's name alone, because it takes no title from the conversation and counts no turn. Each turn opens on a head row carrying the message's clock time in its own column, two spaces and then the speaker, `You` on the operator's turn and `pb-chat` on the reply, and the words of each turn start on the speaker's column under it. A plain reply draws no mark of its own.
- Expected: once the page has read the run, its row `<hh:mm>  ✓ done in <n>s` stands between the two turns with a blank row above and under it and `Ctrl+T Steps` at its right end, because the newest run keeps a row that leads to its steps.

```text
 pb-chat ×

<hh:mm>  You
       hello there

<hh:mm>  ✓ done in <n>s                  Ctrl+T Steps

<hh:mm>  pb-chat
       stub done
```

- Expected: `You` names the operator's own turn whatever login ran the screen, because a head row draws the speaker and never the actor the message's `by` key keeps. `<hh:mm>` is the message's own clock time on the operator's clock, so each turn carries the hour and minute it was written and no age row stands under it.
- Expected: a body this short keeps its newest rows at the bottom of the transcript, so these rows stand just above the composer rather than at the top of the pane.
- Expected: watch the notice row, the row directly above the composer's top rule. `bots-ui` drops the executor's audit note, `[executor-audit] child stdout 10 bytes, not echoed`, before it picks a warning, and on a send that exits 0 a notice may carry only a line the bots CLI wrote itself, marked `bots: `, so after a send that appended both messages the row stands empty and the two messages stay as they are.

### Turn 3 -- the screen is left and the conversation is read

- Action: press `Ctrl+D` twice, the second press while the exit hint stands, then run the read of step 3 in the shell.
- Expected: the first `Ctrl+D` draws `Second Ctrl+D quits` at the right end of the status bar and the screen stays open, and the second closes the screen with the shell prompt back.
- Expected: the read prints one JSON object with `exit=0`, carrying `"version": 1`, `"conversationId": "pb-chat"` and a `messages` array of two entries in the order they were appended.
- Expected: the first entry carries `"role": "human"`, `"text": "hello there"`, the operator's own account name in `"by"` and `"runId": null`, because a human message belongs to no run. The second carries `"role": "bot"`, `"text": "stub done"`, `"by": "bot"` and a `"runId"` naming the run the message answered.

### Expected

- The composer row `❯ Message pb-chat` on the first landed frame, with the tab strip `pb-chat ×` on the pane's first row above it.
- The working line `<hh:mm>  ⠋ working 0s` for the frames the send is out, with the tab strip `pb-chat ×` unchanged above it.
- The operator's turn as the head row `<hh:mm>  You` over `hello there`, then the run's row `<hh:mm>  ✓ done in <n>s`, then the reply as the head row `<hh:mm>  pb-chat` over `stub done`, both under the same tab strip `pb-chat ×` that holds the open bot's name alone.
- The notice row's state recorded, whether it stands empty or shows the executor audit line with `Enter sends it again`.
- `Second Ctrl+D quits` at the right end of the status bar on the first press, the shell prompt after the second, and `exit=0` with two messages, `human` then `bot`, from the read.

### Evidence

Copy the first landed frame with the tab strip and the composer row. Copy the frame that catches the working line. Copy the frame with the two turns and their head rows, and note whether the notice row drew the executor audit line. Copy the whole transcript object with `exit=0`, and note the `"by"` of the human message against the `You` over its turn and the run id the bot message carries.

### Pass / Fail

- **Pass**: the composer holds the keys before the send, the operator's turn and the reply draw in that order with their head rows under the tab strip `pb-chat ×` on the pane's first row, and the read after exit prints `exit=0` with two messages whose roles are `human` then `bot`.
- **Fail**: the send draws no turn, the reply is missing, the strip names another bot, a head row names another bot, or the read holds another count, another order or another role.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Read the crate table in the 020 terminal UX build spec before running any turn.
2. The screen opens on another tab, or the composer names no bot: the first status read has not landed, or it lists no bot. Wait one poll, then read `chat_first_choice` and `welcome_form` for the bot the read lists.
3. No turn draws and the pane's rows stand as they did: the send was refused, and a refusal puts the text back in the composer and names its reason on the notice row. Read the draft and the notice row before the transcript.
4. The operator's turn draws and no reply follows it: the run failed or parked. Read the notice row, then the transcript read in the shell, where a bot message beginning `failed:` or `needs you:` is the outcome the run wrote.
5. The transcript holds the operator's turn and no reply under it: one message was appended, or the pane drew a read that landed before the reply. The read after exit settles it, because two entries there mean the pane drew a stale read.
6. The working line never draws: the stub answered within one frame, so the line stood for less than a tick. Read the line's source before calling it missing, because the row is built only while the send is out.
7. The reply opens on `◇` instead of no mark at all: the stored role word is not `bot`, so the pane draws a role this build does not know. Read the bot message's `"role"` in the JSON read.
8. The notice row reads `× [executor-audit] child stdout 10 bytes, not echoed · Enter sends it again` after a send that appended both messages: the send's own stderr line became its warning and the pane drew it as a failure. Do not press `Enter` to send again, because the two messages are already there and the empty draft sends nothing. Report the row against the notice's warning path.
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
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs` | The operator's turn, the reply turn and the head row over each, with its tests for the operator turn's inset and the marks a reply opens on |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs` | The working line a send in flight draws where the reply will land |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | The prompt row that names what Enter does and the bot it sends to |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs` | The tab strip on the pane's first row, one tab per open bot with its close mark |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | The order the pane title, the transcript, the notice row and the composer draw in, with its tests for the title and the turn rows |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs` | The send and its landing |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | Every transcript line the pane draws |
| `.skilled/bin/bots.cjs` | The chat verb and the transcript read |

The send the turns prove is [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/002-conversation-runtime-and-chat-verb/spec.md:152]. The message keys, with `runId: null` on a human message and `by: "bot"` on a bot message, are [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/002-conversation-runtime-and-chat-verb/spec.md:154]. The transcript envelope is [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/002-conversation-runtime-and-chat-verb/spec.md:157]. The spinner frames and the 250 ms tick are [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/spec.md:114].

---

## 5. SOURCE METADATA

- Group: Conversations
- Playbook ID: BOT-077
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `conversations/chat-first-send-and-reply.md`
