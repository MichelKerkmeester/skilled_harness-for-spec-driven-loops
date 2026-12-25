---
title: "BOT-088 -- A live bot draws a markdown reply, the follow-up carries the turn before and the drag copies the code block"
description: "This scenario proves that a live DeepSeek V4.1 Flash reply through opencode-go lands on the bot page drawn as markdown with the sheet's list glyph and a coloured bash block that Alt+H strips and restores, that the second send carries the first exchange to the model so the follow-up answer refers back to the list, that a drag over the block's lines copies them with a Copied N characters toast, and that every send stayed inside the scratch state root under the route opencode-go/deepseek-v4.1-flash."
version: 1.0.28.0
---

# BOT-088 -- A live bot draws a markdown reply, the follow-up carries the turn before and the drag copies the code block

This document is the execution contract for `BOT-088`. It names the sends, the draws and the copies it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary, makes a throwaway world whose `config.json` points the state root and the skilled tree inside the world, and defines one chat bot whose runtime is the real `pi` CLI with the model `opencode-go/deepseek-v4.1-flash`. A check names the `pi` binary and the opencode-go login before any send, then one smoke send from the shell proves the live route end to end and leaves two messages in the conversation. The screen opens on that conversation with the composer already in typing mode. The operator sends the markdown prompt, reads the reply's list glyph and the coloured runs of its bash block, leaves the composer with `Esc` so the pane's own keys answer, pages the transcript with `Up` and `PgUp`, toggles the colouring off and back with `Alt+H`, and puts the composer back in typing mode with `Enter` for the turn that follows. A second send asks which of the three uses is the most common, and the reply refers back to the list because the runtime rendered the first exchange into the conversation block the model received. A drag across the block's two lines copies them, and the footer line confirms the copy. The operator leaves with `Ctrl+D` twice and reads the transcript, the route and the state root: six messages, the route in the run records, and nothing outside the world.

### Why This Matters

A stub proves the pipes; it cannot prove what an operator actually reads, because a real model writes prose and markdown, and markdown is where a terminal chat either earns its screen or prints marker soup. The list glyph and the coloured block are the difference between a reply that reads as part of the screen and one that reads as a log. The follow-up turn is the other half: a chat that loses the turn before it turns every question into a fresh interview, and the only way to grade whether the model saw the list is to know that the runtime sent it. The drag copy matters because a code block an operator cannot lift back to their shell is a block they will retype, with the transcription errors retyping earns. And the scratch root matters because a live send writes real run records, so the scenario has to show they never left the throwaway world.

---

## 2. SCENARIO CONTRACT

- Objective: Prove a live `cli-pi` bot's reply draws as markdown on the bot page, the follow-up send carries the first exchange to the model, a drag over the reply's code block copies it, and every run stays inside the scratch world under the route `opencode-go/deepseek-v4.1-flash`.
- Real user request: `Chat with my bot for real: ask it for three uses of a terminal UI as a markdown list with a bash example, ask which of those three is the most common, then drag over the code block to copy it.`
- Prompt: `Chat with my bot for real: ask it for three uses of a terminal UI as a markdown list with a bash example, ask which of those three is the most common, then drag over the code block to copy it.`
- Expected execution process: build the binary, make the world with the live bot, check `command -v pi` and the opencode-go login, smoke send one message from the shell, open the screen on the bot page, send the markdown prompt and read the draw, leave the composer with `Esc` and page the transcript with `Up`, `PgUp` and `End`, toggle `Alt+H` off and on, return to the composer with `Enter`, send the follow-up question, drag across the block's lines and read the toast, leave with `Ctrl+D` twice, then read the transcript, the route and the state root.
- Expected signals: the smoke send prints `· pb-live · working…`, the audit line and `pb-live › ` with one sentence, then `exit=0`. The screen opens on the bot page with the transcript on the first row and the composer in typing mode. The markdown reply draws the three items on the sheet's list glyph and its bash block's `export` and each double-quoted string in their code colours, the one plain block look across one `Alt+H` press and the colours back on the next. The follow-up reply names one of the three uses. The drag leaves `Copied N characters with pbcopy` on the first footer line. `Second Ctrl+D quits`, then `exit=0` with `messages=6`, the grep printing `opencode-go/deepseek-v4.1-flash` and the `ls` showing the runs stayed in the world.
- Desired user-visible outcome: the operator reads a real model's reply as markdown, asks a question that builds on it, lifts the code block back to their shell with a drag, and knows every word of it stayed inside a throwaway world.
- Pass/fail: PASS if both replies are non-empty, the first is drawn as markdown with the list glyph and a block whose `export` word and double-quoted strings are coloured, `Alt+H` strips and restores that colouring, the second reply names one of the three uses, the drag confirms the copy, the read counts six messages and the route `opencode-go/deepseek-v4.1-flash` prints from the state root. FAIL if a send fails or a reply lands empty, the first reply draws as plain text with the model's own `-` bullets, the toggle changes nothing, the second reply ignores the list, the copy never confirms, the count differs, or the route is absent from the state root. Model wording varies between runs, so grade structure, not wording.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Chat with my bot for real: ask it for three uses of a terminal UI as a markdown list with a bash example, ask which of those three is the most common, then drag over the code block to copy it.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **Scratch state root.** The world's `config.json` points `stateRoot` and `skilledTree` inside `$W`, so every run record, conversation and executor lineage lands under `$W/state` and `$W/skilled/.skilled/skills/.state/system-skilled-bots/`, and nothing reaches the operator's real bots state. `penv` adds only `SKILLED_BOTS_STATE_ROOT`: no `HOME` is replaced and no stub executor sits on `PATH`, because the bot's `runtime: {kind: cli-pi}` must resolve to the real `pi` CLI, which reads its opencode-go login from the operator's real home.

> **A real model answers.** The bot's `runtime: {kind: cli-pi, model: opencode-go/deepseek-v4.1-flash}` maps the model id to the `opencode-go` provider and composes the two-segment selector `opencode-go/deepseek-v4.1-flash` (`PI_MODEL_PROVIDERS` and `PI_MODEL_SELECTORS` in `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`), dispatched as `pi -p --offline --model opencode-go/deepseek-v4.1-flash` with the tool allowlist a read-only bot keeps (`buildPiLineageCommand` there). Each send costs one short DeepSeek V4.1 Flash call. This scenario sends three, and the bot's budget allows one run of 180 seconds at most, so a turn is seconds and not the stand-in's instant.

> **The notice row stays empty.** A send that exits 0 still writes the executor's audit line to its own stderr, `[executor-audit] child stdout N bytes, not echoed`, but `bots-ui` drops every audit note before it picks a warning, and on a send that exits 0 a notice may carry only the first line the bots CLI wrote itself, marked `bots: `, so a send that lands clean draws no notice row at all.

### Commands

Run from the repository root in a POSIX shell. One block, six turns: the block builds the binary and the world once, checks the live route, smoke sends one message from the shell, opens the screen, and reads the transcript, the route and the state root once the screen has exited. The second block removes the world.

```bash
# 1. Build the binary once, then a throwaway world with one chat bot.
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-live" "$W/state" "$W/skilled/.skilled/skills/.state" "$W/bin"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-live\ntrigger: {kind: manual}\nruntime: {kind: cli-pi, model: opencode-go/deepseek-v4.1-flash}\nsandbox: read-only\nisolation: shared\ndelivery: local-only\nbudget: {maxIterations: 1, maxDurationMinutes: 5, timeoutSeconds: 180}\n---\nYou are a test chat bot. Answer the chat message briefly. Do not run tools or edit files.\n' > "$W/checkout/bots/pb-live/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "chat bot"
penv() { env SKILLED_BOTS_STATE_ROOT="$W/state" "$@"; }
pbots() { penv "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout"; }
pui() { penv TERM="${TERM:-xterm-256color}" "$UI" --repo "$W/checkout" --skilled-tree "$REPO_ROOT" "$@"; }
pbots enable pb-live >/dev/null 2>&1; echo "exit=$?"
# 1b. Check the live route before any send: the pi CLI on PATH, and the opencode-go login that lists deepseek-v4.1-flash.
command -v pi >/dev/null; echo "pi: exit=$?"
pi --list-models 2>/dev/null | grep -c 'opencode-go.*deepseek-v4.1-flash'; echo "models: exit=$?"
# 1c. Smoke send: one short model call through the scratch state root.
pbots chat pb-live --message "Reply with one short sentence: what is a terminal UI?"; echo "exit=$?"
# 2. Open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
pui
# 3. Read what the scenario changed: the three sends and their replies, counted, with the route and the world they stayed in.
pbots chat pb-live --transcript --json > "$W/transcript.json"; echo "exit=$?"
"$NODE" -e 'const t = require(process.argv[1]); console.log("messages=" + t.messages.length); for (const m of t.messages) console.log(m.role + " " + JSON.stringify(m.text));' "$W/transcript.json"
grep -rho 'opencode-go/deepseek-v4.1-flash' "$W/state" | sort -u
ls "$W/state"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- the live route answers from the shell

- Action: in the shell where step 1 defined `pbots`, run the smoke send of step 1c and wait for it to return.
- Expected: stderr prints `· pb-live · working…` while the model runs (`sendMessage` in `.skilled/bin/bots.cjs`), then the audit line `[executor-audit] child stdout N bytes, not echoed` (`runAuditedExecutorCommand` in `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`, where a real run counted 162 bytes), then the reply on stdout as `pb-live › ` followed by one short sentence, and `exit=0`.
- Expected: the send appended one human and one bot message to the conversation `pb-live` (spec.md:152), and the dispatch receipt beside the run record names the route `opencode-go/deepseek-v4.1-flash`, which the grep of step 3 prints from the state root.

### Turn 2 -- the screen opens on the conversation the smoke send wrote

- Action: run `pui`, and look at the bot page once the first reads have landed.
- Expected: the screen opens on `pb-live`'s page with the transcript on the first row of the terminal, the smoke send's two turns drawn under the day line, and the composer in typing mode, its row reading `❯ Message pb-live`, so typing goes to `pb-live` with no key pressed first.

### Turn 3 -- the markdown prompt draws as markdown

- Action: type `List three uses of a terminal UI as a markdown bullet list, then show a two-line bash example in a fenced block: the first line exports a variable with its value in double quotes, and the second echoes that variable in double quotes.` and press `Enter` (`Enter Send` row in `CHAT_ROWS` in `src/keys/chat.rs`). While the send is out, read the working line above the input, with one blank row above it and one blank row below it at this height of 24 rows, then wait for the reply.
- Expected: while the send is out, the working line ` ✻ Working… (0s)` stands as a fixed row above the input, with one blank row above it and one blank row below it at this height of 24 rows, its star one of `✻ ✽ ✶ ✢` stepping every 250 ms and its time in brackets counting whole seconds since the send. The operator's turn stands at once under the prompt mark, with the quiet mark `sending…` at its right end while the send is out, before the bot's file holds the message.
- Expected: the reply lands opening on the round reply mark `●` and draws as markdown. The three items open on the sheet's list glyph `◦`, so no `-` the model wrote reaches a cell (`md_spans` in `src/components/markdown.rs` and `SHEET` in `src/style/sheet.rs`). The fenced bash block draws its own runs with no fence row in a cell, each in the colour of its kind of code because `bash` names the shell table (`md_spans` in `src/components/markdown.rs`, `lang` in `src/text/highlight.rs`, `block_lines` in `src/text/markdown.rs`): the `export` word draws in the keyword colour and each double-quoted string in the string colour, while the words the table does not name keep the block's plain look, which is the reply's own body ink (`SHEET` in `src/style/sheet.rs`, `Token` in `src/text/highlight.rs`).
- Expected: the transcript is taller than the window a 24-row terminal holds, so at rest whole turns leave it from the top and the earlier marker counts the display lines they took, `  ↑ N lines above · PgUp · <the newest operator line above the window>` (`earlier_line_naming` in `src/components/scroll_marker.rs`). The composer holds the keys while it is in typing mode, where only the typing rows answer and the pane's own rows do not (`stack_of` and `cond` in `src/state/context.rs`), so press `Esc` to leave it with the draft kept, which the `Up` press below proves by scrolling the transcript rather than walking the draft's history. No key legend row draws on the page, so no footer line names the mode. `Up` and `Alt+H` answer from there and nowhere else, while `PgUp` works in the box too (`↑↓ Scroll` and `PgUp/PgDn Page` rows in `CHAT_ROWS` in `src/keys/chat.rs`, and the `Alt+H Highlight` row in `SHELL_ROWS` in `src/keys/shell.rs`).
- Expected: press `Up` once (`↑↓ Scroll` row in `CHAT_ROWS` in `src/keys/chat.rs`). The window is scrolled now and taller than three rows, so it fills every row it has and is cut by line (`scrolled_window` and `chat_scrolled_room` in `src/layout/chat.rs`): the first row is the earlier marker, `  ↑ <n> lines above · PgUp · <the newest operator line above the window>`, where `<n>` counts the display lines above the window's first drawn line, blank rows included, the noun is `line above` when `<n>` is `1`, and the words after the second separator are the newest operator line among the turns whose facts line, the last line of a turn, stands above that first line, never one the window cut in half (`turns_above` in `src/layout/chat.rs`, `earlier_line_naming` in `src/components/scroll_marker.rs`, `chat_line` in `src/screens/bot_page.rs`). `<n>` is not a fixed number, because it follows how many display lines the live replies wrapped to: the scrolled window at this size draws fourteen transcript lines, so after this first `Up`, for a reply that fits the window at rest, `<n>` is the transcript's display lines less fifteen. The second row is blank. The rows between are the transcript cut by line, so the first of them is the line the cut lands on, a blank row between two turns or the middle of a turn with no mark, the last row is the jump marker `  ↓ Jump to bottom · End` with a blank row above it the window has to spare, and the reply's three bullets and both block lines stand in the rows between, which the cut leaves whole for any reply that wraps to no more than the fourteen transcript rows a 24-row terminal gives this scrolled window.
- Expected: N in the earlier marker counts the display lines above the window's first drawn line, and N in the jump marker counts the messages whose first line is still below the window. From this window every further `Up` or wheel notch draws one more line at the top and moves the text down one row, so each row shows the line that stood one row above it a notch earlier, the earlier count is one lower each time (`scroll_lines` in `src/update/chat.rs` and `scrolled_window` in `src/layout/chat.rs`). Where the cut lands inside the first message, with some of its lines above the window and no whole message, the first row reads `  ↑ <n> lines above · PgUp`, with no operator line after it, and a narrow row shortens it to `  ↑ <n> lines above` and then to `  ↑ <n>` (`earlier_lines_line` in `src/components/scroll_marker.rs`). Press `PgUp` (`PgUp/PgDn Page` row in `CHAT_ROWS` in `src/keys/chat.rs`) until the window stops at the top of the conversation, where nothing at all stands above it: the first row is blank, the second row is blank too, the transcript's first line, itself blank, starts on the third row, the day line stands on the fourth, a click on that blank row does nothing, and no zero count is ever drawn there. Press `End` (`Home End Jump` row in `CHAT_ROWS` in `src/keys/chat.rs`) to return to the newest, where the window is at rest again and cut at the start of a turn.
- Expected: press `Alt+H` (`Alt+H Highlight` row in `SHELL_ROWS` in `src/keys/shell.rs`) and every run of the block takes the one plain block look with the characters unchanged (`md_spans` in `src/components/markdown.rs`), the `export` word and both strings included. Press `Alt+H` again and the keyword colour and the string colour come back. Press `Enter` (`Enter Type` row in `CHAT_ROWS` in `src/keys/chat.rs`) to put the composer back in typing mode, where the follow-up turn's text lands.

### Turn 4 -- the follow-up answer refers back to the list

- Action: type `Which of those three is the most common? Answer in one sentence.` and press `Enter`. Wait for the reply.
- Expected: the reply is one short sentence that names one of the three uses of the first turn. The expectation is sourced, not guessed: the drain renders each chat run's prompt from the conversation file just before the run, as a `<conversation>` block that holds the stored messages with the run's own message last (`promptAtDispatch` in `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts`, `renderDispatchBlock` in `.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts`), so the earlier turns are sent to the model on every send, and two exchanges sit far under the block's cap of the newest 40 messages or 8,000 characters (`TRANSCRIPT_MAX_MESSAGES` and `TRANSCRIPT_MAX_CHARS` in `.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts`, spec.md:164), so no part of the first exchange can be cut.
- Expected: no row carries the conversation's title or a count, and the six messages the two turns appended are counted in the transcript read of the last turn (spec.md:157).

### Turn 5 -- a drag over the block lines copies them

- Action: press on the first line of the bash block, drag across both of its lines, and release. Mouse capture is on by default (`Args::mouse` and `parse_args` in `src/lib.rs`), and nothing in this scenario turns it off.
- Expected: the drag selects every cell from the press to the pointer (the `state/` module) and the release copies the selection because it holds more than blanks (the `state/` module). The footer line shows the toast, on macOS `Copied N characters with pbcopy` (`Clipboard::plan` and `toast_text` in `src/clipboard.rs`), N the characters the selected cells hold, so the scenario does not pin the number.

### Turn 6 -- the screen is left and the reads name the route

- Action: press `Ctrl+D` twice, the second press while the exit hint stands, then run the reads of step 3 in the shell.
- Expected: the first `Ctrl+D` draws `Second Ctrl+D quits` on the first footer line (the `state/` module) and the screen stays open; the second closes it with the shell prompt back.
- Expected: the transcript read prints `exit=0` and six messages in the order they were appended: the smoke pair, the markdown pair, the follow-up pair. Each `human` entry carries `runId: null` and each `bot` entry a run id (spec.md:154). The model wording varies between runs, so the texts differ. The count and the roles do not. A reply that landed empty prints `(no reply)` (`replyText` in `.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts`), and that is a FAIL.
- Expected: `grep -rho 'opencode-go/deepseek-v4.1-flash' "$W/state" | sort -u` prints the route, and `ls "$W/state"` lists the world's state folders and nothing outside it, with the executor lineage state under `$W/skilled/.skilled/skills/.state/system-skilled-bots/`.

### Expected

- The smoke send printing `· pb-live · working…`, the audit line, `pb-live › ` with one short sentence and `exit=0`.
- The screen opening on the page with the transcript on the first row and the composer in typing mode.
- The working line ` ✻ Working… (0s)` standing while the markdown send is out, with one blank row above it and one blank row below it at 24 rows, the sent line carrying `sending…` at its right end, the reply drawing the three items on `◦` and its bash block's `export` word and double-quoted strings in their code colours, the one plain block look across one `Alt+H` press and the colours back on the next, with `Esc` leaving the composer before those keys.
- The follow-up reply naming one of the three uses, on the page, with no row carrying the conversation's title or a count.
- The drag leaving `Copied N characters with pbcopy` on the first footer line.
- `Second Ctrl+D quits`, then `exit=0` with `messages=6` in smoke, markdown and follow-up pairs, the grep printing `opencode-go/deepseek-v4.1-flash`, and the `ls` showing the runs stayed in the world.

### Evidence

Copy the smoke send's three lines with `exit=0`. Copy the frame the screen opens on, whose first row is the transcript's own first row with no tab strip above it. Copy the working line while the markdown send is out, with its blank rows above and below, the footer line after `Esc` leaves the composer, the scrolled window with the three bullets between its earlier marker and its jump marker, the window at the top of the conversation with its three blank first rows and the day line on the fourth, the block with `export` and both strings in their code colours, and the block again with the colouring off and back on. Copy the follow-up reply and the frame's first row, still the transcript's own first row with no tab strip above it. Copy the footer line with the copy toast. Copy the exit hint, the whole transcript object with `exit=0`, the count line with the six role and text lines, the grep line naming the route, and the `ls` of the state root.

### Pass / Fail

- **Pass**: both replies are non-empty, the first is drawn as markdown with the list glyph and a bash block whose `export` word and double-quoted strings are coloured, `Alt+H` strips and restores that colouring, the second reply names one of the three uses, the drag confirms the copy, the read counts six messages in order, and the route `opencode-go/deepseek-v4.1-flash` prints from the state root.
- **Fail**: a send fails or a reply prints `(no reply)`, the first reply draws as plain text with the model's own `-` bullets, the block draws with no colour at all once `Esc` has left the composer, `Alt+H` changes nothing there, the second reply ignores the list, the drag copies nothing or confirms nothing, the count differs, or the grep prints nothing.
- **Skip**: only when a blocker names itself: no interactive terminal, `cargo` missing, the release binary failing to build, `pi` missing from `PATH`, no opencode-go login (the step 1b check prints `0`), or no network access. Name the missing piece in the verdict.

### Failure Triage

1. `pi: exit=1` or `models: 0`: the CLI is not on `PATH`, or the login lists no `deepseek-v4.1-flash`. Read `.pi/custom-providers.md` for the opencode-go login, log in, and run the step 1b check again before any send.
2. The smoke send prints `No API key found for the selected model`: the opencode-go login is missing or stale. Never read the exit code alone, because a failed dispatch has exited both 0 and 1 on record (`buildPiLineageCommand` in `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`). Read the output text, fix the login, and send again.
3. `cli-pi model 'opencode-go/deepseek-v4.1-flash' is not in the enforced allowlist`: the runner's roster moved. Read `PI_ALLOWED_MODELS` and the provider map beside it in fanout-run.cjs, then rewrite the bot's model line to a listed literal.
4. A reply prints `(no reply)`: the model returned nothing. Read the run record under `$W/state` for the exit reason, then send the same turn again, because wording and completeness vary between runs.
5. The first reply draws as plain text with `-` bullets: the model ignored the markdown ask. Check `Alt+H` first, because a toggle left off draws every block in the one plain look, then send the turn again; three plain replies in a row point at the draw, so read `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs`.
6. The drag copies nothing: the press landed outside the body, or the drag ended on its own anchor, which selects nothing. Drag across at least two cells inside the transcript, and check that mouse capture is on (`Args::mouse` in `src/lib.rs`, set by `parse_args`).
7. `bots: bot-unknown: pb-live`: the checkout does not define the bot. Read `$W/checkout/bots/pb-live/BOT.md` and the `exit=` of the enable step.
8. The title counts another number: a read landed between a send and its reply, or a send appended nothing. Count the transcript read against the six messages the turns drew; the next poll settles it.
9. `Up`, `PgUp` or `Alt+H` changes nothing: the composer still holds the keys, because the chat's own rows answer only once `Esc` has left typing mode (`Esc Read` row in `CHAT_ROWS` in `src/keys/chat.rs`, with `stack_of` and `cond` in `src/state/context.rs`). Press `Esc`, press the key again, and press `Enter` to type the next turn.
10. The block draws with no colour in it: the example holds no keyword, no quoted string, no number and no comment, so every run takes the block's plain look (`Token` in `src/text/highlight.rs`, `SHEET` in `src/style/sheet.rs`). Send the turn again with the two-line example the prompt asks for, one line exporting a variable in double quotes and the next echoing it in double quotes.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `conversations/live-bot-multi-turn-markdown.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs` | The rows that bind `Enter Send`, `PgUp/PgDn Page` and `End bottom` on the bot page |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs` | The `Alt+H Highlight` row the bot page binds |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs` | The screen's opening state |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs` | The release that copies the drag's selection |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/context.rs` | The exit hint and its two seconds |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | The send's warning row |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs` | The working line a run at work draws as a fixed row above the input, with one blank row above it and one blank row below it from 24 rows on |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs` | The bullet glyph, the coloured block runs and the one plain look when the colouring is off |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/text/highlight.rs` | The tag table that names `bash` a shell language |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/scroll_marker.rs` | The earlier marker that counts what left the transcript window |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/clipboard.rs` | The toast a copy leaves on the first footer line |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs` | The `bots chat --message -` argv the screen builds for one send |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/lib.rs` | Mouse capture on by default and what turns it off |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs` | The prompt mark, the reply mark, the list glyph, the failed glyph and the spinner frames |
| `.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts` | The conversation block that carries the earlier turns and its two caps |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | The provider map that routes `opencode-go/deepseek-v4.1-flash` to `opencode-go` and the `pi -p` command it builds |
| `.skilled/bin/bots.cjs` | The chat verb, the working line and the reply line the smoke send prints |

The chat send that renders the conversation block as the request prompt is [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/002-conversation-runtime-and-chat-verb/spec.md:152]. The nine keys a stored message carries, with `runId: null` on a human entry and the run id on a bot entry, are [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/002-conversation-runtime-and-chat-verb/spec.md:154]. The transcript envelope the last read counts is [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/002-conversation-runtime-and-chat-verb/spec.md:157]. The block's bound of the newest 40 messages or 8,000 characters is [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/002-conversation-runtime-and-chat-verb/spec.md:164]. The route map that sends `opencode-go/deepseek-v4.1-flash` to `opencode-go` is `PI_MODEL_PROVIDERS` in `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`, and the `pi -p --offline --model` line it composes is in `buildPiLineageCommand` there.

---

## 5. SOURCE METADATA

- Group: Conversations
- Playbook ID: BOT-088
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `conversations/live-bot-multi-turn-markdown.md`
