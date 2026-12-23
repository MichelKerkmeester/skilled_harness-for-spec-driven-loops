---
title: "BOT-076 -- At phone sizes one view shows at a time and a waiting question takes a number or a click"
description: "This scenario proves that below 60 columns the screen shows the bots list or the bot page and never both, that a waiting question of the shown bot opens by itself and takes a typed number or a click at 46x36, 92x12, 40x24 and 24x24, that nothing is sent before a second step, and that on a short body a chat read failure is said at the status bar's right end."
version: 1.0.15.0
---

# BOT-076 -- At phone sizes one view shows at a time and a waiting question takes a number or a click

This document is the execution contract for `BOT-076`. It names the phone sizes, the list and the page, the question that opens by itself, the bare composer and the row that carries a failed read, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and makes a throwaway world with two bots: a chat bot and an asking bot whose prompt carries the decision marker and two options. The block parks one needs-you item with the asking bot and sends `hello` to the chat bot so the shipped stub executor answers `stub done`.

The operator sizes the window to 46 columns by 36 rows, the portrait shape a phone over SSH gives, and opens the screen. Below 60 columns it opens on the bots list, which has the whole body. `Up` picks the asking bot and `Enter` shows its page, where its question opens by itself. The operator answers it up to the last step with a typed number and with a click, takes each back with `Esc`, then does the same at 92x12, at 40x24 and at 24x24. At 24x24 `Enter` sends the answer.

The operator then returns to 92x12, shows the chat bot, reads the bare composer, drops the chat bot from a second shell and runs the menu's `refresh`: the transcript read fails, and because the composer draws no frame the status bar says the failure at its right end. The operator leaves with `Ctrl+D` twice, reads the constants and the JSON inbox.

### Why This Matters

A phone over SSH shows about 46 columns by 36 rows in portrait and 92 by 12 in landscape. A list above a page left neither enough rows, so below 60 columns one of the two has the whole body and `Tab` switches. A question that waits has to be answerable there with what a phone has: a number key or a tap. It opens by itself, so no key is needed to reach it, and a number typed at it never goes to the bot as a chat message. No single key and no single click sends an answer. On the short landscape body the composer drops its frame to one bare row and a failed read moves to the status bar's right end.

---

## 2. SCENARIO CONTRACT

- Objective: Prove that at 46x36, 92x12, 40x24 and 24x24 the waiting question of the shown bot opens by itself and takes a typed number or a click, that below 60 columns the list and the page never draw together, and that a short body draws the bare composer and says a failed read on the status bar.
- Real user request: `Show me my screen the way a phone sees it, and let me answer the waiting question there with a number or a tap.`
- Prompt: `Show me my screen the way a phone sees it, and let me answer the waiting question there with a number or a tap.`
- Expected execution process: build the release binary, park one needs-you item and send `hello` in the throwaway world, open the screen at 46x36, pick the asking bot, pick and take back with a number and a click, repeat at 92x12, 40x24 and 24x24, send at 24x24, read the bare composer and a failed read at 92x12, then leave with `Ctrl+D` twice and read the constants and the JSON inbox.
- Expected signals: at 46x36 the launch frame is the bots list alone, with `Tab Page` on the status bar where it fits. After `Enter` on `pb-ask` its question opens under the title `QUESTION` with `1  ship now`, `2  wait for review` and `3  Something else`. A number or a click chooses a reply and the status bar leads with `Enter Send` and its number, without sending. At 92x12 the question takes the whole window. At 40x24 and 24x24 the question opens by itself again each time the page comes back. `Enter` at 24x24 sends and leaves `✓ You answered` in the talk. At 92x12 a chat read failure reads `× pb-chat is not a bot in this repository.` at the status bar's right end. The JSON inbox reads the item `answered` with `wait for review`.
- Desired user-visible outcome: the operator answers a waiting question on a phone-sized screen with a number or a tap and never sends it by accident.
- Pass/fail: PASS if every turn draws what it names and the one send happens on `Enter` at 24x24. FAIL if the list and the page draw together below 60 columns, the question does not open by itself, a number or a click does nothing, a single key or click sends, a number reaches the chat as a message, or the failed read leaves no line.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me my screen the way a phone sees it, and let me answer the waiting question there with a number or a tap.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor. The two sends of step 1 are CLI sends, so the guard covers them both.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model: the asking bot's prompt carries the `STUB:decide=` marker and two `STUB:option=` lines, and the chat bot answers `stub done`.

> **Two shells.** Turn 7 drops the chat bot from a second shell while the screen stays open: step 1 echoes the world path, and the second shell sets `W` to it before running the drop line printed in turn 7.

> **The sizes are exact.** Size the window to 46 columns by 36 rows before the block reaches `pui`. A window one column or one row away may draw another frame, because each breakpoint sits on a constant: `RULED_SIDEBAR_FROM` decides whether one view fills the body, `QUESTION_PAGE_BELOW` whether the question always takes the whole window and `COMPOSER_FRAMED_ROWS` the composer's frame.

> **Clicks and keys from tmux.** The screen holds the mouse by default, so a click acts. A runner driving the screen through tmux resizes with `tmux resize-window -t <window> -x 46 -y 36` and sends a click as the terminal's own mouse bytes with `send-keys -H`: `ESC [ < 0 ; <column> ; <row> M` and then the same bytes ending in `m`, both counted from 1. Press `Esc` once where a turn says so: a second `Esc` closes the question, and `Ctrl+N` opens it again.

### Commands

Run from the repository root in a POSIX shell. One block, nine turns: the block builds the binary once, parks the item and sends the line, opens the screen, and reads the constants and the JSON inbox once the screen has exited. The second block removes the world.

```bash
# 1. Build the binary once, then a throwaway world with one chat bot and one asking bot.
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui"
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
rg -n 'RULED_SIDEBAR_FROM|RULED_SIDEBAR_MIN|RULED_SIDEBAR_MAX|QUESTION_PAGE_BELOW|COMPOSER_FRAMED_ROWS' "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs"; echo "exit=$?"
rg -n 'fn transcript_lines' "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs"; echo "exit=$?"
# 4. Turn 9: read what the session left in the throwaway state root. --all lists an answered item.
pbots inbox --json --all; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- 46 columns by 36 rows open on the bots list

- Action: with the window at 46 columns by 36 rows, run the block and wait for the first reads to land.
- Expected: the bots list has the whole body and no bot page draws under it or beside it. The header line reads ` BOTS`, `1 needs you` and, at its right end, `Ctrl+N Next question`.
- Expected: `NEEDS YOU  1` stands over `pb-ask`. Its first line is the mark and the name, and its second line is the age and then `Ship the release notes now or wait for review?`, cut with `…` where the line ends. `DONE  1` stands over `pb-chat`, which the list marks as the shown bot because the last send went to it.
- Expected: the status bar reads `BOTS    Enter Open    Tab Page    e Edit`. No question has opened, because the list holds the keys.

### Turn 2 -- the question opens by itself and takes a number or a click at 46x36

- Action: press `Up` to pick `pb-ask`, then press `Enter`.
- Expected: the page takes the whole body and the question opens with it, with no `Ctrl+N`. It reads from the top: the rule `QUESTION`, `pb-ask asks` with the deadline at its right, the question wrapped, the block `Change` with `pb-ask works in your checkout. Its changes are not measured.`, the replies `1  ship now`, `2  wait for review` and `3  Something else`, a rule, `pb-ask starts nothing until you answer.` and the status bar, which reads `ANSWER    ↑↓ Choose    Esc Later    Ctrl+T`. The bar names no `Enter` while nothing is chosen.
- Action: type `2`.
- Expected: `wait for review` takes the cursor mark, the line under the rule reads `pb-ask goes on with this answer in a new run.`, the status bar reads `ANSWER    Enter Send 2    Esc Change` and nothing is sent.
- Action: press `Esc`, then click the `ship now` row.
- Expected: `Esc` takes the choice back, so the status bar no longer names `Enter Send`. The click moves the cursor mark to `ship now` and the status bar leads with `Enter Send 1`. Nothing is sent.
- Action: press `Esc`.
- Expected: the line under the rule reads `pb-ask starts nothing until you answer.` again and the question stays open.

### Turn 3 -- 92 columns by 12 rows give the question the whole window

- Action: resize the window to 92 columns by 12 rows.
- Expected: 12 rows hold no card beside the bots panel, so the question takes the whole window under the header line and the panel is hidden. It draws the rule `QUESTION`, `pb-ask asks` with its deadline, the question on one row, the block `Change` and the three replies. The blank rows and the line under the replies are gone, because they give way first.
- Action: type `1`.
- Expected: `ship now` is chosen, the status bar reads `ANSWER    Enter Send 1    Esc Change    Tab Bots` and nothing is sent.
- Action: press `Esc`, then click the `wait for review` row.
- Expected: the click chooses `wait for review`, the status bar names `Enter Send 2` and nothing is sent.
- Action: press `Esc`.
- Expected: the pick is taken back and the question stays open.

### Turn 4 -- 40 columns by 24 rows open the question again with the page

- Action: resize the window to 40 columns by 24 rows, press `Tab`, then press `Tab` again.
- Expected: after the resize the question has the whole body and the list is hidden. The first `Tab` shows the bots list alone. The second `Tab` shows the page, and the question opens by itself with nothing chosen, so the status bar starts `ANSWER    1-3 Choose    Esc Later`. A card that opened by itself takes no number in its first second, so wait that long before the next key.
- Action: type `1`, press `Esc`, then click the `wait for review` row and press `Esc`.
- Expected: the number picks `ship now` with `Enter Send 1`, the click picks `wait for review` with `Enter Send 2`, each `Esc` takes the pick back and nothing is sent.

### Turn 5 -- 24 columns by 24 rows, where Enter sends

- Action: resize the window to 24 columns by 24 rows, press `Tab`, then press `Tab` again.
- Expected: the list shows alone and then the question opens by itself. The header line names `1 needs you` and leaves out ` BOTS`, which does not fit beside it. Under 40 columns the deadline stands on its own row above `pb-ask asks`. The status bar reads `1-3 Choose  Esc Later` with no chip, because the chip does not fit beside its first two keys.
- Action: type `1`, press `Esc`, then click the `wait for review` row.
- Expected: the number picks `ship now` and the click picks `wait for review`. The status bar reads `Enter Send 2  Esc` and nothing is sent.
- Action: click the `wait for review` row again.
- Expected: the second click sends nothing and the reply stays chosen.
- Action: press `Enter`.
- Expected: `Enter` sends the chosen reply. The question closes and the talk ends on `✓ You answered`, the question wrapped under it, `“wait for review”` and `Ctrl+X Take back 9s`, which counts down for ten seconds.

### Turn 6 -- the short body draws the bare composer

- Action: resize the window to 92 columns by 12 rows, then press `Tab`, press `Down` until `pb-chat` is the shown bot and press `Enter`. For the rest of the ten seconds the header line offers `Ctrl+X Take back pb-ask` at its right end.
- Expected: the bots panel stands beside the page again, with `pb-ask` under `SCHEDULED  1` and `Answered. Runs next.` on its second line. The page shows `pb-chat` with `stub done` in view under the bot's own head line, a time and `pb-chat`. The composer is one bare row that reads `❯ Message pb-chat` with no frame around it, because the eight text rows of this page are under the nine `COMPOSER_FRAMED_ROWS` names.

### Turn 7 -- a chat read failure on the short body is said on the status bar

- Action: in a second shell, set `W` to the world path step 1 printed and run `git -C "$W/checkout" rm -rq bots/pb-chat && git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m drop; echo "exit=$?"`. Back in the screen, press `Ctrl+P`, type `refresh` and press `Enter`. The letter `r` starts a message on the page.
- Expected: the drop prints `exit=0`, and the transcript read fails, because the runtime refuses the conversation of a bot the checkout no longer defines.
- Expected: the status bar's right end reads `× pb-chat is not a bot in this repository.`, because on a short body the composer draws no frame and the page has no notice row of its own.
- Expected: the transcript keeps the turns of the last successful read and draws `Messages from the last successful read stay on screen.` under them.
- Action: read the composer row. Press no `Esc` here, because at rest `Esc` moves the keys to the bots panel.
- Expected: the bare composer row reads `❯ bot-unknown: pb-chat`, and the status bar starts `READ    Esc Bots` with no `Enter Type`, because the read's refusal holds the composer.

### Turn 8 -- the screen leaves on the second press

- Action: press `Ctrl+D`, read the status bar, then press `Ctrl+D` again inside its two second window.
- Expected: the first press draws `Second Ctrl+D quits` at the status bar's right end and the second leaves the screen.

### Turn 9 -- the constants and the answered item

- Action: run the block's steps 3 and 4.
- Expected: the first `rg` prints `RULED_SIDEBAR_FROM` 60, `RULED_SIDEBAR_MIN` 25, `RULED_SIDEBAR_MAX` 40, `QUESTION_PAGE_BELOW` 80 and `COMPOSER_FRAMED_ROWS` 9, all in `src/style/metrics.rs`. The second prints `fn transcript_lines` in `src/screens/bot_page.rs`.
- Expected: the JSON holds one item whose `state` reads `answered` and whose answer is `wait for review`.

### Expected

- At 46x36 the screen opens on the bots list alone, and `Enter` on `pb-ask` shows its page with the question already open.
- At 46x36, 92x12, 40x24 and 24x24 a typed number and a click each pick a reply, and neither sends it.
- Below 60 columns the list and the page never draw together, `Tab` switches between them and the question opens again with its page.
- `Enter` at 24x24 sends `wait for review` once.
- At 92x12 the composer is one bare row, and the failed read draws `× pb-chat is not a bot in this repository.` at the status bar's right end.
- The constants print with the values above and the JSON inbox reads the item `answered`.

### Evidence

Copy the list at 46x36, the open question at 46x36 before and after the number, the question at 92x12 with a picked reply, the question at 40x24 and at 24x24, the answer in the talk after `Enter` and the frame after the failed read. Keep the build's `exit=0`, the park's `exit=5`, the send's `exit=0`, both `rg` exits and the JSON inbox read.

### Pass / Fail

- **Pass**: every turn draws what it names, the question opens by itself at each size and the one send happens on `Enter` at 24x24.
- **Fail**: the list and the page draw together below 60 columns, the question stays closed where a turn says it opens, a number or a click picks nothing, a single key or click sends, a number lands in the chat, the failed read leaves no line or the constants disagree.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Confirm it sits at `.skilled/skills/system-skilled-bots/runtime/bots-tui`.
2. The screen opens on the no-bot welcome: the first status read failed. Run `pbots status --json` and read its exit before resizing.
3. The park exits other than 5: the decision marker was not read. Read the bot's prompt in `$W/checkout/bots/pb-ask/BOT.md` and confirm the `STUB:decide=` and both `STUB:option=` lines are there.
4. The screen opens on the page at 46x36 instead of the list: the window was wider than 59 columns when the screen started, or the composer already held words. Resize, leave and run `pui` again.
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

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs` | `RULED_SIDEBAR_FROM`, `QUESTION_PAGE_BELOW` and `COMPOSER_FRAMED_ROWS` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs` | `one_view` and `list_shown`, which say which view fills the body |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs` | `chat_first_choice`, which opens a narrow start on the list, and the test `a_narrow_start_opens_on_the_list` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/lists.rs` | `open_shown_question`, which opens the shown bot's waiting question by itself |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs` | `click_answer`, which chooses on a click and never sends |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | `question_page`, which says when the question takes the whole window |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | `transcript_lines` and `card_reply_at` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/card_opens.rs` | `a_guest_card_takes_a_number_and_then_enter` and `a_number_in_the_first_second_is_text` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/panel.rs` | `below_sixty_columns_one_view_fills_the_body` and `a_resize_across_sixty_keeps_the_view` |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-076
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/phone-grid.md`
