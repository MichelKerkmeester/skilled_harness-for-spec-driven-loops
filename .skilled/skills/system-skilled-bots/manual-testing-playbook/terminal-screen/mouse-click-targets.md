---
title: "BOT-072 -- Every mouse click target answers where the pointer names it"
description: "This scenario proves that a left click runs the target the pointer names on the one screen: a status bar key hint on a screen that draws the bar runs its key, a menu entry runs as Enter does and a verb opens its confirm line, each welcome key line runs its key's action, a composer cell focuses at rest and places the caret while typing, a click on a bot's row in the bots list picks it and a click on the picked row opens that bot, a click on a reply of the open question chooses it and a click on the send line sends it, a send that waits draws its notice with no failed mark and no key, so a click on that row sends nothing, a refused send stands as a failed turn and goes out again on `Enter`, the transcript markers jump to the ends they name, a blank row of the list names nothing, and a click outside the open menu closes the menu and nothing else."
version: 1.1.16.0
---

# BOT-072 -- Every mouse click target answers where the pointer names it

This document is the execution contract for `BOT-072`. It names every target a left click can land on, the clicks that name nothing and the capture the clicks need. It gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and makes a throwaway world that holds two bots, then parks one item with the asking bot, so its page holds an open question and a conversation to click in. The question opens by itself, and the operator closes it to reach the other targets. The welcome's key lines draw only while no bot is chosen, so the operator closes the open tabs to reach them. The screen opens on the parked bot's page at 120 columns by 30 rows, where the conversation is the whole terminal and the bots list opens in the place of the input with `Option+S`.

The operator then works every click target the screen offers: each line of the welcome block, the composer's own cells at rest and while typing, the help panel and the command menu opened from the welcome, a bot's row in the bots list, a reply on the open question, the command menu's entries and its confirm line, the help panel's status bar `Esc Back` hint, the two transcript markers at a height where the transcript overflows, the plain notice row a send that waits leaves behind and the failed turn a refused send leaves, which names the key that sends the kept line again. Among the turns sit the clicks that must do nothing: the heading of the start header, and a blank row of the list.

The operator leaves with `Ctrl+D` twice and reads the inbox and the transcript the turns left behind.

### Why This Matters

The mouse is the second way to work the screen, and the only one whose targets are invisible: the operator points at a cell and the screen has to decide what that cell means. A click that runs the wrong key, or a click that slips through an open menu to the page under it, acts on something the operator never aimed at. A reply is a write, so one click must never answer: it chooses the reply, as its digit does, and only `Enter` or a click on the send line sends the chosen reply.

The notice row and the markers are the cases where a click lands on a row of text rather than on a key or a list entry: a send that waits leaves a notice with no key beside it, so its cells have to act on nothing, a send that is refused leaves a failed turn that names its reason and keeps the words in the input, and a scrolled transcript offers its two ends as buttons. Each has to answer as the row draws it, or the operator who clicks is working a different screen than the operator who types.

---

## 2. SCENARIO CONTRACT

- Objective: Prove every row of the click-target table on the live screen: the status bar key hint on the help panel, the command menu entry and its confirm line, the welcome key lines, the composer cell at rest and while typing, a bot's row in the bots list and the pick a click makes, the open question's replies and its send line, the waiting notice row that carries no key, the failed turn a refused send leaves, the two transcript markers, the blank row of the list that names nothing and the click outside the open menu that closes it.
- Real user request: `Show me every thing a mouse click does on the bot screen, and the clicks that do nothing.`
- Prompt: `Show me every thing a mouse click does on the bot screen, and the clicks that do nothing.`
- Expected execution process: build the release binary, build the throwaway world with two bots, park one item, open the screen at 120x30, show `pb-chat` from the bots list, work the composer cells, close the tabs with `Ctrl+W` and work the welcome lines, the help and the menu, the list's bot rows and blank row, the question's replies, the menu entry and the help panel's status bar hint, the unbound theme key, the transcript markers at 120x11, the waiting notice's row and the refused send's failed turn, leave with `Ctrl+D` twice, then read the inbox and the transcript.
- Expected signals: a click on `pb-chat`'s row in the bots list picks it and a click on the picked row closes the list and shows it, and `b` opens no list and starts a message. With no bot chosen the `?`, `/ Ctrl+P` and `Tab` clicks open help, open the menu and open the bots list. A click on the start header names nothing. The composer cell focuses at rest and places the caret while typing, so `hi` with a click and an `X` reads `hXi`. A click on a bot's row picks it and a click on the picked row closes the list and shows that bot, a blank row of the list names nothing, and a click outside the open menu closes the menu and nothing else. A click on `wait for review` chooses it, as `2` would, a click on the words `Esc to change` sends nothing, a press on the send line that is let go elsewhere sends nothing and a click on the words `Enter to send` sends it, so the page draws `✓ You answered` with `“wait for review”` on a quiet row under it and the block's `--all` read names the item answered. The menu entry click opens `Pause pb-ask?  Its schedule stops until you resume it` over `bots pause -- pb-ask`. The `Esc Back` click on the help panel's status bar closes the help panel. The marker clicks jump to the top of the transcript and back to the newest entry. The waiting notice draws with no failed mark and no key, so a click on its row sends nothing. The refused send stands as a failed turn reading `× bots: bot-unknown: pb-gone` with `back in the input · Enter sends it again` at its right, no notice row says it a second time and `Enter` sends the kept line into the same refusal.
- Desired user-visible outcome: the operator sees the pointer act on every target the screen draws, and knows the cells that only look clickable.
- Pass/fail: PASS if every named click does what its turn expects and the no-op clicks change nothing. FAIL if a click acts on the wrong target, one click on a reply sends it, a press on the send line that is let go elsewhere sends it, a no-op click shows a bot or picks a row, a click outside the open menu runs an entry or shows a bot, a marker jumps to the wrong end, the waiting notice carries a failed mark or a key, a click on it sends the draft, the refused send leaves no failed turn, a second one appends another or the item reads open after the answer.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me every thing a mouse click does on the bot screen, and the clicks that do nothing.`

> **A real terminal.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **The mouse is captured.** A click acts only while the screen holds the mouse, which it does by default. A launch with `--no-mouse`, `TERM=dumb` or a piped stdout leaves every click here dead.

> **The sizes matter.** Open the terminal at 120 columns by 30 rows before the first turn: the bots list opens in the place of the input with the page above it at any width, so a bot's row and the page's rows are both in reach, and 30 rows leave the page room for the welcome block and its key lines, the card and the composer's frame. Turn 15 resizes to 120 columns by 11 rows, where the transcript outgrows its window, and turn 16 resizes back, because the notice row stands above the composer's frame only on a tall page.

### Commands

Run from the repository root in a POSIX shell. One block, eighteen turns: the block builds the binary once, writes the throwaway world, parks one item, opens the screen, and reads the world once the screen has exited. The second block removes the world.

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
mkdir -p "$W/checkout/bots/pb-ask"
printf -- '---\nid: pb-ask\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAsk a question.\nSTUB:decide=Ship the release notes now or wait for review?\nSTUB:option=ship now\nSTUB:option=wait for review\n' > "$W/checkout/bots/pb-ask/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "chat bot"
penv() { env HOME="$W/acct" SKILLED_BOTS_STATE_ROOT="$W/state" PATH="$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$@"; }
pbots() { penv "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout"; }
pui() { penv TERM="${TERM:-xterm-256color}" "$UI" --repo "$W/checkout" --skilled-tree "$REPO_ROOT" "$@"; }
pbots enable pb-chat >/dev/null 2>&1; echo "exit=$?"
pbots enable pb-ask >/dev/null 2>&1; echo "exit=$?"
# Park one item, so the page holds an open question whose replies take a click.
pbots chat pb-ask --message "Ask a question."; echo "exit=$?"
# 2. Open the screen. Do turns 1 to 18 in it, then press Ctrl+D twice to leave.
pui
echo "screen exit=$?"
# 3. Read what the turns changed: one answered item, which only --all lists, and the exchange the park wrote.
pbots inbox --json --all; echo "exit=$?"
pbots chat pb-ask --transcript --json; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- the screen opens on the parked bot's page

- Action: with the terminal at 120 columns by 30 rows, run the block. When the first reads have landed, read the screen.
- Expected: the park printed `exit=5`. The page shows `pb-ask`, because the park was the last chat this checkout recorded, and the conversation is the whole terminal: no bots panel stands beside it, no row draws the open bots and no schedule line draws. The waiting question is open by itself as a screen in the place of the input, between two rules, with the header row `pb-ask asks` and `Expires in 23h` at its right edge, the question and its numbered replies under it, and the hint row `Nothing is chosen yet · 1-3 or ↑/↓ to choose · Esc for later` under the lower rule. While the question holds the keys no input draws where the composer would, and `Esc` closes the question and brings the input back.
- Expected: the timeline draws a head row that stands empty over the operator's turn ` ❯ Ask a question.`, then the ask's own rows ` ● Ask 1 question` and the waiting line ` ✻ Waiting for your answer (asked HH:MM)`, with the conversation's rows above the question screen at the foot, which lists its replies `1. ship now`, `2. wait for review` and `3. Something else`. No day line draws over the turn, because the page holds only today. The park's `needs you:` reply draws no turn of its own, because the ask's rows stand for it.

### Turn 2 -- b opens no list, and pb-chat's row in the bots list shows it

- Action: press `Esc` once to close the question, so the question rests in the talk, the quiet row above the composer reads `Ctrl+] brings it back · typing does not answer the question`, and the composer is at rest and its row reads a bare `❯`, then press `b`.
- Expected: no list opens and the page still shows `pb-ask`. A letter on the page starts a message, so the composer takes the keys and its row reads `❯ b`.
- Action: press `Ctrl+U` to clear the draft, then `Esc`, then `Option+S` to open the bots list. Click `pb-chat`'s row in the list, then click the picked row again, and wait for the page's read to land.
- Expected: the first click picks the row and the list stays open. The second click, on the picked row, closes the list and shows `pb-chat`: the page opens on the start header, the name `bots`, the key rows `/`, `/bots`, `Ctrl+N`, `Ctrl+T` and `Ctrl+D`, and the line `pb-chat has no conversation yet. Write a message to start one.`, and the composer at rest reads a bare `❯`.

### Turn 3 -- a click on the start header names nothing

- Action: click the name row `bots` of the start header.
- Expected: the click names nothing: the start header's rows carry no click target, so the page stays as it was. The composer stays at rest, its row a bare `❯`.

### Turn 4 -- a composer cell at rest focuses the composer

- Action: click a cell on the composer's own row, the one that draws a bare `❯`.
- Expected: the composer takes the keys, the same focus `Enter` at rest gives, and the row still reads a bare `❯` with the caret past the prompt.

### Turn 5 -- a composer cell while typing places the caret on the clicked character

- Action: type `hi`, so the draft row draws `❯ hi`, then click the cell of the `i`.
- Expected: the caret moves onto the clicked character, so the next character typed lands there.
- Action: type `X`.
- Expected: the draft reads `hXi`, the `X` standing where the click put the caret.
- Action: press `Esc`.
- Expected: the composer is at rest and its row still draws the kept draft `❯ hXi`, because `Esc` stops typing and keeps the draft. The draft belongs to `pb-chat`'s page and goes when turn 6 closes its tab.

### Turn 6 -- the welcome's `?` line opens help

- Action: press `Ctrl+W`, then `Ctrl+W`.
- Expected: the first `Ctrl+W` closes the tab of `pb-chat` and hands the page to `pb-ask`, whose conversation draws again. The second closes the last tab, and the page reads `No bot chosen.` with `Press Tab and pick one in the bots list.` under it, over the key lines `Tab  bots list`, `?  every key`, `/ Ctrl+P  commands` and `click  any bot, row, button`. The key lines draw only while no bot is chosen.
- Action: click the `?` on the welcome's key line that names `every key`.
- Expected: the help panel docks under one rule at the page's bottom, because `?` opens help as its key does, and the status bar names `Esc Back`.
- Action: press `Esc`.
- Expected: the help panel closes and the welcome draws again.

### Turn 7 -- the welcome's `/ Ctrl+P` line opens the command menu

- Action: click the `/ Ctrl+P` on the welcome's key line that names `commands`.
- Expected: the command menu opens at the page's bottom, as `/` at rest opens it: the title line `Commands` with the position of its selection at its end, the filter line `/` and the entries that need no bot. No entry acts on a chosen bot, because none is chosen, and only `answer` names `pb-ask`, for its waiting question.
- Action: press `Esc`.
- Expected: the menu closes.

### Turn 8 -- the welcome's `Tab` line opens the bots list

- Action: click the `Tab` on the welcome's key line that names `bots list`.
- Expected: the bots list opens in the place of the input, as `Tab` does, with the page still above it: its title row reads `Bots (2)` with `? 1 needs you` at its right edge, the keys line under it reads `type to search · ↑↓ move · Enter open · / actions · Esc close · Ctrl+N next question`, then a blank row, the search row `>` and another blank row, and under those the bot rows stand flat in attention order, `pb-ask` first on its needs-you mark and `pb-chat` under it, with no group heading over either.

### Turn 9 -- a bot's row shows that bot on the second click, and a blank row names nothing

- Action: click `pb-ask`'s row in the list, then click the picked row again.
- Expected: the first click picks the row and the list stays open. The second click closes the list and shows `pb-ask`: its page draws the conversation the park wrote and the resting question, the quiet row above the composer reads `Ctrl+] brings it back · typing does not answer the question`, and the composer at rest reads a bare `❯`.
- Action: press `Option+S` to open the list again, then click a blank row of the list.
- Expected: the blank row names nothing, so nothing changes: no row is picked, no bot shows and the list stays open.

### Turn 10 -- with the command menu open a click outside it closes the menu

- Action: press `/`.
- Expected: the command menu opens with the shown bot as its subject, its verb entries reading `run` with `start a run now`, `stop` with `stop the run at work` and the rest.
- Action: click a row of the list outside the menu's panel.
- Expected: the click closes the menu as `Esc` does there: it runs no entry, moves no caret and reaches nothing behind the menu, so no bot shows and the list stays open.
- Action: press `Esc`.
- Expected: the list closes and the page of `pb-ask` draws again.

### Turn 11 -- a click chooses a reply and a click on the send line sends it

- Action: press `Ctrl+N`.
- Expected: the question on pb-ask's page takes the keys as a screen in the place of the input and lists its replies: `1. ship now`, `2. wait for review` and `3. Something else`, with nothing chosen. Each reply stands as a button and lights up while the pointer is on it. No send target stands while nothing is chosen.
- Action: click the `wait for review` row.
- Expected: the click chooses the reply as `2` would and sends nothing: the replies close into one send line that reads `❯ 2. wait for review`, keeping its number, with `Enter to send` and `Esc to change` under it; no status bar draws on the page, which draws no key legend row.
- Action: click the words `Esc to change` on the send line.
- Expected: the click lets go of the choice and sends nothing; the numbered replies stand again.
- Action: click the `wait for review` row.
- Expected: the click chooses the reply again and the send line returns; nothing is sent.
- Action: press the mouse button on the send line, move the pointer off it and let go.
- Expected: nothing is sent and the reply stays chosen.
- Action: click the words `Enter to send` on the send line.
- Expected: the click sends the chosen reply. While the answer is out one quiet row reads `Sending your answer to pb-ask…`. Once it lands the question closes and the talk shows `✓ You answered` with `“wait for review”` on a quiet row under it and `Ctrl+X Take back` at its right end, and the bots list drops `pb-ask`'s needs-you mark when it opens. The block's step 3 read is what names the answer: the item reads `answered` with the answer `wait for review` and the scope `once`. The answer queued one resume request, and nothing in this world drains it, so the transcript keeps the two messages the park wrote.

### Turn 12 -- a menu entry runs as `Enter` and a verb opens its confirm line

- Action: press `/`.
- Expected: the command menu opens with the shown bot as its subject, its verb entries reading `run` with `start a run now` and the rest.
- Action: click the `pause` entry.
- Expected: the click selects the entry and runs it as `Enter` does: the confirm question draws whole in the list's rows under the input, reading `Pause pb-ask?  Its schedule stops until you resume it` with `bots pause -- pb-ask` under it, and nothing is sent.
- Action: press `Esc`, then press `Esc`.
- Expected: the first `Esc` closes the confirm line and returns to the list. The second closes the menu.

### Turn 13 -- a status bar key hint runs its key

- Action: press `?` to open the help panel, then click the `Esc Back` hint on the status bar under it.
- Expected: the click runs the key the hint names: the help panel closes, as `Esc` would, and the conversation draws again over the whole terminal.

### Turn 14 -- no click target opens a theme list

- Action: press `Alt+T`, then click the page's bottom row.
- Expected: nothing opens and the frame stays as it was, because the screen draws one dark theme and binds no key or click to a theme list.

### Turn 15 -- the transcript markers jump to the ends they name

- Action: resize the terminal window to 120 columns by 11 rows. Under tmux, run `tmux resize-window -x 120 -y 11`.
- Expected: the page's timeline outgrows the window that is left, so the window holds the newest lines with `↑ <n> lines above · PgUp` at its top, the marker counting the lines it hides, and the composer keeps its frame, because on a conversation the input stands between two rules whatever the height.
- Action: click the `↑ <n> lines above` marker.
- Expected: the window jumps to the top of the timeline. Two blank rows open it over the first turn's opening rows, and no day line draws while the page holds only today. A ` ↓ <n> lines below · PgDn` marker holds the window's last row and counts the lines still below it.
- Action: click the `↓ <n> lines below` marker.
- Expected: the window returns to the newest entry, the `↑ <n> lines above` marker draws at its top again, and no jump marker stands under the newest entry.

### Turn 16 -- a waiting send empties the draft and draws a plain notice

- Action: resize the terminal back to 120 columns by 30 rows, press `Enter` to focus the composer, type `hXi`, then press `Enter`.
- Expected: the send waits instead of running, because the item turn 11 answered left a resume request that waits for a drain, so `bots chat` saves the line, queues it, defers it and prints `bots: pb-ask is finishing an answered question first; your message waits and runs after it`. The timeline gains the operator's turn, `hXi` opening on the prompt mark as ` ❯ hXi` under a head row that stands empty, and no reply turn, because the message waits in the queue. The draft empties so the composer's row reads a bare `❯`, and the notice row above the blank row over the composer's top rule draws the CLI's own sentence with no failed mark and no key, cut to the page's width.
- Action: click the notice row.
- Expected: the row names no key, so the click sends nothing: no turn is added, the draft stays empty, and the composer's row still reads a bare `❯`.
- Action: type `again`, then press `Enter`.
- Expected: `again` is saved and queued the same way: the timeline gains `again` as an operator's turn, the draft empties and the notice row keeps its sentence with no failed mark and no key.
- Action: press `Esc`.
- Expected: the composer is at rest and its row reads a bare `❯`, and the notice row keeps its sentence with no failed mark and no key.

### Turn 17 -- a refused send stands as a failed turn and Enter sends it again

- Action: press `Enter` to focus the composer, type `@pb-gone hi`, then press `Enter`.
- Expected: the `@` opens the file list above the composer and the space after the address closes it, so the composer's row reads `❯ @pb-gone hi` before the send, while the notice row still draws the waiting sentence with no failed mark and no key.
- Expected: the runtime refuses the send as `bot-unknown`, because no bot named `pb-gone` is in this repository, and it writes nothing: the draft keeps the line, so the composer's row still reads `❯ @pb-gone hi`.
- Expected: the refused line stands at the foot of the timeline as a failed turn: `@pb-gone hi`, and under it `× bots: bot-unknown: pb-gone` with `back in the input · Enter sends it again` at its right. The waiting sentence is gone and no notice row draws above the composer, because the failed turn already says the reason.
- Action: press `Enter`.
- Expected: the kept line is sent again and refused the same way. One failed turn stands, not two, and the composer's row still reads `❯ @pb-gone hi`.
- Action: press `Esc`.
- Expected: the composer is at rest and the failed turn stays.
- Action: click the composer's row.
- Expected: the composer takes the keys and its row reads `❯ @pb-gone hi`. Nothing is sent.

### Turn 18 -- the screen leaves and the reads name what the clicks changed

- Action: press `Ctrl+D`, read the hint, then press `Ctrl+D` again inside its two second window.
- Expected: the first `Ctrl+D` draws `Second Ctrl+D quits and drops the unsent draft to pb-ask` on the first footer line under the input, because the composer still holds the line turn 17's send could not land, and the screen stays. The second leaves the screen with `screen exit=0`.
- Action: read the block's step 3.
- Expected: the JSON inbox holds one item whose `state` reads `answered` and whose `answer` names `wait for review` with the scope `once`, because `--all` is the flag that lists an answered item, and the transcript read holds four messages in order: `Ask a question.`, the reply starting `needs you: `, `hXi` and `again`, with no entry for `@pb-gone hi`, because both of its sends were refused before anything was written, and no bot message after `hXi` or `again`, because both wait in the queue.

### Expected

- The park printed `exit=5`, and the screen opens on the parked bot's page with `pb-ask` shown, its two messages drawn and its question open.
- `b` opens no list and starts a message, and a click on `pb-chat`'s row in the bots list picks it and a click on the picked row closes the list and shows it. With no bot chosen the welcome's `?`, `/ Ctrl+P` and `Tab` lines open help, open the menu and open the bots list, and a click on the start header names nothing.
- The composer cell focuses at rest and places the caret while typing, so `hi` with a click and an `X` reads `hXi`.
- A click on a bot's row in the list picks it and a click on the picked row closes the list and shows that bot, a blank row of the list names nothing, and a click outside the open menu closes the menu and nothing else.
- A click on the question's `wait for review` chooses it and a click on the send line sends it: the page draws `✓ You answered` with `“wait for review”` on a quiet row under it and the JSON inbox reads the item `answered` with the scope `once`.
- The menu entry click opens `Pause pb-ask?  Its schedule stops until you resume it` and sends nothing. The `Esc Back` click on the help panel's status bar closes the help panel.
- The marker clicks jump to the timeline's top and back to the newest entry, and the waiting notice draws with no failed mark and no key, so a click on its row sends nothing.
- The refused send stands as one failed turn with `× bots: bot-unknown: pb-gone` and `Enter sends it again`, and `Enter` sends the kept line into the same refusal with the draft kept and nothing written.

### Evidence

Every turn's screen text as it appeared: the parked bot's page of turn 1, the page after `b` and the welcome in turn 2, the welcome block in turn 3, the composer's rows in turns 4 and 5, the help panel, the menu and the list of turns 6 to 8, the list after each click of turn 9 and after the outside click of turn 10, the question's replies, its send line after each click, its `Sending` row and the receipt in turn 11, the confirm line of turn 12, the help panel's status bar hint of turn 13, the unchanged frame of turn 14, the three frames of turn 15, the waiting notice row of turn 16, the failed turn after each refused send of turn 17 and the footer line of turn 18. The whole terminal transcript of the command block, with the park's `exit=5`, the screen's `screen exit=0` and every other `exit=` line, is the record of the run. Every quoted line is checked in the files the anchors table names.

### Pass / Fail

- **Pass**: every click acts on the target its turn names, a click on the question's reply chooses it and a click on the send line sends it, the item reads answered, the refused send leaves one failed turn and `Enter` sends the kept line into the same refusal, the marker clicks reach the timeline's top and return to the newest entry, the blank row of the list names nothing, and a click outside the open menu closes it and nothing else.
- **Fail**: a click acts on the wrong target, one click on a reply sends it, a press on the send line that is let go elsewhere sends it, a no-op click shows a bot or picks a row, a click outside the open menu runs an entry or shows a bot, a marker jumps to the wrong end, the waiting notice carries a failed mark or a key, a click on it sends the draft, the refused send leaves no failed turn, a second one appends another or the item reads open after the answer.
- **Skip**: only when no interactive terminal is available to run the live screen, when `cargo` is missing or when the release binary fails to build, naming which of the three is the blocker.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is absent. Confirm it sits at `.skilled/skills/system-skilled-bots/app`.
2. The park prints an exit other than 5: the stub did not park the ask. Read the `STUB:decide` and `STUB:option` lines in the bot's body and the decision marker the runner reads.
3. A click lands nowhere: the screen never captured the mouse, because the launch carried `--no-mouse`, `TERM=dumb` or a piped stdout. Read the capture rule and relaunch without it.
4. The screen draws the too-small line instead of the page — the full `Too small <cols>x<rows> · needs 24x8 · Ctrl+D Exit` while it fits the width, else `Too small · Ctrl+D Exit`, else `Ctrl+D Exit` alone: the terminal is under 24 columns or 8 rows. Resize to 120 columns by 30 rows.
5. The welcome draws only `? help`: the page was too short for the key lines, so the block folded. Read `welcome_rows` and the folded form, and resize taller.
6. `b` opens a list or changes the bot: a key row still binds `b` on the page. Read the page rows in `src/keys/chat.rs`.
7. A list click shows the wrong bot or picks the wrong row: the pointer named a row the list had redrawn. Read `hit_at` in `screens/bot_panel.rs`, which reads the rows the draw lays out.
8. A reply click sends the answer: the click took the send path. Read `click_answer` in `src/update/overlay.rs`, which only chooses. `Send` runs through `on_click` in `src/update/mod.rs`.
9. A theme list opens in turn 14: the binary predates the dark-only screen. Rebuild it.
10. Turn 15 draws no marker: the terminal is not at 11 rows, so the timeline still fits its window. Resize and read `chat_window_rows`.
11. Turn 16's send runs instead of waiting with `awaiting-resume-hold`: the resume request was drained, so no hold stood. Read `pbots status --json` for the bot's open request.
12. The card keeps its `Sending` row after the click on the send line: the answer CLI has not come back. Read the card's last line and `bots answer`'s exit.
13. The frame draws `>` in place of `❯` and `-` in place of `─`: the screen is in mono or ASCII form, so the glyph falls back. Run at a colour terminal without `--ascii`.
14. Turn 17's send appends a turn instead of being refused: the draft's address resolved to a bot the checkout holds, so the line was written and a run started. Read `parseAddress` in `.skilled/skills/system-skilled-bots/backend/lib/conversation.ts`, then confirm the address names a bot the world has not got.
15. Turn 17 draws no failed turn: the runtime took the line, or the draft was not put back. Read `chat_failed_turn` in `.skilled/skills/system-skilled-bots/app/src/layout/chat.rs` and `restore_failed_text` in `.skilled/skills/system-skilled-bots/app/src/update/chat.rs`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/mouse-click-targets.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/update/mod.rs` | `on_press`, `on_release`, `on_click` and its gates, `click_panel`, `click_chat` and `panel_hit_at` |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_panel.rs` | `hit_at`, the bot row, the search row and the rows that name none |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs` | `welcome_at`, `composer_index_at`, `notice_at`, `marker_at`, `card_reply_at` and `card_answer_at` |
| `.skilled/skills/system-skilled-bots/app/src/state/chat.rs` | The notice key, `notice_key_label` |
| `.skilled/skills/system-skilled-bots/app/src/layout/chat.rs` | `chat_notice`, the notice row, and `chat_failed_turn`, the failed turn a refused send leaves |
| `.skilled/skills/system-skilled-bots/app/src/update/chat.rs` | `on_chat_sent` and `restore_failed_text`, the line a refused send puts back |
| `.skilled/skills/system-skilled-bots/app/src/update/overlay.rs` | `click_answer`, which chooses a reply, and the send that `Enter` and `Send` return |
| `.skilled/skills/system-skilled-bots/app/src/screens/buttons.rs` | `buttons` and `button_at`, the cells of each button of a frame |
| `.skilled/skills/system-skilled-bots/app/src/app.rs` | `presses_too_soon`, the press that came too soon to be meant for a button |
| `.skilled/skills/system-skilled-bots/app/src/event.rs` | The mapping of the left button to `Msg::Press` and `Msg::Release` and of the pointer to `Msg::Point` |
| `.skilled/skills/system-skilled-bots/app/src/components/footer_keys.rs` | `key_at`, the key a status bar hint runs on a screen that draws the bar |
| `.skilled/skills/system-skilled-bots/app/src/layout/palette.rs` | `menu_entry_at` and `outside_menu`, the entry a click runs and the click beside the menu that closes it |
| `.skilled/skills/system-skilled-bots/app/src/components/scroll_marker.rs` | The two transcript markers |
| `.skilled/skills/system-skilled-bots/app/src/components/welcome.rs` | The key lines and the targets their cells carry |
| `.skilled/skills/system-skilled-bots/app/src/keys/` | The status bar labels the turns click, among them `Esc Back` |
| `.skilled/skills/system-skilled-bots/app/README.md` | The flags table row for `--no-mouse`, the capture the clicks need |
| `.skilled/skills/system-skilled-bots/backend/lib/conversation.ts` | `parseAddress`, the `bot-unknown` refusal a draft's address earns |
| `.skilled/bin/bots.cjs` | `sendMessage`, the exit a refused send returns and the append it never reaches |

The capture the clicks need is the `--no-mouse` row of the flags table in [the crate README](../../app/README.md). The gate that keeps an open menu's keys is the `outside_menu` check in `on_click`, which closes the menu on a click beside it and reaches nothing behind it, and the `page_drawn` check that keeps a click from the page under the open list.

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-072
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/mouse-click-targets.md`
