---
title: "BOT-072 -- Every mouse click target answers where the pointer names it"
description: "This scenario proves that a left click runs the target the pointer names on the one screen: a status bar key hint runs its key, a menu entry runs as Enter does and a verb opens its confirm line, each welcome key line runs its key's action, a composer cell focuses at rest and places the caret while typing, a bot's line in the bots panel shows that bot and a quiet group's heading folds or opens it, a click on a reply of the question card chooses it and a click on `Send` sends it, a send that waits draws its notice with no failed mark and no key, so a click on that row sends nothing, a refused send stands as a failed turn and goes out again on `Enter`, the transcript markers jump to the ends they name, and a blank panel row and a panel click with the menu open name nothing."
version: 1.1.7.0
---

# BOT-072 -- Every mouse click target answers where the pointer names it

This document is the execution contract for `BOT-072`. It names every target a left click can land on, the two clicks that name nothing and the capture the clicks need. It gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and makes a throwaway world that holds two bots, then parks one item with the asking bot, so its page holds a question card and a conversation to click in. The question opens by itself, and the operator closes it to reach the other targets. The welcome's key lines draw only while no bot is chosen, so the operator closes the open tabs to reach them. The screen opens on the parked bot's page at 120 columns by 30 rows, where the bots panel stands down the left beside the page.

The operator then works every click target the screen offers: each line of the welcome block, the composer's own cells at rest and while typing, the help panel and the command menu opened from the welcome, a bot's line and a quiet group's heading in the bots panel, a reply on the question card, the command menu's entries and its confirm line, the status bar's `Esc Back` hint, the two transcript markers at a height where the transcript overflows, the plain notice row a send that waits leaves behind and the failed turn a refused send leaves, which names the key that sends the kept line again. Among the turns sit the clicks that must do nothing: a blank row of the panel, and a panel click while the menu holds the keys.

The operator leaves with `Ctrl+D` twice and reads the inbox and the transcript the turns left behind.

### Why This Matters

The mouse is the second way to work the screen, and the only one whose targets are invisible: the operator points at a cell and the screen has to decide what that cell means. A click that runs the wrong key, or a click that slips through an open menu to the panel under it, acts on something the operator never aimed at. A reply is a write, so one click must never answer: it chooses the reply, as its digit does, and only `Enter` or a second click on `Send` sends the chosen reply.

The notice row and the markers are the cases where a click lands on a row of text rather than on a key or a list entry: a send that waits leaves a notice with no key beside it, so its cells have to act on nothing, a send that is refused leaves a failed turn that names its reason and keeps the words in the input, and a scrolled transcript offers its two ends as buttons. Each has to answer as the row draws it, or the operator who clicks is working a different screen than the operator who types.

---

## 2. SCENARIO CONTRACT

- Objective: Prove every row of the click-target table on the live screen: the status bar key hint, the command menu entry and its confirm line, the welcome key lines, the composer cell at rest and while typing, a bot's line and a quiet group's heading in the bots panel, the question card's replies, the waiting notice row that carries no key, the failed turn a refused send leaves, the two transcript markers and the blank panel row and the menu-open panel click that name nothing.
- Real user request: `Show me every thing a mouse click does on the bot screen, and the clicks that do nothing.`
- Prompt: `Show me every thing a mouse click does on the bot screen, and the clicks that do nothing.`
- Expected execution process: build the release binary, build the throwaway world with two bots, park one item, open the screen at 120x30, show `pb-chat` from the bots panel, work the composer cells, close the tabs and work the welcome lines, the help and the menu, the panel's bot lines, heading and blank row, the card's replies, the menu entry and the status bar hint, the unbound theme key, the transcript markers at 120x11, the waiting notice's row and the refused send's failed turn, leave with `Ctrl+D` twice, then read the inbox and the transcript.
- Expected signals: a click on `pb-chat`'s line in the bots panel shows it, and `b` opens no list and starts a message. With no bot chosen the `?`, `/ Ctrl+P` and `Tab` clicks open help, open the menu and give the panel the keys. A click on the welcome block's heading gives the page the keys. The composer cell focuses at rest and places the caret while typing, so `hi` with a click and an `X` reads `hXi`. A bot's line shows that bot, a quiet heading folds and opens its group, and the blank panel row and a menu-open panel click change nothing. A click on `wait for review` chooses it, as `2` would, a second click there sends nothing, a press on `Send` that is let go elsewhere sends nothing and a click on `Send 2` sends it, so the page draws `✓ Sent "wait for review"` and the block's `--all` read names the item answered. The menu entry click opens `Pause pb-ask?  Its schedule stops until you resume it` over `bots pause -- pb-ask`. The `Esc Back` click closes the menu. The marker clicks jump to the top of the transcript and back to the newest entry. The waiting notice draws with no failed mark and no key, so a click on its row sends nothing. The refused send stands as a failed turn reading `× bots: bot-unknown: pb-gone` with `back in the input · Enter sends it again` at its right, no notice row says it a second time and `Enter` sends the kept line into the same refusal.
- Desired user-visible outcome: the operator sees the pointer act on every target the screen draws, and knows the cells that only look clickable.
- Pass/fail: PASS if every named click does what its turn expects and the two no-op clicks change nothing. FAIL if a click acts on the wrong target, one click on a reply sends it, a press on `Send` that is let go elsewhere sends it, a no-op click shows a bot or closes the menu, a marker jumps to the wrong end, the waiting notice carries a failed mark or a key, a click on it sends the draft, the refused send leaves no failed turn, a second one appends another or the item reads open after the answer.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me every thing a mouse click does on the bot screen, and the clicks that do nothing.`

> **A real terminal.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **The mouse is captured.** A click acts only while the screen holds the mouse, which it does by default. A launch with `--no-mouse`, `TERM=dumb` or a piped stdout leaves every click here dead.

> **The sizes matter.** Open the terminal at 120 columns by 30 rows before the first turn: from 60 columns the bots panel stands down the left beside the page, so a bot's line and the page's rows are both in reach, and 30 rows leave the page room for the welcome block and its key lines, the card and the composer's frame. Turn 15 resizes to 120 columns by 11 rows, where the transcript outgrows its window, and turn 16 resizes back, because the notice row stands above the composer's frame only on a tall page.

### Commands

Run from the repository root in a POSIX shell. One block, eighteen turns: the block builds the binary once, writes the throwaway world, parks one item, opens the screen, and reads the world once the screen has exited. The second block removes the world.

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
mkdir -p "$W/checkout/bots/pb-ask"
printf -- '---\nid: pb-ask\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAsk a question.\nSTUB:decide=Ship the release notes now or wait for review?\nSTUB:option=ship now\nSTUB:option=wait for review\n' > "$W/checkout/bots/pb-ask/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "chat bot"
penv() { env HOME="$W/acct" SKILLED_BOTS_STATE_ROOT="$W/state" PATH="$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$@"; }
pbots() { penv "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout"; }
pui() { penv TERM="${TERM:-xterm-256color}" "$UI" --repo "$W/checkout" --skilled-tree "$REPO_ROOT" "$@"; }
pbots enable pb-chat >/dev/null 2>&1; echo "exit=$?"
pbots enable pb-ask >/dev/null 2>&1; echo "exit=$?"
# Park one item, so the page holds a question card whose replies take a click.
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
- Expected: the park printed `exit=5`. The bots panel down the left reads `NEEDS YOU  1` with `? pb-ask` under it and `IDLE  1` with `pb-chat`, which never ran, under that. The quiet group stands open because the whole panel fits. The page shows `pb-ask`, because the park was the last chat this checkout recorded: its open-bot tab reads `? pb-ask ×`, the schedule line reads `Schedule   On demand`, and the waiting question is open by itself on its card, titled `QUESTION`, with `pb-ask asks`, the question and its numbered replies. The line `Close the question to write to pb-ask.` stands where the composer would.
- Expected: under `Today` the timeline draws a head line with the time and `You` over `Ask a question.`, above the open card with its replies `1  ship now`, `2  wait for review` and `3  Something else`. The park's `needs you:` reply draws no turn of its own, because the card stands for it.

### Turn 2 -- b opens no list, and pb-chat's line in the bots panel shows it

- Action: press `Esc` once to close the question, so the composer is at rest and its row reads `❯ Answer pb-ask`, then press `b`.
- Expected: no list opens and the page still shows `pb-ask`. A letter on the page starts a message, so the composer takes the keys and its row reads `❯ b`.
- Action: press `Ctrl+U` to clear the draft, then `Esc`. Click `pb-chat`'s line under `IDLE  1`.
- Expected: the panel takes the keys and the page previews `pb-chat`: its first line names `pb-chat`, the welcome block names `pb-chat · 2 bots ready` with `No run yet` under it, and the status bar opens on the word `BOTS` with `Enter Open`.

### Turn 3 -- a click on the welcome block gives the page the keys

- Action: click the heading `pb-chat · 2 bots ready` on the welcome block.
- Expected: the keys leave the panel for the page, so the status bar names `Enter Type` among the page's keys. The block draws no key line once the conversation has landed with no turn, because the footer already lists the keys, so neither the heading nor the blank row under `No run yet` carries a target. The composer stays at rest, its row reading `❯ Message pb-chat`.

### Turn 4 -- a composer cell at rest focuses the composer

- Action: click a cell on the composer's own row, the one that draws `❯ Message pb-chat`.
- Expected: the composer takes the keys, the same focus `Enter` at rest gives: the status bar changes from `READ` to `WRITE` and the row still reads `❯ Message pb-chat`.

### Turn 5 -- a composer cell while typing places the caret on the clicked character

- Action: type `hi`, so the draft row draws `❯ hi`, then click the cell of the `i`.
- Expected: the caret moves onto the clicked character, so the next character typed lands there.
- Action: type `X`.
- Expected: the draft reads `hXi`, the `X` standing where the click put the caret.
- Action: press `Esc`.
- Expected: the composer is at rest and its row reads `❯ Message pb-chat`, because a composer at rest draws no draft. The draft belongs to `pb-chat`'s page and goes when turn 6 closes its tab.

### Turn 6 -- the welcome's `?` line opens help

- Action: click the `×` at the end of the `pb-chat` tab, then click the `×` of the `pb-ask` tab.
- Expected: the first click hands the page to `pb-ask`, the second closes the last tab and the page reads `No bot chosen.` over the key lines `Tab  bots panel`, `?  every key` and `/ Ctrl+P  commands`. The key lines draw only while no bot is chosen.
- Action: click the `?` on the welcome's key line that names `every key`.
- Expected: the help panel opens over the page, because `?` opens help as its key does, and the status bar names `Esc Back`.
- Action: press `Esc`.
- Expected: the help panel closes and the welcome draws again.

### Turn 7 -- the welcome's `/ Ctrl+P` line opens the command menu

- Action: click the `/ Ctrl+P` on the welcome's key line that names `commands`.
- Expected: the command menu opens at the page's bottom, as `/` at rest opens it: the title line `Commands` with the position of its selection at its end, the filter line `/` and the entries that need no bot. No entry acts on a chosen bot, because none is chosen, and only `answer` names `pb-ask`, for its waiting question.
- Action: press `Esc`.
- Expected: the menu closes.

### Turn 8 -- the welcome's `Tab` line gives the panel the keys

- Action: click the `Tab` on the welcome's key line that names `bots panel`.
- Expected: the bots panel takes the keys, as `Tab` does: the status bar opens on the word `BOTS`.

### Turn 9 -- a bot's line shows that bot, a quiet heading folds and opens, and a blank row names nothing

- Action: click `pb-ask`'s line in the panel.
- Expected: the page previews `pb-ask` under its name, its waiting question stands in the preview, and the panel keeps the keys.
- Action: click the heading `IDLE  1`.
- Expected: the group folds to `▸ IDLE  1`, `pb-chat`'s line is gone, and the page still previews `pb-ask`.
- Action: click the heading again, then click a blank row of the panel under the last group.
- Expected: the heading opens the group again. The blank row names nothing, so nothing changes: the page still previews `pb-ask` and no group opens or folds.

### Turn 10 -- with the command menu open a panel click does nothing

- Action: press `/`.
- Expected: the command menu opens with the verb entries of the shown bot, each detail naming `pb-ask`.
- Action: click `pb-ask`'s line in the panel while the menu is open.
- Expected: nothing happens: the menu keeps the keys, so the click shows no bot and the menu stays open.
- Action: press `Esc`.
- Expected: the menu closes.

### Turn 11 -- a click chooses a reply and a click on Send sends it

- Action: press `Ctrl+N`.
- Expected: the question card on pb-ask's page takes the keys and lists its replies: `1  ship now`, `2  wait for review` and `3  Something else`, with nothing chosen. Each reply stands on a fill as a button and lights up while the pointer is on it. Under them `Send` stands in grey, and a click on it does nothing.
- Action: click the `wait for review` row.
- Expected: the click chooses the reply as `2` would and sends nothing: the card's last line reads `pb-ask goes on with this answer in a new run.` and the status bar leads with `Enter Send 2`, with `Esc Change` after it.
- Action: click the `wait for review` row again.
- Expected: the second click sends nothing and the reply stays chosen.
- Action: press the mouse button on `Send 2`, move the pointer off it and let go.
- Expected: nothing is sent and the reply stays chosen.
- Action: click `Send 2`.
- Expected: the click sends the chosen reply. While the answer is out the card's last line reads `Sending your answer to pb-ask…`. Once it lands the card gives way to the receipt `✓ Sent "wait for review"` with `Ctrl+X Take back` at its right end, the panel moves pb-ask out of `NEEDS YOU`, and the header drops its `1 needs you` count. The block's step 3 read is what names the answer: the item reads `answered` with the answer `wait for review` and the scope `once`. The answer queued one resume request, and nothing in this world drains it, so the transcript keeps the two messages the park wrote.

### Turn 12 -- a menu entry runs as `Enter` and a verb opens its confirm line

- Action: press `/`.
- Expected: the command menu opens with the shown bot as its subject, each verb detail naming `pb-ask`.
- Action: click the `pause` entry.
- Expected: the click selects the entry and runs it as `Enter` does: the confirm line draws under the entries, reading `Pause pb-ask?  Its schedule stops until you resume it` with `bots pause -- pb-ask` under it, the status bar names `Enter Yes` and `Esc Back`, and nothing is sent.
- Action: press `Esc`, then press `Esc`.
- Expected: the first `Esc` closes the confirm line and returns to the list. The second closes the menu.

### Turn 13 -- a status bar key hint runs its key

- Action: press `/`, then click the `Esc Back` hint on the status bar.
- Expected: the click runs the key the hint names: the menu closes, as `Esc` would.

### Turn 14 -- no click target opens a theme list

- Action: press `Alt+T`, then click the page's bottom row.
- Expected: nothing opens and the frame stays as it was, because the screen draws one dark theme and binds no key or click to a theme list.

### Turn 15 -- the transcript markers jump to the ends they name

- Action: resize the terminal window to 120 columns by 11 rows. Under tmux, run `tmux resize-window -x 120 -y 11`.
- Expected: the page's timeline outgrows the window that is left, so the window holds the newest lines with `↑ <n> lines above · PgUp · Ask a question.` at its top, the marker counting the lines it hides and naming the newest operator line among them, and the composer draws no frame, because the page leaves it one bare row.
- Action: click the `↑ <n> lines above` marker.
- Expected: the window jumps to the top of the timeline. At this height only the day line `Today` draws there, with blank rows around it. A `↓ <n> newer message · Jump to bottom · End` marker holds the window's last row and counts the messages still below it.
- Action: click the `Jump to bottom` marker.
- Expected: the window returns to the newest entry, the `↑ <n> lines above` marker draws at its top again, and no jump marker stands under the newest entry.

### Turn 16 -- a waiting send empties the draft and draws a plain notice

- Action: resize the terminal back to 120 columns by 30 rows, press `Enter` to focus the composer, type `hXi`, then press `Enter`.
- Expected: the send waits instead of running, because the item turn 11 answered left a resume request that waits for a drain, so `bots chat` saves the line, queues it, defers it and prints `bots: pb-ask is finishing an answered question first; your message waits and runs after it`. The timeline gains the operator's turn, `hXi` under a head line with the time and `You`, and no reply turn, because the message waits in the queue. The draft empties so the composer's row reads `❯ Message pb-ask`, and the notice row directly above the composer's top rule draws the CLI's own sentence with no failed mark and no key, cut to the page's width.
- Action: click the notice row.
- Expected: the row names no key, so the click sends nothing: no turn is added, the draft stays empty, and the composer's row still reads `❯ Message pb-ask`.
- Action: type `again`, then press `Enter`.
- Expected: `again` is saved and queued the same way: the timeline gains `again` as an operator's turn, the draft empties and the notice row keeps its sentence with no failed mark and no key.
- Action: press `Esc`.
- Expected: the composer is at rest and its row reads `❯ Message pb-ask`, and the notice row keeps its sentence with no failed mark and no key.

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
- Expected: the first `Ctrl+D` draws `Second Ctrl+D quits and drops the unsent draft to pb-ask` at the status bar's right end, because the composer still holds the line turn 17's send could not land, and the screen stays. The second leaves the screen with `screen exit=0`.
- Action: read the block's step 3.
- Expected: the JSON inbox holds one item whose `state` reads `answered` and whose `answer` names `wait for review` with the scope `once`, because `--all` is the flag that lists an answered item, and the transcript read holds four messages in order: `Ask a question.`, the reply starting `needs you: `, `hXi` and `again`, with no entry for `@pb-gone hi`, because both of its sends were refused before anything was written, and no bot message after `hXi` or `again`, because both wait in the queue.

### Expected

- The park printed `exit=5`, and the screen opens on the parked bot's page with `pb-ask` shown, its two messages drawn and its question open.
- `b` opens no list and starts a message, and a click on `pb-chat`'s line shows it. With no bot chosen the welcome's `?`, `/ Ctrl+P` and `Tab` lines open help, open the menu and give the panel the keys, and a click on the block's heading gives the page the keys.
- The composer cell focuses at rest and places the caret while typing, so `hi` with a click and an `X` reads `hXi`.
- A bot's line in the panel shows that bot and a quiet heading folds and opens its group, while a blank panel row and a panel click with the menu open change nothing.
- A click on the card's `wait for review` chooses it and a click on `Send 2` sends it: the page draws `✓ Sent "wait for review"`, and the JSON inbox reads the item `answered` with the scope `once`.
- The menu entry click opens `Pause pb-ask?  Its schedule stops until you resume it` and sends nothing. The `Esc Back` click closes the menu.
- The marker clicks jump to the timeline's top and back to the newest entry, and the waiting notice draws with no failed mark and no key, so a click on its row sends nothing.
- The refused send stands as one failed turn with `× bots: bot-unknown: pb-gone` and `Enter sends it again`, and `Enter` sends the kept line into the same refusal with the draft kept and nothing written.

### Evidence

Every turn's screen text as it appeared: the parked bot's page of turn 1, the page after `b` and the welcome in turn 2, the welcome block and the status bar in turn 3, the composer's rows in turns 4 and 5, the help panel, the menu and the panel's keys of turns 6 to 8, the panel and the page after each click of turn 9 and after the menu-open click of turn 10, the card's replies, its last line after each click, its `Sending` line and the receipt in turn 11, the confirm line of turn 12, the status bar hint of turn 13, the unchanged frame of turn 14, the three frames of turn 15, the waiting notice row of turn 16, the failed turn after each refused send of turn 17 and the status bar of turn 18. The whole terminal transcript of the command block, with the park's `exit=5`, the screen's `screen exit=0` and every other `exit=` line, is the record of the run. Every quoted line is checked in the files the anchors table names.

### Pass / Fail

- **Pass**: every click acts on the target its turn names, a click on the card's reply chooses it and a click on `Send 2` sends it, the item reads answered, the refused send leaves one failed turn and `Enter` sends the kept line into the same refusal, the marker clicks reach the timeline's top and return to the newest entry, and the blank panel row and the menu-open panel click change nothing.
- **Fail**: a click acts on the wrong target, one click on a reply sends it, a press on `Send` that is let go elsewhere sends it, a no-op click shows a bot or closes the menu, a marker jumps to the wrong end, the waiting notice carries a failed mark or a key, a click on it sends the draft, the refused send leaves no failed turn, a second one appends another or the item reads open after the answer.
- **Skip**: only when no interactive terminal is available to run the live screen, when `cargo` is missing or when the release binary fails to build, naming which of the three is the blocker.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is absent. Confirm it sits at `.skilled/skills/system-skilled-bots/runtime/bots-tui`.
2. The park prints an exit other than 5: the stub did not park the ask. Read the `STUB:decide` and `STUB:option` lines in the bot's body and the decision marker the runner reads.
3. A click lands nowhere: the screen never captured the mouse, because the launch carried `--no-mouse`, `TERM=dumb` or a piped stdout. Read the capture rule and relaunch without it.
4. The bots list or the page has the whole body: the terminal is under 60 columns. Resize to 120 columns.
5. The welcome draws only `? help`: the page was too short for the key lines, so the block folded. Read `welcome_rows` and the folded form, and resize taller.
6. `b` opens a list or changes the bot: a key row still binds `b` on the page. Read the page rows in `src/keys/chat.rs`.
7. A panel click shows the wrong bot or opens the wrong group: the pointer named a row the panel had redrawn. Read `hit_at` in `screens/bot_panel.rs`, which reads the rows the draw lays out.
8. A reply click sends the answer: the click took the send path. Read `click_answer` in `src/update/overlay.rs`, which only chooses. `Send` runs through `on_click` in `src/update/mod.rs`.
9. A theme list opens in turn 14: the binary predates the dark-only screen. Rebuild it.
10. Turn 15 draws no marker: the terminal is not at 11 rows, so the timeline still fits its window. Resize and read `chat_window_rows`.
11. Turn 16's send runs instead of waiting with `awaiting-resume-hold`: the resume request was drained, so no hold stood. Read `pbots status --json` for the bot's open request.
12. The card keeps its `Sending` line after the click on `Send 2`: the answer CLI has not come back. Read the card's last line and `bots answer`'s exit.
13. The frame draws `>` in place of `❯` and `-` in place of `─`: the screen is in mono or ASCII form, so the glyph falls back. Run at a colour terminal without `--ascii`.
14. Turn 17's send appends a turn instead of being refused: the draft's address resolved to a bot the checkout holds, so the line was written and a run started. Read `parseAddress` in `.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts`, then confirm the address names a bot the world has not got.
15. Turn 17 draws no failed turn: the runtime took the line, or the draft was not put back. Read `chat_failed_turn` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` and `restore_failed_text` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/mouse-click-targets.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs` | `on_press`, `on_release`, `on_click` and its gates, `click_panel`, `click_chat` and `panel_hit_at` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_panel.rs` | `hit_at`, the bot line, the quiet heading and the rows that name none |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | `welcome_at`, `composer_index_at`, `notice_at`, `marker_at`, `card_reply_at` and `card_answer_at` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/chat.rs` | The notice key, `notice_key_label` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | `chat_notice`, the notice row, and `chat_failed_turn`, the failed turn a refused send leaves |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs` | `on_chat_sent` and `restore_failed_text`, the line a refused send puts back |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs` | `click_answer`, which chooses a reply, and the send that `Enter` and `Send` return |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/buttons.rs` | `buttons` and `button_at`, the cells of each button of a frame |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs` | `presses_too_soon`, the press that came too soon to be meant for a button |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs` | The mapping of the left button to `Msg::Press` and `Msg::Release` and of the pointer to `Msg::Point` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs` | `key_at`, the key a status bar hint runs |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/palette.rs` | `menu_entry_at` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/scroll_marker.rs` | The two transcript markers |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/welcome.rs` | The key lines and the targets their cells carry |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/` | The status bar labels the turns click, among them `Esc Back` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md` | The flags table row for `--no-mouse`, the capture the clicks need |
| `.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts` | `parseAddress`, the `bot-unknown` refusal a draft's address earns |
| `.skilled/bin/bots.cjs` | `sendMessage`, the exit a refused send returns and the append it never reaches |

The capture the clicks need is the `--no-mouse` row of the flags table in [the crate README](../../runtime/bots-tui/README.md). The gate that keeps an open menu's keys against a panel click is the `bare` check in `on_click`.

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-072
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/mouse-click-targets.md`
