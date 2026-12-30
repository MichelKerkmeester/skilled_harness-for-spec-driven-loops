---
title: "BOT-081 -- A failed chat send draws the failed turn's closing line and the notice row, and the resend lands the reply"
description: "This scenario proves that a chat send whose executor prints `partial output` to stderr and exits 1 draws the failed turn's closing line ` ✻ Turn failed after <n>s (<hh:mm>) · /ask why for the reason` in place of the failed message, puts the send's exit line beside `Enter sends it again` on the notice row above the blank row over the composer's top rule, keeps the sent line in the draft and in the history, so a `Ctrl+U` clear followed by `Up` brings it back, and that the resend against a succeeding stand-in lands the plain reply ` ● The report is ready.` while the file after exit holds four messages with the failed reply and the good reply both kept."
version: 1.0.21.0
---

# BOT-081 -- A failed chat send draws the failed turn's closing line and the notice row, and the resend lands the reply

This document is the execution contract for `BOT-081`. It names the send, the keys and the rows it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary, makes a throwaway world holding one chat bot, and writes a stand-in `codex` that prints `partial output` to its stderr and exits 1 without printing a reply. The screen opens on the bot page with the bot already chosen and the composer holding the keys, so the operator types `run the report` and presses `Enter` with no other key. The runtime appends the human message, dispatches the run, the executor exits 1, and the run appends one bot message whose text is `failed: crash`. The pane closes the turn with the line ` ✻ Turn failed after <n>s (<hh:mm>) · /ask why for the reason` and leaves that message out, because the line says the same, and it draws the send's exit line with `Enter sends it again` on the notice row above the blank row that parts the body from the composer's top rule. The failed send puts the line back in the draft, so `Enter` is what sends it again with no recall. `Ctrl+U` clears that draft and leaves the line as the newest history line, so `Up` is what brings it back onto the screen.

The operator then swaps the stand-in, from a second shell, for one that prints `$W/reply.md`, presses `Ctrl+U`, then `Up` and `Enter` in the screen, and the line goes out again. This time the run completes, the transcript gains the plain reply `The report is ready.`, and the notice row is gone, because the only line that send wrote to stderr was the executor's audit note, which the screen drops. The operator leaves with `Ctrl+D` twice and reads the conversation as JSON, which holds four messages: the line, the failed reply, the line again and the reply.

### Why This Matters

A failed run is the moment the screen has the least to show and the operator has the most to guess. The closing line says only that the turn failed, and the words on the notice row are the one place the send's own exit line reaches the operator, because the CLI wrote it to a temporary stderr file that the screen then removes. A send that drew no row would look like a bot that had not answered yet, and an operator would sit in front of a screen that had already given up.

The resend is the other half. A failed run is not a lost message: the line is still in the draft and in the composer's history, so `Enter` sends it again with no recall, and a second run appends a second reply. Reading the file after exit is how the operator learns that the failed reply was kept rather than rolled back, because a transcript that quietly dropped a failed turn would read as a conversation that had never failed at all.

---

## 2. SCENARIO CONTRACT

- Objective: Prove a chat send whose run failed draws the failed turn's closing line and the notice row with the send's exit line and `Enter sends it again`, that the sent line is kept for a resend, and that the resend against a working executor lands its reply with both replies kept in the file.
- Real user request: `Send my bot a line, show me the failure on the screen when the run fails, then send the same line again once the executor works and show me both replies were kept.`
- Prompt: `Send my bot a line, show me the failure on the screen when the run fails, then send the same line again once the executor works and show me both replies were kept.`
- Expected execution process: build the binary, make the world with one chat bot, write the stand-in that fails every run, open the screen at 120 columns by 30 rows with the composer holding the keys, type `run the report` and press `Enter`, read the failed turn's closing line and the notice row, swap the stand-in from a second shell for one that prints `$W/reply.md`, press `Ctrl+U`, then `Up` and `Enter`, watch the reply land, leave with `Ctrl+D` twice, then read the transcript as JSON.
- Expected signals: the working line ` ✻ Working… (0s)` while the send is out. The failed turn's closing line ` ✻ Turn failed after <n>s (<hh:mm>) · /ask why for the reason`, standing at the end of the turn in place of the failed message. The notice row `× bots: chat --message exited 1: rq-<request id> quarantined: crash · Enter sends it again`, the whole exit line drawing at this width with no cut. The kept draft `❯ run the report`, the composer's empty input row a bare `❯` inside its frame once `Ctrl+U` clears that draft, then the draft `❯ run the report` back after `Up`. The reply as the row ` ● The report is ready.` opening on the round reply mark, with no notice row and `✓ pb-chat done` on the first footer line. `exit=0` and one transcript object carrying `"version": 1`, `"conversationId": "pb-chat"` and four messages whose texts are `run the report`, `failed: crash`, `run the report` and `The report is ready.`.
- Desired user-visible outcome: the operator sees the failed send as a closing line and a line that says why, clears that draft, recalls the line with `Up` and sends it again, and finds both replies in the file once the screen is gone.
- Pass/fail: PASS if the failed turn's closing line, the notice row with the exit line and `Enter sends it again`, the kept draft, the landed reply and the four stored messages all draw and read as named here. FAIL if the closing line is missing, the notice row is missing or names another line or key, the line is gone from the draft after the failed send, `Up` after a `Ctrl+U` clear brings nothing back, the reply is missing or the file holds another count, order or text.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Send my bot a line, show me the failure on the screen when the run fails, then send the same line again once the executor works and show me both replies were kept.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **No live state.** The world holds one chat bot of its own under a throwaway folder, with its own state root and account home, so nothing here touches the operator's own bots or conversations.

> **Executor stand-in.** `pui` and `pbots` put the world's `bin` and the shipped test executor first on `PATH`, so `runtime: {kind: cli-codex}` resolves to the stand-in this scenario writes rather than to a model. The first stand-in prints one line to its stderr and exits 1, so the send appends a failed turn.

> **The size matters.** Open the screen at 120 columns by 30 rows. A conversation takes the whole terminal, the bots list opening as a layer over it rather than a column beside it, so the page is 120 columns wide and the transcript holds every row above the input. The notice row spends two cells on the failed mark and twenty-four on the separator and the key label, so the reason it carries gets 94 cells, and the send's whole exit line, 85 cells with the request id's thirty-two hex cells, draws with no cut and no ellipsis. On a conversation page the composer stands between its two accent rules at every height, so the notice row keeps its place in the body above the composer's top rule at any terminal size, with the blank air row between them from 24 rows on, and a failure's line never moves to the footer.

### Commands

Run from the repository root in a POSIX shell. One block, five turns: the block builds the binary once, writes the failing stand-in, opens the screen and reads the conversation once the screen has exited. The command that has to run in a second shell is given in Turn 3, and the second block removes the world.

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
# The stand-in for this scenario: it prints one line to stderr and exits 1 instead of a reply.
printf '#!/bin/sh\nif [ "$1" = "--version" ]; then echo "codex-cli 0.0-standin"; exit 0; fi\ncat >/dev/null\necho "partial output" >&2\nexit 1\n' > "$W/bin/codex" && chmod +x "$W/bin/codex"
# 2. Open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
pui
# 5. Read what the scenario changed: the four messages the two sends appended.
pbots chat pb-chat --transcript --json; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- the screen opens on the chat with the composer holding the keys

- Action: in the shell where step 1 defined `pui`, run `pui`, and look at the bot page once the first reads have landed.
- Expected: the screen opens on the bot page, and the transcript opens on the first row of the terminal. No row counts the conversation's messages.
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

### Turn 2 -- the run fails and the pane draws the failed turn's closing line and the notice row

- Action: with the composer focused, type `run the report` and press `Enter` once.
- Expected: while typing, the composer draws the draft as it was typed, `❯ run the report`, because the words that say what Enter does give way to the text it acts on.
- Expected: while the send is out, the working line stands as a fixed row above the input, with one blank row above it and one blank row below it at this height of 30 rows. The page draws no tab strip, so no tab gains the working mark `◐`. The working state shows on the working line alone. The working line reads ` ✻ Working… (0s)`, where the star is one of `✻ ✽ ✶ ✢`, stepping every 250 ms, and the time in brackets counts whole seconds since the send. The operator's turn stands at once as the row ` ❯ run the report` with the quiet mark `sending…` at its right end while the send is out, before the bot's file holds the message.

```text
 ❯ run the report

 ✻ Working… (0s)
```

- Expected: the stand-in exits 1 without printing a reply, so the run appends one bot message whose text is `failed: crash`, the reason the run recorded for a child that exited with a status other than 0. Once the run is read, the page closes the turn with one line in the failed ink, ` ✻ Turn failed after <n>s (<hh:mm>) · /ask why for the reason`, and leaves that message out, because the line says the same. The tail names the way to the reason while this failed run is the newest one; once a newer run exists the tail reads the reason instead, `Executor crashed` for the reason `crash`. Until that read lands the message may draw as a turn that opens on the failed mark, ` × failed: crash`. A turn is its text lines under an empty head row: the operator's own turn opens on the prompt mark `❯` and a reply on its state's mark, the round `●` for a plain reply and `×` for one whose text begins `failed: `, and no head row carries a clock: with one speaker the head row stays empty, and a day line draws only over a page that holds a day other than today.

```text
 ❯ run the report

 ✻ Turn failed after <n>s (<hh:mm>) · /ask why for the reason
```

- Expected: the operator's own words start three cells in, a blank, the prompt mark and a blank, so every wrapped row of the turn keeps that column. The closing line opens on the star in the mark's column, then the words `Turn failed after <n>s` and the bracketed facts.
- Expected: the notice row is the last body row above the blank row over the composer's top rule, and it opens on the same failed mark `×`, then the send's exit line, then the separator and the key. The exit line is the CLI's `bots: chat --message exited 1: ` and then the line the send wrote for the run it quarantined, `rq-<request id> quarantined: crash`, because the CLI names the cause of a chat send it quarantined and the screen carries a line that opens with `bots: `. At 120 columns the row gives that reason 94 cells, so the whole exit line draws, the request id's thirty-two hex cells and the words `quarantined: crash` included, and no ellipsis stands on it. The closing line names the same cause in shorter words once a newer run exists, `Executor crashed` for the reason `crash`. The stand-in's own `partial output` line reaches the row only where the send writes no line of its own, and this send writes one. The key label reads `Enter sends it again`, because the chat is still typing.

```text
× bots: chat --message exited 1: rq-<request id> quarantined: crash · Enter sends it again
```

- Expected: the executor's audit note, `[executor-audit] child stdout 0 bytes, not echoed`, is not on the row, though the dispatch wrote it to the send's stderr ahead of the stand-in's line, because the screen drops every audit note before it picks the sentence a row draws. An audit note reports how much child output the run kept back, which is a diagnostic of a send that went through and never a sentence a failure row carries.
- Expected: the draft holds the line again and the composer draws `❯ run the report`, because the send appended a failed turn, and a run that fails after its message was appended puts the text back in front of the draft. The line is also the newest composer history line, so the resend needs one key and no recall, and the clear and `Up` of Turn 4 read that line back out of the history.

### Turn 3 -- a second shell swaps the stand-in for one that answers

- Action: leave the screen running and, in a second terminal, write the reply and the stand-in that prints it. The path in `W` is the one the first shell printed after `world:` at step 1.

```bash
# Second shell. W is the path the first shell printed after `world:`.
W="<world path from the first shell>"
printf 'The report is ready.\n' > "$W/reply.md"
printf '#!/bin/sh\nif [ "$1" = "--version" ]; then echo "codex-cli 0.0-standin"; exit 0; fi\ncat >/dev/null\ncat "%s/reply.md"\n' "$W" > "$W/bin/codex" && chmod +x "$W/bin/codex"
```

- Expected: both commands exit 0, `ls -l "$W/bin/codex"` lists it as executable, and `cat "$W/reply.md"` prints `The report is ready.`.
- Expected: the screen draws nothing new for either command. The world's `bin` comes first on the next send's `PATH`, so the stand-in is resolved again on the next send and the swap costs the screen no key.
- Expected: the notice row is unchanged by the swap. A send or a chat read is what replaces that row, and neither ran here, so it still names the failed send's exit line.

### Turn 4 -- the recalled line goes out again and the reply lands

- Action: in the screen, press `Ctrl+U` once and look at the composer, then press `Up` once and look again, then press `Enter` once. The failed send already put the line back, so `Ctrl+U` is what takes it out of the draft, and `Up` is what puts it back as the newest history line.
- Expected: the frame after `Ctrl+U` draws the composer's empty input row inside its frame, a bare `❯`, because the clear empties the draft and the conversation page draws no hint words at rest. The transcript above the composer is unchanged.
- Expected: the frame after `Up` draws `❯ run the report` again, the newest history line recalled into the empty draft, and the transcript above it is unchanged.

```text
❯ run the report
```

- Expected: `Enter` sends it a second time. The send appends a second human message and dispatches a second run, the re-sent line stands at once as the operator's own row ` ❯ run the report` at the foot of the transcript, with the quiet mark `sending…` at its right end while the send is out, before the bot's file holds it, and the transcript still holds the turn and the closing line it read until the send returns.
- Expected: the stand-in prints `The report is ready.` and exits 0, so the run completes and appends one bot turn for the answer. A plain reply opens on the round reply mark `●`, so its words stand in the message's column three cells in, and that turn is the fourth message in the transcript. The turn that answered closes with the line ` ✻ Turn took <n>s (<hh:mm>)` under the reply, and the failed turn keeps its closing line, its tail now reading the reason `Executor crashed` because a newer run exists.

```text
 ❯ run the report

 ✻ Turn failed after <n>s (<hh:mm>) · Executor crashed

 ❯ run the report

 ● The report is ready.

 ✻ Turn took <n>s (<hh:mm>)
```

- Expected: the notice row is gone, and no notice row stands above the blank row that parts the last turn from the composer's top rule, because the only line this send wrote to stderr was the executor's audit note for the reply's twenty-one bytes, and the screen drops that note before it picks a warning. The failed send's line goes with it, because a send that draws no warning clears the line a chat send drew before.

```text
 ● The report is ready.

───────────────────────────────────────────────────────────────────────────────
  ❯
```

The blank row above the frame is the blank air row the page keeps above the composer's top rule, and no notice row stands above it: the failed send's line went with the send that drew none.

- Expected: the first footer line reads `✓ pb-chat done` at its left end for the five seconds after the reply lands, which is how a send that worked announces itself once its closing line stands. Read the transcript, not the status word, to judge what the send stored.
- Expected: the reply text is `The report is ready.`, twenty characters and a line feed, which is the twenty-one bytes the audit note for this send reported.
- Expected: the draft is empty again, because this send appended a turn, so the composer is a bare `❯`.

### Turn 5 -- the screen is left and the conversation is read

- Action: press `Ctrl+D` twice, the second press while the exit hint stands, then run the read of step 5 in the shell.
- Expected: the first `Ctrl+D` draws `Second Ctrl+D quits` on the first footer line and the screen stays open, and the second closes the screen with the shell prompt back.
- Expected: the read prints one JSON object with `exit=0`, carrying `"version": 1`, `"conversationId": "pb-chat"` and a `messages` array of four entries in the order they were appended, so neither reply was dropped or rewritten by the failure.
- Expected: the first entry carries `"role": "human"`, `"text": "run the report"`, the operator's own account name in `"by"` and `"runId": null`; the second carries `"role": "bot"`, `"text": "failed: crash"`, `"by": "bot"` and a `"runId"` naming the run that failed; the third is the human line again, a new message with a new id; the fourth carries `"role": "bot"`, `"text": "The report is ready."`, `"by": "bot"` and the second run's id.

```text
"role": "human", "text": "run the report"
"role": "bot", "text": "failed: crash"
"role": "human", "text": "run the report"
"role": "bot", "text": "The report is ready."
```

The block above is the four messages reduced to the two keys this scenario reads, in the order the object prints them, not a copy of the object's layout.

### Expected

- The composer row a bare `❯` in the first landed frame.
- The working line ` ✻ Working… (0s)` for the frames the first send is out.
- The failed turn's closing line ` ✻ Turn failed after <n>s (<hh:mm>) · /ask why for the reason`, standing at the end of the turn in place of the failed message.
- The notice row `× bots: chat --message exited 1: rq-<request id> quarantined: crash · Enter sends it again` on the last body row above the blank row over the composer's top rule, the whole exit line drawing with no cut.
- The kept draft `❯ run the report`, then the reply as the row ` ● The report is ready.`, with no notice row and `✓ pb-chat done` on the first footer line.
- The composer's empty input row a bare `❯` inside its frame once `Ctrl+U` clears the kept draft, then the draft `❯ run the report` back after `Up` recalls it from the history.
- `Second Ctrl+D quits` on the first footer line on the first press, the shell prompt after the second, and `exit=0` with four messages in the order human, bot, human, bot, whose bot texts are `failed: crash` and `The report is ready.`.

### Evidence

Copy the first landed frame with the composer row. Copy the frame that catches the working line. Copy the frame with the failed turn's closing line and the notice row, and note the sentence the row carries after its colon, whole at this width. Copy the frame after the clear, with the composer's empty input row and no draft text, and the frame after `Up`, with the draft row alone inside the composer's frame. Copy the frame with four messages, the plain reply, the cleared notice row and the footer line's `✓ pb-chat done`. Copy the whole transcript object with `exit=0`, and note the `"by"` of each of the four messages and the two run ids the bot messages carry.

### Pass / Fail

- **Pass**: the failed send draws its turn's closing line and its notice row with the exit line and `Enter sends it again`, the line stays in the draft, `Up` after a `Ctrl+U` clear brings it back, the resend lands its reply, and the read after exit prints `exit=0` with four messages whose texts are `run the report`, `failed: crash`, `run the report` and `The report is ready.`.
- **Fail**: the closing line is missing, the notice row is missing or names another line or key, the line is gone from the draft after the failed send, `Up` after the clear brings nothing back, the reply is missing, or the file holds another count, another order or another text.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the app crate is missing. Check that the checkout holds `.skilled/skills/system-skilled-bots/app/` before running any turn.
2. No notice row after a failed send: on a conversation page the composer stands between its rules at every height, so the row always has its place in the body above the composer's top rule, above the blank air row from 24 rows on, and the terminal's height is never the cause. A refusal the transcript already shows as a failed turn is not said a second time on the row, so read the failed turn's closing line and the send's exit line before calling the row missing.
3. The row reads `bots: chat --message exited 1: ` and the run lands as failed: the recursion guard failed the dispatch because the screen ran inside an AI session, and a chat send reports that as a failed run, never as exit 3. Run it from a plain terminal.
4. The transcript gains no turn and the row names a refusal: the send appended nothing, which is exit 2 or 4, so the text came straight back to the draft. Read the sentence, then press `Enter` to send the kept line again without recalling it.
5. The row reads `× bots: chat --message exited 1 · Enter sends it again`, with no colon and no sentence after it: every line the send wrote to stderr was one the screen drops, so the stand-in printed nothing of its own to its stderr. Check that the stand-in is the one the send resolved with `ls -l "$W/bin/codex"`.
6. The closing line reads another reason than `Executor crashed` once a newer run exists: the audit recorded a different failure for the dispatch, such as a timeout or an unavailable executor. While the failed run is the newest, its tail reads `/ask why for the reason` instead. Read the reason word against the audit's own failure rows in the world's state root.
7. The resend still fails after the swap: the second shell wrote to another world, or the file is not executable. Run `ls -l "$W/bin/codex"` and `cat "$W/reply.md"` in the same shell, then send again.
8. The reply lands but the row still carries the failed send's line: the row was not cleared, so the failed send's line outlived a send that drew no warning. Read `on_chat_sent`, which clears the line a chat send drew when the next send draws none.
9. The draft is empty after the failed send: nothing was put back, so the failed run was read as one that appended nothing. Read `restore_failed_text`, which a run that fails after its message was appended calls, then send again.
10. The mark draws as `x` and the separator as `-`: the screen is in its `--ascii` form, so every glyph falls back. Run without `--ascii`.
11. The working line never appears: the stand-in answers in milliseconds, so the send can return before a frame draws the line. Read the line's source before calling it missing, because the row stands only while the shown bot has a run at work.
12. The footer line briefly reads `× pb-chat failed`: a run that just finished holds that end for five seconds. The failure's own line stays on the notice row, which is the row this scenario reads.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `conversations/chat-failed-send.md` | Canonical per-feature execution contract |
| [../../skilled-bot-execution/feature-catalog/conversations/bot-conversations.md](../../skilled-bot-execution/feature-catalog/conversations/bot-conversations.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/components/turn.rs` | The turn's marks: the prompt mark on the operator's own turn and the failed mark a reply whose text begins `failed: ` opens on |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs` | The notice row's mark, its clipped sentence, the separator and the key label |
| `.skilled/skills/system-skilled-bots/app/src/update/chat.rs` | `on_chat_sent` puts the text back for a send that appended a failed turn and for one that appended nothing, and clears the line a chat send drew when the next send draws no warning |
| `.skilled/skills/system-skilled-bots/app/src/state/chat.rs` | `notice_key_label` names the key in each mode |
| `.skilled/skills/system-skilled-bots/app/src/layout/chat.rs` | `chat_notice` picks the line and the key while `chat_head_rows` reserves the row |
| `.skilled/skills/system-skilled-bots/app/src/cli/write.rs` | `chat_send_in` maps exit 2 and 4 to no appended message and composes the exit line the row draws, and `without_progress` drops the progress line and every executor audit note before a warning is picked |
| `.skilled/skills/system-skilled-bots/app/src/components/composer.rs` | The draft row between two accent rules, a bare `❯` at rest on the conversation page |
| `.skilled/skills/system-skilled-bots/app/src/components/timeline_event.rs` | The line that closes a turn, ` ✻ Turn failed after <n>s (…) · /ask why for the reason` while the failed run is the newest |
| `.skilled/skills/system-skilled-bots/app/src/components/working_line.rs` | The working line a run at work draws as a fixed row above the input, with one blank row above it and one blank row below it from 24 rows on |
| `.skilled/skills/system-skilled-bots/app/src/keys/chat.rs` | The `Up` history, `Ctrl+U Clear`, `Enter Send` and `Ctrl+D Exit` rows |
| `.skilled/bin/bots.cjs` | `sendMessage` appends the line, writes the working line and returns the run's exit |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | The single appender: a failed run appends the bot message whose text is `failed: <reason>` |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | The run echoes its child's stderr to the CLI's own stderr, which is the sentence a failed send's row carries after its colon |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | The audit note and the byte count the row shows |

---

## 5. SOURCE METADATA

- Group: Conversations
- Playbook ID: BOT-081
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `conversations/chat-failed-send.md`
