---
title: "BOT-064 -- Every switch key reaches its bot and a question opens on the bot's page"
description: "This scenario proves that `Tab` opens the bots list in the place of the input and gives the keys back, that `Alt+J` walks the list to the next bot and `Tab` closes the list on its page, that `Ctrl+Left` and `Ctrl+Right` step the open bots and wrap at both ends, that `Ctrl+N` opens the waiting question on its bot's page, that `Esc` closes the question, that the menu's `refresh` reads again and `Ctrl+L` repaints, that a composer draft survives a switch, and that `Ctrl+W` closes the shown bot's open tab."
version: 1.0.21.0
---

# BOT-064 -- Every switch key reaches its bot and a question opens on the bot's page

This document is the execution contract for `BOT-064`. It names the keys, the drawn rows and the navigation state it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and makes a throwaway world with a chat bot and a second bot whose run parks one open item, then opens the screen at 60 columns by 30 rows. The screen opens on the conversation of `pb-ask` with its waiting question open as a screen in the place of the input. `Esc` closes the question and leaves the page at rest. `Tab` opens the bots list in the place of the input, with the conversation's rows above it. `Alt+J` walks the list to the next bot, `pb-chat`, as a preview, and `Tab` closes the list and opens its page, so both bots stay open in the order the switch keys use. `Ctrl+Right` and `Ctrl+Left` step the two open bots and wrap at both ends. `Ctrl+N` opens the waiting question again as a screen in the place of the input. `Esc` closes it and leaves the card resting in the talk, with a quiet row above the composer that says `Ctrl+] brings it back` and that typing does not answer the question, and the empty composer reading a bare `❯`. A draft typed in the composer survives a switch and comes back with its bot. The menu's `refresh` reads the bots and page again, `Ctrl+L` repaints the same frame, and `Ctrl+W` closes the shown bot's open tab until no bot is left open and the page asks for a bot. The inbox read at the end proves the walk answered nothing.

### Why This Matters

The open bots are the screen's map, so a switch key that lands on another bot's page, or a close key that leaves the frame on the wrong bot, strands the operator away from the conversation they meant to see. No row draws the open bots: the page and the footer's first line name the shown bot, and the bots list shows every bot with its state. A waiting question is read on the question screen, in the list's title row and its bot row, and on the resting card, never as a count on a row that does not draw. `Ctrl+Left` and `Ctrl+Right` reach every open bot and wrap at both ends, and `Ctrl+N` brings the waiting question's bot and card into view from wherever the keys stand.

---

## 2. SCENARIO CONTRACT

- Objective: Prove `Tab` opening the bots list in the place of the input, `Alt+J` walking the list to the next bot and `Tab` closing the list on its page, the wrapping `Ctrl+Left` and `Ctrl+Right` pair, `Ctrl+N` opening the waiting question on its bot's page, the question's `Esc` close, the menu's `refresh`, `Ctrl+L` repaint, the draft that survives a switch, and `Ctrl+W` closing the shown bot's open tab.
- Real user request: `Show me that every switch key reaches its bot, that the waiting question opens on the bot's page, and that the screen returns to the bot I was on.`
- Prompt: `Show me that every switch key reaches its bot, that the waiting question opens on the bot's page, and that the screen returns to the bot I was on.`
- Expected execution process: build the binary, park one item with the stub executor, open the screen at 60x30, do the turns in it, leave with `Ctrl+D` twice, and read the inbox as JSON.
- Expected signals: the park prints `pb-ask › needs you: Ship the release notes now or wait for review? (item <item id>)` with `exit=5`. The screen opens with the question standing as a screen in the place of the input, between two rules with its head row reading `pb-ask asks` and the deadline at the right end. `Tab` opens the bots list in the place of the input: its title row reads `Bots (2)` with `? 1 needs you` at the right edge, the waiting bot's row reads `? pb-ask` with the words `Needs you · Ship the release notes now or wait for review?` beside the name and its age at the right end, and the keys line under the title reads `type to search · Enter open · / actions · Esc close` at 60 columns. `Alt+J` walks the list to `pb-chat` as a preview and `Tab` closes the list and opens `pb-chat`'s page. `Ctrl+Right` from `pb-chat` wraps to `pb-ask` and `Ctrl+Left` wraps back, and no row draws the open bots at any point. `Ctrl+N` shows the question with `Ship the release notes now or wait for review?`, `1. ship now`, `2. wait for review` and `3. Something else`, and while nothing is chosen no `Enter` sends. After `Esc` the question rests on the page as its head and its words with no reply line, the quiet row above the composer says `Ctrl+] brings it back` and that typing does not answer the question, and the composer reads a bare `❯`. The composer draft `Answer after the review` returns with `pb-ask` after switching away and back. The menu's `refresh` reads everything again, and the footer's first line names no age while the reading is under a minute old. `Ctrl+L` redraws the same frame. `Ctrl+W` closes the shown bot's open tab, and closing the last one leaves a page reading `No bot chosen.` with `Press Tab and pick one in the bots list.` under it. The inbox read holds one open item with a null answer.
- Desired user-visible outcome: the operator walks the open bots with the switch and close keys, opens the waiting question on its bot's page, answers nothing by accident on the way, and comes back to the draft they left.
- Pass/fail: PASS if every turn draws what it names below and the final inbox read holds the item open with no answer. FAIL if a switch key lands on the wrong bot, the switch refuses to wrap, `Ctrl+N` opens the wrong page or card, `Esc` answers an item, the draft is lost across a switch, `Ctrl+W` leaves the bot open, or the item reads answered.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me that every switch key reaches its bot, that the waiting question opens on the bot's page, and that the screen returns to the bot I was on.`

> **A real terminal.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **One stub executor.** `pbots` puts the shipped test executor first on PATH, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model. `STUB:decide=` makes it print the decision marker, and each `STUB:option=` adds one choice, so the parked item is the same every run.

> **The size matters.** Resize the terminal to 60 columns by 30 rows before the first turn. The conversation takes the whole width at every size, and on it an open question stands as a screen in the place of the input wherever the screen holds what an answer needs, taking the whole window only where it does not.

> **Keys from tmux.** A runner driving the screen through tmux sends `Ctrl+N` as `send-keys C-n`, `Alt+J` as `M-j`, and `Ctrl+Left` and `Ctrl+Right` as the terminal's own control-arrow bytes.

### Commands

Run from the repository root in a POSIX shell. One block: the block builds the binary once, parks the item, opens the screen, and reads the inbox once the screen has exited. The park line prints `pb-ask › needs you: Ship the release notes now or wait for review? (item <item id>)` with `exit=5`. The second block removes the world.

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
# 2. Add the bot that asks, then park one open item.
mkdir -p "$W/checkout/bots/pb-ask"
printf -- '---\nid: pb-ask\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAsk a question.\nSTUB:decide=Ship the release notes now or wait for review?\nSTUB:option=ship now\nSTUB:option=wait for review\n' > "$W/checkout/bots/pb-ask/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "asking bot"
pbots enable pb-ask >/dev/null 2>&1; echo "exit=$?"
pbots chat pb-ask --message "Ask a question."; echo "exit=$?"
# 3. Open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
pui; echo "screen exit=$?"
# 4. Read the inbox to confirm the walk answered nothing.
pbots inbox --json | "$NODE" -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const o=JSON.parse(s);for(const i of o.items)console.log([i.id,i.state,JSON.stringify(i.answer)].join(" | "))})'; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- the question opens by itself and Esc closes it

- Action: wait for the first reads, read the screen, press `Esc` once and read the page.
- Expected: once the questions are read, the waiting question stands as a screen in the place of the input, with the conversation's rows above it: two rules across the full width with the card between them and no box around the rows, its head row reading `pb-ask asks` with the deadline at the right end, then `Ship the release notes now or wait for review?`, the words `pb-ask works in your checkout. Its changes are not measured.` and the answers `1. ship now`, `2. wait for review` and `3. Something else`. A quiet keys row under the lower rule reads `Nothing chosen yet · 1-3 or ↑↓ choose · Esc later` at 60 columns. No header line and no status bar draw on the page: a conversation draws no key legend row, so no `ANSWER` chip and no `1-3 Choose` or `Esc Later` labels stand on any row; the page's two quiet footer lines stand under the screen, and while nothing is chosen no `Enter` sends. One quiet row reads `Enter Read on` only while the evidence is taller than its room; here everything fits, so no such row stands.
- Expected: `Esc` closes the question. The card rests in `pb-ask`'s talk under its head `? pb-ask asks` with the deadline at the right end and the question under it, with no reply line. A quiet row above the composer says `Ctrl+] brings it back` and that typing does not answer the question, and the composer's one row reads a bare `❯` between its two rules. The two quiet footer lines stand under them, the first naming the checkout folder and `pb-ask`. No tab row draws: `pb-ask` stays open in the order the switch keys use. The closed question does not open again by itself.

### Turn 2 -- Tab opens the bots list in the place of the input

- Action: press `Tab` and read the list.
- Expected: the bots list stands in the place of the input and holds the keys, with the conversation's rows above it and the page's two quiet footer lines under it. Its title row reads `Bots (2)` with `? 1 needs you` at the right edge, and the waiting bot's row reads `? pb-ask` with the words `Needs you · Ship the release notes now or wait for review?` beside the name, cut with an ellipsis where the width runs out, and its age at the right end. The keys line under the title reads `type to search · Enter open · / actions · Esc close` at 60 columns. No header line, no status bar and no tab row draw on the page.

### Turn 3 -- Alt+J walks the list and Tab closes it on the next bot's page

- Action: press `Alt+J`, read the list, then press `Tab` and read the page.
- Expected: after `Alt+J` the list's pick stands on `pb-chat`, the next bot in the list's order, as a preview while the list keeps the keys. No tab opens for a bot the walk passes.
- Expected: `Tab` closes the list and gives the page the keys, and the page shows `pb-chat`. Both bots stay open in the order `Ctrl+Left` and `Ctrl+Right` use, and no row draws them. Once the chat read lands, the page carries the start header: the name `bots`, its key rows and the line `pb-chat has no conversation yet. Write a message to start one.`

### Turn 4 -- Ctrl+Right and Ctrl+Left step the open bots and wrap

- Action: press `Ctrl+Right`, read the page and the footer's first line, then press `Ctrl+Left`.
- Expected: `Ctrl+Right` from the last open bot wraps to the first: the page shows `pb-ask` with the card resting in the talk and no question opened over it, and the footer's first line names `pb-ask`. `Ctrl+Left` wraps back to `pb-chat`, whose page shows `pb-chat` again. No row draws the open bots and none carries a count.

### Turn 5 -- Ctrl+N opens the waiting question again

- Action: press `Ctrl+N` and read the screen.
- Expected: `Ctrl+N` shows the question of `pb-ask` as a screen in the place of the input: two rules across the full width with the card between them, its head row reading `pb-ask asks` with the deadline at the right end, the question, then `1. ship now`, `2. wait for review` and `3. Something else`, with a quiet keys row under the lower rule reading `Nothing chosen yet · 1-3 or ↑↓ choose · Esc later` at 60 columns, with the conversation's rows above and the page's two quiet footer lines under the screen. No status bar draws on the page: a conversation draws no key legend row, so no `ANSWER` chip and no `1-3 Choose` or `Esc Later` labels stand on any row. Nothing is sent.

### Turn 6 -- Esc closes the question and leaves the card at rest

- Action: press `Esc` and read the card and the footer.
- Expected: the question closes and rests in `pb-ask`'s conversation under its head `? pb-ask asks` with the deadline at the right end and the question under it, with no reply line. A quiet row above the composer says `Ctrl+] brings it back` and that typing does not answer the question, and the composer's row reads a bare `❯`. The page's two quiet footer lines draw again, the first naming `pb-ask`, and the answer keys are gone.

### Turn 7 -- a composer draft survives a switch

- Action: press `Enter` to start typing, type `Answer after the review`, press `Ctrl+Right`, read the composer, then press `Ctrl+Left` and read the composer again.
- Expected: on `pb-ask`, typing draws the draft on the composer row as `❯ Answer after the review`. `Ctrl+Right` switches to `pb-chat`'s page, whose composer is empty and at rest. `Ctrl+Left` returns to `pb-ask`'s page, where the composer still holds `❯ Answer after the review` and the caret still stands in the draft.

### Turn 8 -- the menu's refresh reads again and Ctrl+L repaints

- Action: press `Esc` to leave typing, press `Ctrl+P`, type `refresh`, press `Enter`, read the footer's first line, then press `Ctrl+L` and read the frame.
- Expected: `refresh` asks for the reads again. The footer's first line names no age, because an age stands there only from one minute. `Ctrl+L` clears and redraws the same frame: the same `pb-ask` page with its waiting question, the same composer and the same two footer lines, with nothing lost and no key needed twice.

### Turn 9 -- Ctrl+W closes the shown bot's open tab

- Action: press `Ctrl+W`, read the page, press `Ctrl+W` again and read it again.
- Expected: the first `Ctrl+W` closes `pb-ask`'s open tab and hands the page to its neighbour `pb-chat`, so the page and the footer's first line show `pb-chat`. The second `Ctrl+W` closes the last open tab, and the page reads `No bot chosen.` with `Press Tab and pick one in the bots list.` under it and the key lines `Tab bots list`, `? every key` and `/ Ctrl+P commands` under that, at 60 columns and at 80 columns alike. No row draws the open bots at any point. Nothing reopens by itself.

### Turn 10 -- Ctrl+D twice leaves the screen

- Action: press `Ctrl+D`, read the hint, then press `Ctrl+D` again inside its two second window.
- Expected: the first press draws `Second Ctrl+D quits` on the footer's first line, in the place of the folder and bot words, and does not leave. The second closes the screen with `screen exit=0`.

### Expected

- The park line names the item with `exit=5` before the screen opens.
- The screen opens with the waiting question as a screen in the place of the input, and `Esc` closes it.
- `Tab` opens the bots list in the place of the input, whose title row reads `Bots (2)` with `? 1 needs you` at the right edge and whose waiting bot's row reads `? pb-ask` with the words `Needs you ·` and the question beside it.
- `Alt+J` walks the list to `pb-chat` and `Tab` closes the list on its page. Both bots stay open in the switch order and no row draws them.
- `Ctrl+Left` and `Ctrl+Right` step the open bots and wrap at both ends.
- `Ctrl+N` shows the question with the two options numbered first, then `Something else`, with no `Enter` sending while nothing is chosen.
- `Esc` closes the question and leaves the card at rest in the conversation, with the composer reading a bare `❯` and the page's two footer lines drawing again.
- The composer draft `Answer after the review` returns with `pb-ask` after switching away and back.
- The menu's `refresh` reads again and the footer's first line names no age. `Ctrl+L` repaints the same frame.
- `Ctrl+W` closes the shown bot's open tab and hands the page to its neighbour. Closing the last one leaves `No bot chosen.` with `Press Tab and pick one in the bots list.` under it.
- The final inbox read prints one row with `state` reading `open` and `answer` reading `null`, with `exit=0`.

### Evidence

Copy the frame at each decisive moment: the question and the page after `Esc` in Turn 1, the bots list with its title row, bot rows and keys line after Turn 2, the page after `Tab` in Turn 3, the page and the footer's first line after each press in Turn 4, the question after Turn 5, the waiting question after Turn 6, the composer with its returned draft after Turn 7 and the `No bot chosen.` page after Turn 9. Keep the park line with its `exit=5`, both enable lines with their exits, and the whole inbox read with its `open` and `null` row and its `exit=0`. Every quoted line is checked in `.skilled/skills/system-skilled-bots/app/src/keys/`, `.skilled/skills/system-skilled-bots/app/src/state/tabs.rs`, `.skilled/skills/system-skilled-bots/app/src/screens/bot_panel.rs`, `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs`, `.skilled/skills/system-skilled-bots/app/src/components/composer.rs` and the other files the anchors table names.

### Pass / Fail

- **Pass**: every turn draws the list, question, page, footer lines and draft named above, and the inbox read holds the item open with a null answer.
- **Fail**: a switch key lands elsewhere, the switch does not wrap, `Ctrl+N` opens another bot's question, `Esc` answers an item, the draft is lost across a switch, `Ctrl+W` leaves the bot open, the repaint loses the frame, or the item reads answered.
- **Skip**: only when there is no interactive terminal to run the live screen, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Check that the checkout holds `.skilled/skills/system-skilled-bots/app/` before running any turn.
2. The park line never prints or the chat exits 0: the stub executor is not on PATH, so no decision marker reached the runner. Read the `penv` PATH line and check the stub folder holds the `codex` stand-in.
3. The question does not open: the inbox read has not landed. Wait one poll and read again.
4. A switch key does nothing: the terminal swallowed `Alt` or did not send the control-arrow sequence. Send the key from tmux as `C-n`, `M-j`, or the terminal's own control-arrow bytes.
5. The draft is empty after a switch: the switch cleared the composer. Read `capture_page` and `restore_page` in `src/state/tabs.rs` and confirm the draft and mode move with their bot.
6. `Ctrl+W` closes nothing: the composer still holds typing, where `Ctrl+W` deletes a word. Leave typing with `Esc` and press it again.
7. The last close leaves a bot's page in place of `No bot chosen.`: the page reopened a bot by itself. Read `tabs_close_last_leaves_the_choose_a_bot_page` in `tests/panes/tabs.rs` and the `tabs.opened` guard in `chat_first_choice`.
8. `Ctrl+L` leaves the frame broken until the next key: the repaint cleared the buffer but the next draw never came. Read the redraw effect in `.skilled/skills/system-skilled-bots/app/src/app.rs` and compare the drawn frame with the reducer's effect.
9. The final inbox read prints an answer: a key on the walk sent one. Read the question's answer keys in `src/keys/overlay.rs` and find the turn that answered, then rerun the block in a fresh world.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/tabs-and-navigation.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/keys/shell.rs` | The `Tab`, `Ctrl+N`, `Alt+J/K`, `Ctrl+Left/Right` and `Ctrl+W` rows and their conditions |
| `.skilled/skills/system-skilled-bots/app/src/state/tabs.rs` | The open-bot order, the wrap at either end and the per-bot pages that keep a draft |
| `.skilled/skills/system-skilled-bots/app/src/update/tabs.rs` | Opening, focusing, stepping across and closing the open bots |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_panel.rs` | The bots list in the place of the input: one row per bot with its words and age |
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | The list's title row, keys line, search row and bot rows |
| `.skilled/skills/system-skilled-bots/app/src/components/header.rs` | The header line, which draws on the screens that are not a conversation |
| `.skilled/skills/system-skilled-bots/app/src/components/question_card.rs` | `open_line` draws one row of the open question and `draw_page` draws the question that takes the whole window |
| `.skilled/skills/system-skilled-bots/app/src/components/footer_keys.rs` | The two quiet footer lines under the input and the cue for another bot that waits |
| `.skilled/skills/system-skilled-bots/app/src/components/composer.rs` | The bare `❯` row, the hint words that draw only while a question waits or a refusal is held, and the drawn draft rows between two rules |
| `.skilled/skills/system-skilled-bots/app/src/components/status_line.rs` | The status words that take the footer's first line while they stand: the exit hint, a toast, a failure line and a finished run |
| `.skilled/skills/system-skilled-bots/app/src/layout/overlay.rs` | The card prompt's content and numbered replies |
| `.skilled/skills/system-skilled-bots/app/tests/panes/tabs.rs` | The open-bot tests: opening, switching, closing the last tab and the list's size sweep |

The wrap at either end is [SOURCE: .skilled/skills/system-skilled-bots/feature-catalog/terminal-screen/terminal-screen.md:40]. The start-up state is [SOURCE: .skilled/skills/system-skilled-bots/app/src/state/mod.rs] (`start_state`), the typing choice at start-up is [SOURCE: .skilled/skills/system-skilled-bots/app/src/update/chat.rs] (`chat_first_choice`), and the exit hint is [SOURCE: .skilled/skills/system-skilled-bots/app/src/state/context.rs] (`EXIT_HINT_MS`).

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-064
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/tabs-and-navigation.md`
