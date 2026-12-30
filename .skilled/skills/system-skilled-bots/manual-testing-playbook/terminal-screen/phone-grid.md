---
title: "BOT-076 -- At phone sizes the bots list opens in the place of the input and a waiting question takes a number or a click"
description: "This scenario proves that at every width the bots list opens in the place of the input with the page above it, that a waiting question of the shown bot opens by itself and takes a typed number or a click at 46x36, 92x12, 40x24 and 24x24, that nothing is sent before a second step, and that a chat read failure is said on the notice row directly above the input."
version: 1.0.23.0
---

# BOT-076 -- At phone sizes the bots list opens in the place of the input and a waiting question takes a number or a click

This document is the execution contract for `BOT-076`. It names the phone sizes, the list and the page, the question that opens by itself, the ruled input and the row that carries a failed read, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and makes a throwaway world with two bots: a chat bot and an asking bot whose prompt carries the decision marker and two options. The block parks one needs-you item with the asking bot and sends `hello` to the chat bot so the shipped stub executor answers `stub done`.

The operator sizes the window to 46 columns by 36 rows, the portrait shape a phone over SSH gives, and opens the screen. It opens on the chat bot's page, the last send having gone to it, and `Tab` opens the bots list in the place of the input with the page above it. `Up` picks the asking bot and `Enter` shows its page, where its question opens by itself. The operator answers it up to the last step with a typed number and with a click, takes each back with `Esc`, then does the same at 92x12, at 40x24 and at 24x24. At 24x24 `Enter` sends the answer.

The operator then returns to 92x12, shows the chat bot, reads the ruled input, drops the chat bot from a second shell and runs the menu's `refresh`: the transcript read fails, and the failure draws on the notice row directly above the input's top rule. The operator leaves with `Ctrl+D` twice, reads the constants and the JSON inbox.

### Why This Matters

A phone over SSH shows about 46 columns by 36 rows in portrait and 92 by 12 in landscape. A list beside a page left neither enough columns, so the list now opens in the place of the input with the page above it and `Tab` opens and closes it. A question that waits has to be answerable there with what a phone has: a number key or a tap. It opens by itself, so no key is needed to reach it, and a number typed at it never goes to the bot as a chat message. No number key and no click on a reply sends an answer; a chosen reply goes out only on the second step, `Enter` or a click on the send line. On the short landscape body the input keeps its two rules and a failed read draws on the notice row directly above them.

---

## 2. SCENARIO CONTRACT

- Objective: Prove that at 46x36, 92x12, 40x24 and 24x24 the waiting question of the shown bot opens by itself and takes a typed number or a click, that the bots list opens in the place of the input with the page above it, and that a short body keeps the ruled input and says a failed read on the notice row above it.
- Real user request: `Show me my screen the way a phone sees it, and let me answer the waiting question there with a number or a tap.`
- Prompt: `Show me my screen the way a phone sees it, and let me answer the waiting question there with a number or a tap.`
- Expected execution process: build the release binary, park one needs-you item and send `hello` in the throwaway world, open the screen at 46x36, open the list with `Tab` and pick the asking bot, pick and take back with a number and a click, repeat at 92x12, 40x24 and 24x24, send at 24x24, read the ruled input and a failed read at 92x12, then leave with `Ctrl+D` twice and read the constants and the JSON inbox.
- Expected signals: at 46x36 the launch frame is the chat bot's page, and `Tab` opens the bots list in the place of the input. After `Enter` on `pb-ask` its question opens by itself as a screen in the place of the input, between two rules with its head row reading `pb-ask asks` and the deadline at the right end, with `1. ship now`, `2. wait for review` and `3. Something else`. A number or a click chooses a reply and the replies close into one send line that reads `❯ 2. wait for review`, keeping its number, with `Enter to send` and `Esc to change` under it, without sending. At 92x12 the question takes the whole window. At 40x24 and 24x24 the question opens by itself again each time the page comes back. `Enter` at 24x24 sends and leaves `✓ You answered` in the talk. At 92x12 a chat read failure reads `× pb-chat is not a bot in this repository.` on the notice row directly above the input's top rule. The JSON inbox reads the item `answered` with `wait for review`.
- Desired user-visible outcome: the operator answers a waiting question on a phone-sized screen with a number or a tap and never sends it by accident.
- Pass/fail: PASS if every turn draws what it names and the one send happens on `Enter` at 24x24. FAIL if the list does not open in the place of the input, the question does not open by itself, a number or a click does nothing, a key or click that only chooses sends, a number reaches the chat as a message, or the failed read leaves no line.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me my screen the way a phone sees it, and let me answer the waiting question there with a number or a tap.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor. The two sends of step 1 are CLI sends, so the guard covers them both.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model: the asking bot's prompt carries the `STUB:decide=` marker and two `STUB:option=` lines, and the chat bot answers `stub done`.

> **Two shells.** Turn 7 drops the chat bot from a second shell while the screen stays open: step 1 echoes the world path, and the second shell sets `W` to it before running the drop line printed in turn 7.

> **The sizes are exact.** Size the window to 46 columns by 36 rows before the block reaches `pui`. A window one column or one row away may draw another frame, because each breakpoint sits on a constant: on a conversation a question stands as a screen in the place of the input wherever the screen holds what an answer needs and the card takes the whole window where it does not, `QUESTION_PAGE_BELOW` decides whether a card that keeps the card's own drawing draws as a box on the page, and `NARROW_BELOW` the width where words give way, while on a conversation the input keeps its two rules at every height.

> **Clicks and keys from tmux.** The screen holds the mouse by default, so a click acts. A runner driving the screen through tmux resizes with `tmux resize-window -t <window> -x 46 -y 36` and sends a click as the terminal's own mouse bytes with `send-keys -H`: `ESC [ < 0 ; <column> ; <row> M` and then the same bytes ending in `m`, both counted from 1. Press `Esc` once where a turn says so: a second `Esc` closes the question, and `Ctrl+N` opens it again.

### Commands

Run from the repository root in a POSIX shell. One block, nine turns: the block builds the binary once, parks the item and sends the line, opens the screen, and reads the constants and the JSON inbox once the screen has exited. The second block removes the world.

```bash
# 1. Build the binary once, then a throwaway world with one chat bot and one asking bot.
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/app/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-chat" "$W/checkout/bots/pb-ask" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state" "$W/bin"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-chat\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAnswer the chat.\n' > "$W/checkout/bots/pb-chat/BOT.md"
printf -- '---\nid: pb-ask\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAsk a question.\nSTUB:decide=Ship the release notes now or wait for review?\nSTUB:option=ship now\nSTUB:option=wait for review\n' > "$W/checkout/bots/pb-ask/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "chat bot"
penv() { env HOME="$W/acct" SKILLED_BOTS_STATE_ROOT="$W/state" PATH="$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$@"; }
pbots() { penv "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout"; }
pui() { penv TERM="${TERM:-xterm-256color}" "$UI" --repo "$W/checkout" --skilled-tree "$REPO_ROOT" "$@"; }
pbots enable pb-chat >/dev/null 2>&1; echo "exit=$?"
pbots enable pb-ask >/dev/null 2>&1; echo "exit=$?"
# Park one item with the asking bot, then send hello to the chat bot, so the screen opens on the
# chat bot with the item waiting and the transcript already holding both turns.
pbots chat pb-ask --message "Ask a question."; echo "exit=$?"
pbots chat pb-chat --message "hello"; echo "exit=$?"
# 2. Size the window to 46x36, open the screen, do turns 1 to 8 in it, then press Ctrl+D twice to leave.
pui
# 3. Turn 9: read the constants the turns measured.
rg -n 'NARROW_BELOW|QUESTION_PAGE_BELOW|COMPOSER_FRAMED_ROWS' "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/src/style/metrics.rs"; echo "exit=$?"
rg -n 'fn transcript_lines' "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs"; echo "exit=$?"
# 4. Turn 9: read what the session left in the throwaway state root. --all lists an answered item.
pbots inbox --json --all; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- 46 columns by 36 rows open on the chat bot's page

- Action: with the window at 46 columns by 36 rows, run the block and wait for the first reads to land. Press `Tab` to open the bots list and read it.
- Expected: the screen opens on `pb-chat`'s page, because the last send went to it. The transcript holds `hello` and the reply `stub done`, the input stands between two rules reading a bare `❯`, and two quiet footer lines stand under them. The first footer line names the shown bot at its left and carries the cue `? pb-ask needs you · /bots or Option+N` at its right edge, Option on macOS and Alt elsewhere, because the asking bot waits and is not the shown bot. No header line, no tab row and no bots panel draw. `Tab` opens the bots list in the place of the input with the page above it.
- Expected: in the list the title row reads `Bots (2)` with `? 1 needs you` at its right edge. The keys line under it reads `type to search · Enter open · Esc close` at 46 columns. Then a blank row, the search row `>` and another blank row, and under those the bot rows stand flat in attention order: `pb-ask` first on its needs-you mark `?` with the words `Needs you · Ship the release notes now or wait for review?` beside the name, cut with an ellipsis where the width runs out, and its age at the right end; `pb-chat` under it with the pick mark `›`, because the last send went to it. No group heading stands over either row.
- Expected: no header line and no status bar draw while the list is open, and no question has opened, because the list holds the keys.

### Turn 2 -- the question opens by itself and takes a number or a click at 46x36

- Action: press `Up` to pick `pb-ask`, then press `Enter`.
- Expected: the page takes the whole body and the question opens with it, with no `Ctrl+N`, as a screen in the place of the input with the conversation's rows above it. The card stands between two rules across the full width, with no box around the rows: its head row reads `pb-ask asks` with the deadline at its right, the question wrapped, the words `pb-ask works in your checkout. Its changes are not measured.`, and the replies `1. ship now`, `2. wait for review` and `3. Something else`. No status bar draws on a conversation; the page's two quiet footer lines stand under the screen, and no `Enter` sends while nothing is chosen.
- Action: type `2`.
- Expected: the replies close into one send line that reads `❯ 2. wait for review`, keeping its number, with `Enter to send` and `Esc to change` under it, and nothing is sent.
- Action: press `Esc`, then click the `ship now` row.
- Expected: `Esc` lets go of the choice, so the numbered replies stand again. The click chooses `ship now` and the send line reads `❯ 1. ship now` with `Enter to send` and `Esc to change` again. Nothing is sent.
- Action: press `Esc`.
- Expected: the choice is let go, the numbered replies stand again with nothing chosen and the question stays open.

### Turn 3 -- 92 columns by 12 rows give the question the whole window

- Action: resize the window to 92 columns by 12 rows.
- Expected: 12 rows leave the screen too little room for the question to stand in the place of the input, so the card takes the whole window. Its head row reads `pb-ask asks` with the deadline at the right end, the question follows, then the replies `1. ship now`, `2. wait for review` and `3. Something else`, and the keys hint under them reads `Nothing is chosen yet · 1-3 or ↑/↓ to choose · Esc for later`. No status bar draws on a conversation and no `QUESTION` title rule stands over the card.
- Action: type `1`.
- Expected: `ship now` is chosen, the replies close into one send line that reads `❯ 1. ship now`, keeping its number, with `Enter to send` and `Esc to change` under it, and nothing is sent.
- Action: press `Esc`, then click the `wait for review` row.
- Expected: the click chooses `wait for review`, the send line reads `❯ 2. wait for review` and nothing is sent.
- Action: press `Esc`.
- Expected: the pick is taken back and the question stays open.

### Turn 4 -- 40 columns by 24 rows open the question again with the page

- Action: resize the window to 40 columns by 24 rows, press `Tab`, then press `Tab` again.
- Expected: after the resize the question stands as a screen in the place of the input, because 24 rows leave it room for what an answer needs. The first `Tab` opens the bots list in the place of the input. The second `Tab` closes the list and gives the page back, and the question opens by itself with nothing chosen: the card between two rules, its head row reading `pb-ask asks` with its deadline at the right end, the question, the replies `1. ship now`, `2. wait for review` and `3. Something else`, and the page's two quiet footer lines under the screen. No status bar draws on a conversation. A card that opened by itself takes no number in its first second, so wait that long before the next key.
- Action: type `1`, press `Esc`, then click the `wait for review` row and press `Esc`.
- Expected: the number chooses `ship now` and the click chooses `wait for review`, each closing the replies into one send line that keeps its number, with `Enter to send` and `Esc to change` under it; each `Esc` lets the choice go and nothing is sent.

### Turn 5 -- 24 columns by 24 rows, where Enter sends

- Action: resize the window to 24 columns by 24 rows, press `Tab`, then press `Tab` again.
- Expected: the first `Tab` opens the bots list in the place of the input and the second closes it, and the question opens by itself as a screen in the place of the input, because 24 rows still leave it room for what an answer needs. No header line and no status bar draw on a conversation; the page's two quiet footer lines stand under the screen. Under 40 columns the deadline stands on its own row above `pb-ask asks`.
- Action: type `1`, press `Esc`, then click the `wait for review` row.
- Expected: the number chooses `ship now` and the click chooses `wait for review`, each closing the replies into one send line that keeps its number, with `Enter to send` and `Esc to change` under it, and nothing is sent.
- Action: click the words `Esc to change` on the send line.
- Expected: the click lets go of the choice and sends nothing; the numbered replies stand again.
- Action: click the `wait for review` row, then press `Enter`.
- Expected: `Enter` sends the chosen reply once. The question closes and the talk ends on `✓ You answered`, the question wrapped under it, `“wait for review”` and `Ctrl+X Take back 9s`, which counts down for ten seconds.

### Turn 6 -- the short body keeps the ruled input

- Action: resize the window to 92 columns by 12 rows, then press `Tab`, press `Down` until `pb-chat` is the shown bot and press `Enter`. Press `Tab` again to open the bots list, read it, then press `Esc` to close it. For the rest of the ten seconds the answer can still be taken back with `Ctrl+X`, but no header line draws on the page to offer it.
- Expected: the page shows `pb-chat` with `stub done` in view under a head row that stands empty, the reply opening on the round reply mark as ` ● stub done`. The input stands between two rules reading a bare `❯`, with the two quiet footer lines under them, because on a conversation the input keeps its frame at every height. No bots panel stands beside the page. In the bots list `pb-ask` stands flat among the rows with the words `Answered. Runs next.` beside its name.

### Turn 7 -- a chat read failure on the short body is said above the input

- Action: in a second shell, set `W` to the world path step 1 printed and run `git -C "$W/checkout" rm -rq bots/pb-chat && git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m drop; echo "exit=$?"`. Back in the screen, press `Ctrl+P`, type `refresh` and press `Enter`. The letter `r` starts a message on the page.
- Expected: the drop prints `exit=0`, and the transcript read fails, because the runtime refuses the conversation of a bot the checkout no longer defines.
- Expected: the notice row directly above the input's top rule reads `× pb-chat is not a bot in this repository.` with its retry key after a separator, because on a conversation the input always draws its rules and the failure takes the notice row.
- Expected: the transcript keeps the turns of the last successful read and draws `Messages from the last successful read stay on screen.` under them.
- Action: read the composer row. Press no `Esc` here, because at rest `Esc` opens the bots list.
- Expected: the composer row reads `❯ bot-unknown: pb-chat`, because the read's refusal holds the composer.

### Turn 8 -- the screen leaves on the second press

- Action: press `Ctrl+D`, read the first footer line, then press `Ctrl+D` again inside its two second window.
- Expected: the first press draws `Second Ctrl+D quits` on the first footer line and the second leaves the screen.

### Turn 9 -- the constants and the answered item

- Action: run the block's steps 3 and 4.
- Expected: the first `rg` prints `NARROW_BELOW` 60, `QUESTION_PAGE_BELOW` 80 and `COMPOSER_FRAMED_ROWS` 9, all in `src/style/metrics.rs`. The second prints `fn transcript_lines` in `src/screens/bot_page.rs`.
- Expected: the JSON holds one item whose `state` reads `answered` and whose answer is `wait for review`.

### Expected

- At 46x36 the screen opens on `pb-chat`'s page, `Tab` opens the bots list in the place of the input, and `Enter` on `pb-ask` shows its page with the question already open.
- At 46x36, 92x12, 40x24 and 24x24 a typed number and a click each pick a reply, and neither sends it.
- The list opens in the place of the input, and the question opens again with its page.
- `Enter` at 24x24 sends `wait for review` once.
- At 92x12 the input keeps its two rules, and the failed read draws `× pb-chat is not a bot in this repository.` on the notice row above the input's top rule.
- The constants print with the values above and the JSON inbox reads the item `answered`.

### Evidence

Copy the launch page and the list at 46x36, the open question at 46x36 before and after the number, the question at 92x12 with a picked reply, the question at 40x24 and at 24x24, the answer in the talk after `Enter` and the frame after the failed read. Keep the build's `exit=0`, the park's `exit=5`, the send's `exit=0`, both `rg` exits and the JSON inbox read.

### Pass / Fail

- **Pass**: every turn draws what it names, the question opens by itself at each size and the one send happens on `Enter` at 24x24.
- **Fail**: the list does not open in the place of the input, the question stays closed where a turn says it opens, a number or a click picks nothing, a key or click that only chooses sends, a number lands in the chat, the failed read leaves no line or the constants disagree.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Confirm it sits at `.skilled/skills/system-skilled-bots/app`.
2. The screen opens on the no-bot welcome: the first status read failed. Run `pbots status --json` and read its exit before resizing.
3. The park exits other than 5: the decision marker was not read. Read the bot's prompt in `$W/checkout/bots/pb-ask/BOT.md` and confirm the `STUB:decide=` and both `STUB:option=` lines are there.
4. The screen opens on another bot's page at 46x36: the last send went to that bot. Open the bots list with `Tab` and pick `pb-chat`.
5. The question does not open on `pb-ask`'s page: it was closed with `Esc`, or the composer holds words. Press `Ctrl+N`, or clear the draft.
6. A click does nothing: the launch carried `--no-mouse` or `TERM=dumb`, or the bytes named another cell. Read the frame and count the row again.
7. A number lands in the composer: the question was not open when the key was pressed. Read the frame before typing.
8. The failed read never draws: the drop was not committed, so the checkout still defines the bot. Run `git -C "$W/checkout" log --oneline -1` and confirm the `drop` commit.
9. The reply to `hello` never landed: the stub executor did not run. Confirm the fixture folder is on `PATH` as the world block sets it.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/phone-grid.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/style/metrics.rs` | `NARROW_BELOW`, `QUESTION_PAGE_BELOW` and `COMPOSER_FRAMED_ROWS` |
| `.skilled/skills/system-skilled-bots/app/src/state/mod.rs` | `list_shown`, which says the bots list is open |
| `.skilled/skills/system-skilled-bots/app/src/update/chat.rs` | `chat_first_choice`, which chooses a bot at start-up at every width and starts with the list closed |
| `.skilled/skills/system-skilled-bots/app/src/update/lists.rs` | `open_shown_question`, which opens the shown bot's waiting question by itself |
| `.skilled/skills/system-skilled-bots/app/src/update/overlay.rs` | `click_answer`, which chooses on a click and never sends |
| `.skilled/skills/system-skilled-bots/app/src/layout/chat.rs` | `question_screen_open` and `question_page`, which say when the question stands as a screen in the place of the input and when the card takes the whole window, and `chat_notice`, the failure row above the input's top rule |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs` | `transcript_lines` and `card_reply_at` |
| `.skilled/skills/system-skilled-bots/app/tests/card_opens.rs` | `a_guest_card_takes_a_number_and_then_enter` and `a_number_in_the_first_second_is_text` |
| `.skilled/skills/system-skilled-bots/app/tests/panes/panel.rs` | `below_sixty_columns_one_view_fills_the_body`, which proves every width starts on the page with the list closed and `Tab` opens the list in the place of the input, and `a_resize_across_sixty_keeps_the_view` |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-076
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/phone-grid.md`
