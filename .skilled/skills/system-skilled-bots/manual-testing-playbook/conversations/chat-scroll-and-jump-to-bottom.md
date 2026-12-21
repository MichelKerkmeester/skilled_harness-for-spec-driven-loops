---
title: "BOT-085 -- A scrolled conversation keeps its place and Jump to bottom returns"
description: "This scenario proves that a forty-message conversation opens on the last nineteen lines of it under an `↑ N lines above · PgUp` marker, that `PgUp` scrolls the window off the bottom a page at a time, each page keeping one line of the window in view, and draws `↓ M newer messages · Jump to bottom · End` on its last row, that a reply landing while the window is scrolled keeps the window off the newest line and still offers the jump, that `End` returns the window to the newest reply and puts the marker away, and that the wheel scrolls the transcript one line per notch."
version: 1.0.13.0
---

# BOT-085 -- A scrolled conversation keeps its place and Jump to bottom returns

This document is the execution contract for `BOT-085`. It names the keys, the two transcript markers and the rows they stand on, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary, makes a throwaway world holding one chat bot, and seeds the chat with the crate's forty-message conversation, written one JSON message per line into that world's own state root. The operator opens the screen at 100 columns by 30 rows. The page's title row carries one tab, `pb-chat` with its `×` close mark, and the bots column beside it counts the bot as `BOTS  1` over `IDLE  1`. The screen draws no conversation title and no message count, so the two counts this document reads are the earlier marker's count of the display lines above the window and the transcript read's count of the messages. The conversation is far longer than the window, so the window opens on the last nineteen lines of it, cut by line: the tail of the bot's long `My recommendations.` answer, then the two newest turns whole. Its first row is the earlier marker, `↑ 373 lines above · PgUp`, with the newest operator line among the messages wholly above it after a second separator. The blank row under the marker sets it off from the lines, and the other blank rows in the window are the conversation's own, so every row draws either a line of the conversation or the blank between two of them.

The operator presses `PgUp` twice. Each page keeps one line of the window in view: the first press moves sixteen lines and ends on the first line the window at rest drew, and the second moves sixteen and ends on the first line the first page drew. The count above falls from 373 lines to 357 and then to 341. The window's last row becomes the jump marker, `↓ M newer messages · Jump to bottom · End`, with a blank row above it.

The operator presses `Enter`, types `ping` and presses `Enter`. The send goes out and the composer keeps the keys. The operator does not press `Esc` now, because `Esc` stops a send that is out. The window stays scrolled, so the working line stands below it, and the bots column is where the send is read: its heading reads `WORKING  1` over the bot's own row `❯ ◐ pb-chat             now`, and the status bar's right end reads `Esc Stop`. The send slides the window two lines, so the marker above it counts `343` and the jump marker still counts `3`. The stand-in executor answers after twelve seconds. When the reply lands the window still draws the older turns it was reading, the marker above it counts `344` and the jump marker counts `5`.

The operator presses `End`. The jump marker goes, because the scroll is zero. The window ends on the reply's own last text row, with the earlier marker on its first row and no blank row above it. The marker reads `381 lines above` now, eight more than at open, because the two new turns and the day line `Today` above them stand above the window. A wheel notch up scrolls the transcript one line and brings the jump marker back without a count, because that scroll hid only the newest turn's last text row. A notch down puts it away again.

### Why This Matters

A conversation that outgrows its window is the ordinary case for a chat a team has used for a week, and the scroll is the only thing that lets an operator read it. The first failure is a window that jumps to the newest line whenever a reply lands: an operator reading back through an answer loses the line they were on, and the answer interrupts the reading it was meant to serve. The second failure is a scrolled window that draws no marker: the operator cannot tell how far the conversation's start is, and cannot find the way back to the newest line. The two markers answer both. The earlier marker counts the display lines above the window, so one notch of the wheel moves that count by one. The jump marker counts the messages below the window. `End` returning the window and pinning it again is the third fact, because a jump that leaves the window scrolled is a key that has done half its job.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the transcript window opens on the newest turns of a long conversation under an earlier marker, that `PgUp` scrolls it off the bottom and draws the jump marker, that a reply landing while it is scrolled does not move it onto the reply, that `End` returns it to the newest reply and puts the jump marker away, and that a wheel notch scrolls one line and offers the same jump.
- Real user request: `Scroll back through this long conversation, show me a reply landing without my window jumping, and get me back to the newest line in one key.`
- Prompt: `Scroll back through this long conversation, show me a reply landing without my window jumping, and get me back to the newest line in one key.`
- Expected execution process: build the release binary, make the world with one chat bot, seed the crate's forty-message fixture into the world's state root and write a stand-in executor that answers after twelve seconds, open the screen at 100 columns by 30 rows, press `Esc` and `PgUp` twice, read both markers, press `Enter`, type `ping`, press `Enter`, wait for the poll that brings the sent line into the transcript and read the bots column and both markers there, wait for the reply and read the window, press `Esc` and `End`, roll the wheel one notch up and one notch down, leave with `Ctrl+D` twice, then read the transcript.
- Expected signals: the page's title row carrying one tab, `pb-chat` with its `×` close mark, and the bots column reading ` BOTS  1` over ` IDLE  1`. `Schedule   On demand` on the page's first text row, because this bot's trigger is manual. `  ↑ 373 lines above · PgUp · Three open questions before tomorrow:…` on the window's first row with a blank row under it, then the last six lines of the bot's `My recommendations.` answer and the two newest turns under that, nineteen lines in all, cut by line so the first six are that answer's tail. Two `PgUp` presses lowering that count to `357` and then to `341`, with `  ↓ 2 newer messages · Jump to bottom · End` and then `  ↓ 3 newer messages · Jump to bottom · End` on the window's last row under a blank row. The bots column reading ` WORKING  1` over `❯ ◐ pb-chat             now` after the send and on the poll that brings the sent line in, with `Esc Stop` at the status bar's right end while the send is out. The window still on the older turns it was reading across the landing, with the count above at `344` and the jump marker counting `5`. After `End`, the newest rows, the day line `Today`, the head line `<time>  You` over `ping` and the head line `<time>  pb-chat` over `new reply while you read`, ending the window, with `  ↑ 381 lines above · PgUp` on the window's first row, the bots column reading ` DONE  1`, and no notice row above the composer. `  ↓ Jump to bottom · End` with no count after one wheel notch. `exit=0` and a transcript of 42 messages whose last two are a `human` `ping` and a `bot` `new reply while you read`.
- Desired user-visible outcome: the operator reads a long conversation without losing their place, can tell what the window hides at either end, gets back to the newest line with one key, and finds the same one-line scroll on the wheel.
- Pass/fail: PASS if the window opens on the newest turns under the earlier marker, `PgUp` scrolls it off the bottom a page at a time, each page ending on a line the window drew before the key, and draws the jump marker with its count, a reply landing while it is scrolled keeps the window off the reply and keeps the jump marker, `End` returns the window to the newest reply, ends it on that reply's own last text row with the earlier marker on its first row, and puts the jump marker away, the wheel scrolls one line and offers the jump without a count, and the transcript read holds 42 messages in order. FAIL if the window opens anywhere but the newest turn, either marker is missing or names the other end, a `PgUp` leaves a line drawn on neither page, the window moves onto the reply when it lands, `End` leaves the window scrolled, the window ends on a blank row rather than the newest text row, a wheel notch moves more than one line, or the transcript read holds another count or order.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Scroll back through this long conversation, show me a reply landing without my window jumping, and get me back to the newest line in one key.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **The conversation is seeded, not written.** The block copies the crate's `long-wrapped.json` fixture into the world's own state root, one JSON message per line, so the screen reads a conversation of forty messages without a send per message. It dates each seeded message four days and twelve hours back, a minute apart, so each turn's head line reads a time from the run's own week rather than the fixture's fixed November stamps. The heads of the two newest seeded turns differ by one minute, and a run at another hour reads other minutes, which is why the frames below write that time as `<time>`. Every one of those messages records its own sender, `ada`, in its `by` key, and the screen names no sender at all, because the head line of a human turn reads `You` and the head line of a reply reads the bot's shown name. Nothing here reads a live state root.

> **Executor stand-in.** The scenario writes its own executor at `$W/bin/codex`, ahead of the shipped stub on PATH, because the shipped stub answers at once and this scenario needs a send that stays out long enough to read the window under it. The stand-in answers `--version`, reads the prompt from stdin and discards it, waits twelve seconds and prints `$W/reply.md`, so no model is called. Twelve is chosen so the reply cannot land before the poll that brings the send's own line into the transcript: that poll is due within five seconds of the send, so a twelve-second send leaves it seven seconds of room.

> **The size matters.** Open the screen at 100 columns by 30 rows and keep it there. The page's text rows are 24. Six rows around them take the rest: the header line, the rule under it, the row the open-bot tab stands on, the rule under that row, the rule that closes the page, and the status bar. The bots column takes 30 columns, its rule drawn on its last one, and one blank column sets it off from the page, so the page's text is 67 cells wide. The composer takes two of the page's rows, its own rule with the bot's name at its right end and the input row under it, and the rule that closes the page sets the input off from the status bar. The page's first text row carries the schedule line, so the transcript window is the 21 rows under it. A scrolled window spends two rows on the earlier marker and the blank under it, and two on the blank and the jump marker at its foot. That leaves 17 rows for the conversation's own lines. A page from a scrolled window moves 16 lines, so the line it drew first is the line it draws last. A page from rest ends on the first line the window at rest drew, and the count above falls by 16 there too, because the window at rest draws 19 lines where the scrolled window draws 17. The wheel moves one line per notch. The window ends on the transcript's last line while the scroll is zero, so the newest turn sits against the composer whatever the conversation's length. A shorter window gives other counts, a window of three or five rows draws the earlier marker without the blank under it, and a window of two rows or fewer draws no earlier marker. The wheel needs the mouse captured, which the default launch does.

> **The pane names the bot, not the conversation.** The page's title row is the open-bot tab strip, so it carries one tab, `pb-chat` with its `×` close mark and a state mark once the bot's last send is done. Neither the conversation's automatic title nor its message count is drawn anywhere on the screen, so no frame in this scenario is read for them: the count a frame carries is the earlier marker's count of the display lines above the window, and the messages a frame names are the jump marker's count of the messages below it. The tab strip has the room it needs at this width, so the one tab draws whole in every turn.

> **No notice row, because the audit line is dropped.** A send that exits 0 still writes the executor's audit note to its own stderr, because the child's stdout is not echoed, but the screen drops that note before it can become the warning a notice row would draw: it reports how much child output the run kept back, which is a diagnostic of a send that went through and never a failure to show. A clean send therefore draws no notice row anywhere above the composer's top edge, so the transcript keeps every row it had.

### Commands

Run from the repository root in a POSIX shell. One block, four steps: the block builds the binary and the world once, seeds the conversation and the stand-in, opens the screen, and reads the transcript once the screen has exited. The second block removes the world.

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
# 2. Seed the conversation with the crate's forty-message fixture, one JSON line per message, then write the reply the stand-in answers with and the stand-in itself.
CONV="$W/state/local%2Fbots-playbook/conversations"; mkdir -p "$CONV"; "$NODE" -e 'const t=JSON.parse(require("fs").readFileSync(process.argv[1]));const base=Date.now()-4*86400000-12*3600000;t.messages.forEach((m,i)=>console.log(JSON.stringify({...m,at:new Date(base+i*60000).toISOString()})))' "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/fixtures/conversations/long-wrapped.json" > "$CONV/pb-chat.jsonl"
printf 'new reply while you read\n' > "$W/reply.md"
printf '#!/bin/sh\nif [ "$1" = "--version" ]; then echo "codex-cli 0.0.0-standin"; exit 0; fi\ncat >/dev/null\nsleep 12\ncat "%s/reply.md"\n' "$W" > "$W/bin/codex" && chmod +x "$W/bin/codex"
# 3. Open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
pui
# 4. Read what the scenario changed.
pbots chat pb-chat --transcript --json > "$W/transcript.json"; echo "exit=$?"
"$NODE" -e 'const o=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log(o.messages.length);for(const m of o.messages.slice(-2))console.log(m.role, JSON.stringify(m.text))' "$W/transcript.json"
wc -l < "$W/state/local%2Fbots-playbook/conversations/pb-chat.jsonl"
SKILLED_BOTS_STATE_ROOT="$W/state" cargo test --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml" composer_page_keys_scroll_and_keep_the_draft
echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- the conversation opens on its newest turns under the earlier marker

- Action: run `pui` and wait for the first status read and the chat read to land.

```text
Schedule   On demand
  ↑ 373 lines above · PgUp · Three open questions before tomorrow:…

       migrate, and suppressing it just moves the pain into 2.16
       with less runway. On the metrics review: give it to Dana,
       who covered support triage this week, sees the ticket side
       of the story, and presents Tuesday at 14:00 with the rollup
       dashboard, the canary timeline, and the support ticket
       delta attached.

<time>  You
       All sensible. Lock it in, and send me the final checklist
       at 08:00 tomorrow.

<time>  pb-chat
       Locked. Final checklist lands at 08:00 with the rc4 suite
       result, the canary error budget number, the rollback
       rehearsal verdict, and the known-issues publication state,
       each marked true or pending. One watch item for tomorrow:
       Priya's sync fix review is the only thing standing between
       us and a quiet freeze, and it closes tonight unless the
       reviewer raises the conflict-copy edge case again.
```

- Expected: the page's title row carries one tab, `pb-chat` with its `×` close mark and no count on it, and the bots column beside it reads ` BOTS  1` over ` IDLE  1`, because the seeded file's turns leave the bot idle. The screen draws no conversation title, so nothing on it names the conversation the seeded file holds.
- Expected: the window is shorter than the conversation, so it opens on the newest turns and names what it hides. The schedule line stands on the page's first text row, and the window's 21 rows are the earlier marker, one blank row and nineteen lines of the conversation. The marker reads `  ↑ 373 lines above · PgUp · Three open questions before tomorrow:…`. The count is the display lines above the window's first drawn line, not the messages. The words after the second separator are the newest operator line among the messages wholly above the window, clipped to the row.
- Expected: the window is cut by line, so its first six rows are the tail of the bot's long `My recommendations.` answer, drawn without a head line and without a mark. The two newest turns and the blank between them take the thirteen rows under that, and the answer's head line and the rest of its text stand above the window.
- Expected: the operator's turn opens on the head line `<time>  You`, its time in the muted ink and its speaker in bold, and the line `All sensible. Lock it in, and send me the final checklist` stands under it on the band with seven blank cells before it, with `at 08:00 tomorrow.` on the row under that. A blank row follows, then the reply's head line `<time>  pb-chat`, and the reply's own rows begin in that same column with no mark on any of them.
- Expected: the head line of a seeded turn names the clock time the file records and the speaker, so it reads `<time>  You` over the operator's message and `<time>  pb-chat` over the reply, and no facts line stands under either turn. The block dates every seeded message four days and twelve hours back, a minute apart, so the two heads differ by a minute and a run at another hour reads other times.
- Expected: the reply's last text row, `the conflict-copy edge case again.`, is the window's last row, and the composer's own rule stands on the row under it, so no blank row sets the window off from the composer.
- Expected: the composer's one row reads `❯   Message pb-chat`, because the screen opened on the bot page and the composer took the keys. No `Jump to bottom` row stands anywhere, because the scroll is zero.

### Turn 2 -- Esc and two PgUp scroll the window off the bottom and draw the jump marker

- Action: press `Esc`, then press `PgUp` once and read the window, then press `PgUp` again and read it.

```text
Schedule   On demand
  ↑ 357 lines above · PgUp · Good. Prep the handoff notes for whoe…

<time>  You
       Three open questions before tomorrow: do we hold the
       collaborative-editing flag at five percent through the
       weekend, does the deprecation warning ship in this release
       or the next, and who owns the post-release metrics review
       on Tuesday? Give me your recommendation on each.

<time>  pb-chat
       My recommendations. On the flag: hold at five percent
       through the weekend, because the cohort is still small
       enough that a bump to ten adds signal but also adds blast
       radius during hours when the full team is not online, and
       Monday's hundred percent push is the right moment for a
       bigger step. On the deprecation warning: ship it in this
       release, since the format removal is two releases out,
       warning now gives downstream users two full cycles to
       migrate, and suppressing it just moves the pain into 2.16

  ↓ 2 newer messages · Jump to bottom · End
```

```text
Schedule   On demand
  ↑ 341 lines above · PgUp · Good. Prep the handoff notes for whoe…


       Rollout state at handoff: canary should sit at twenty
       percent with the error budget green, and the final hundred
       percent push is Monday morning, not the weekend, so the
       on-call watches rather than acts unless a threshold trips.

       The three thresholds that page immediately are the error
       rate, the sync conflict ratio, and crash-free sessions
       below ninety-nine percent; the performance board breaches
       only drop the indexer flag, which the on-call can do with
       one config flip, no deploy.

       Everything else, including the rollback pin, is documented
       step by step in the runbook linked at the top of the notes,
       and the escalation order is on-call, then me, then you.

<time>  You

  ↓ 3 newer messages · Jump to bottom · End
```

- Expected: `Esc` leaves the composer, so its row reads `❯ Enter to type`, and the status bar reads `Enter type    Tab bots    ↑↓ scroll    Ctrl+W close    / commands` under the `WRITE` mode word at its left.
- Expected: a scrolled window fills all 21 rows: the earlier marker, a blank row, 17 lines of the conversation, a blank row and the jump marker.
- Expected: each page keeps one line of the window in view. The first press ends on `migrate, and suppressing it just moves the pain into 2.16`, the first line the window at rest drew, so the count above falls from `373` to `357`. The second press moves 16 lines and ends on the operator's head line `<time>  You`, the first line the first page drew, so the count above falls to `341`. The scroll stops where the conversation's first line reaches the first conversation row, so no press can pass the beginning.
- Expected: the earlier marker stays on the window's first row with a blank row under it. Its words name the newest operator line among the messages wholly above the window. After both presses that is `Good. Prep the handoff notes for whoe…`, because the `Three open questions` message stands at least partly in view.
- Expected: the window's last row is the jump marker, `  ↓ M newer messages · Jump to bottom · End`, with a blank row above it. M counts the messages whose first line is still below the window. It reads `2 newer messages` after the first press and `3 newer messages` after the second.
- Expected: a scrolled window is cut by line, not at the start of a turn. After the first press its first conversation row is the operator's head line `<time>  You` over the `Three open questions` message. After the second press its first conversation row is the blank line inside the handoff reply, with `Rollout state at handoff: canary should sit at twenty` under it, because that reply's head line and its first paragraph stand above the window.
- Expected: nothing else moves. The bots column still reads ` BOTS  1` over ` IDLE  1`, the tab still names `pb-chat` with its close mark, no draft appears and no notice row stands, because no send has run yet.

### Turn 3 -- a send goes out while the window is scrolled and the reply does not move it

- Action: press `Enter`, type `ping` and press `Enter`. Do not press `Esc` while the send is out. Wait for the next poll, which brings the sent line in within five seconds of the send, and read the frame it lands on.

```text
  ↓ 3 newer messages · Jump to bottom · End
```

- Expected: the composer keeps the keys after the send. Its row holds the prompt `❯` alone, and the status bar's keys read `Enter Queue    Ctrl+J New line    Esc Stop`, with `Tab Bots` and `Alt+N Next question` after them. `Esc` here stops the send and ends its run, which is why this turn presses no `Esc`.
- Expected: the working line and the blank row above it join the transcript's end. The scroll counts up from that end, so the send slides the window two lines toward it. The count above reads `343`, and the first conversation row is `percent with the error budget green, and the final hundred`.
- Expected: the working line itself stands below the window, so this frame does not draw it. Do not read its absence from this window as a missing line.
- Expected: the bots column still reads ` IDLE  1` over `❯ ○ pb-chat` on the frame the send leaves, because the column names the bot's state from its own read. It reads ` WORKING  1` over the bot's row with the spinner mark in place of the idle mark, on the poll that brings the sent line in, and neither the tab nor anything else on the screen counts the messages.

```text
 WORKING  1
❯ ◐ pb-chat             now
```

- Expected: the poll that brings the sent line in keeps the window where it was. The count above stays at `343`, and the jump marker counts `4`, because the sent line's first line stands below the window.

- Action: wait under the scrolled window until the reply lands.

```text
  ↓ 5 newer messages · Jump to bottom · End
```

- Expected: when the send ends, the working line and the blank above it leave the transcript's end and the reply's own turn joins it, so the window slides one line toward the end. The count above reads `344` and the first conversation row is `percent push is Monday morning, not the weekend, so the`.
- Expected: the read that brings the reply keeps the window off the reply. The window holds its distance from the transcript's end, so it moves the one line the end grew by, and the reply's own lines stay below it.
- Expected: the jump marker still stands, and it is what names the way back. It reads `5 newer messages` once the reply lands, and it does not change sides or leave the last row.
- Expected: the status bar's right end reads `✓ pb-chat done` once the reply lands. The bots column still reads ` WORKING  1` on that frame and reads ` DONE  1` over `❯ ✓ pb-chat` by the Turn 4 frame, because the column names the bot's state from its own read. The status bar is how a scrolled operator knows the reply arrived without seeing it.
- Expected: the composer still holds the keys, now with nothing out. Its row reads `❯   Message pb-chat` and the status bar's keys read `Enter Send to pb-chat    Ctrl+J New line    Esc Leave`.
- Expected: no notice row stands above the composer's top edge. The send wrote the executor's audit note to its stderr, and the screen drops that note, because it reports how much child output the run kept back. The window therefore keeps all 21 of its rows.

### Turn 4 -- End returns the window to the newest reply

- Action: press `Esc` to leave the composer, then press `End`, or click the jump marker with the mouse, which does the same.

```text
Schedule   On demand
  ↑ 381 lines above · PgUp · Three open questions before tomorrow:…

       All sensible. Lock it in, and send me the final checklist
       at 08:00 tomorrow.

<time>  pb-chat
       Locked. Final checklist lands at 08:00 with the rc4 suite
       result, the canary error budget number, the rollback
       rehearsal verdict, and the known-issues publication state,
       each marked true or pending. One watch item for tomorrow:
       Priya's sync fix review is the only thing standing between
       us and a quiet freeze, and it closes tonight unless the
       reviewer raises the conflict-copy edge case again.

Today

<time>  You
       ping

<time>  pb-chat
       new reply while you read
```

- Expected: `Esc` leaves the composer, because no send is out now, so its row reads `❯ Enter to type`. A composer that holds the keys gives `End` to the caret first, which is why `Esc` comes before it.
- Expected: the jump marker leaves, because the scroll is zero again. The window ends on the reply's own last text row, with the earlier marker on the window's first row and the schedule line on the page's row above it.
- Expected: both new turns draw a head line, `<time>  You` over `ping` and `<time>  pb-chat` over `new reply while you read`, and each time is the minute that message records, so a run at another hour reads other minutes.
- Expected: the marker is a button as well as a label, so a click anywhere on it lands here too. It sets the scroll to zero exactly as `End` does, which is the path a mouse-first operator uses.
- Expected: the reply's rows are the head line `<time>  pb-chat` and the words the send landed, `new reply while you read`, and the two rows above them are the operator's turn, its head line `<time>  You` and `ping`, so the window shows the newest exchange whole.
- Expected: the earlier marker reads `  ↑ 381 lines above · PgUp · Three open questions before tomorrow:…`, eight more than at open and the same operator line. The two new turns stand under the day line `Today` and its blank, and those eight lines are what the count grew by. The window still ends on the newest text row, so its first drawn line is now the operator's `All sensible. Lock it in, and send me the final checklist`, with `at 08:00 tomorrow.` under it.
- Expected: the follow is proven by the state it leaves, not by a new message. The scroll is zero, so the window carries the newest line and the next message to land will draw in view rather than below the window.

### Turn 5 -- the wheel scrolls the transcript one line and offers the jump

- Action: with the pointer over the transcript, roll the wheel one notch up.

```text
Schedule   On demand
  ↑ 382 lines above · PgUp · Three open questions before tomorrow:…

       at 08:00 tomorrow.

<time>  pb-chat
       Locked. Final checklist lands at 08:00 with the rc4 suite
       result, the canary error budget number, the rollback
       rehearsal verdict, and the known-issues publication state,
       each marked true or pending. One watch item for tomorrow:
       Priya's sync fix review is the only thing standing between
       us and a quiet freeze, and it closes tonight unless the
       reviewer raises the conflict-copy edge case again.

Today

<time>  You
       ping

<time>  pb-chat

  ↓ Jump to bottom · End
```

- Expected: one notch scrolls one line. The reply's head line stays, its text row goes below the window, and the jump marker takes the last row with a blank row above it. The window is scrolled now, so it fills all 21 rows: the earlier marker, a blank, 17 lines of the conversation, then the blank and the jump marker.
- Expected: the first conversation row is the second row of the operator's turn, `at 08:00 tomorrow.`, drawn with seven blank cells before it, because a scrolled window is cut by line. The count above reads `382`: the window at rest drew 19 lines from line 381, and this window draws 17 lines that end one line short of the transcript's end.
- Expected: the jump marker names no count here, `  ↓ Jump to bottom · End`. Its count names the messages whose first line is still below the window, and this scroll hid only the reply's text row. A notch further up takes the reply's first line under the window too, and the marker reads `1 newer message`.
- Expected: the wheel acts on the open tab rather than on the cell under the pointer, and it scrolls the transcript even while a draft is typed.

- Action: roll the wheel one notch down.

```text
<time>  pb-chat
       new reply while you read
```

- Expected: the notch down puts the reply's text row back and the jump marker goes, because the window is at its bottom. The frame is the one `End` drew in Turn 4: the schedule line, then `  ↑ 381 lines above · PgUp` and the same lines under it. `<time>` is the minute the reply landed in.
- Expected: the tab still names `pb-chat` with its close mark and its `✓` mark, and nothing was sent, because a wheel step is not `Enter`.
- Expected: press `Ctrl+D` once to read the exit hint `Second Ctrl+D quits`, then press `Ctrl+D` again inside its two second window to leave the screen for the shell read in the block.

### Expected

- The page's title row carrying one tab for `pb-chat` at open, and the bots column reading ` BOTS  1` over ` IDLE  1`. `Schedule   On demand` on the page's first text row, then `  ↑ 373 lines above · PgUp · Three open questions before tomorrow:…`, then a blank row and nineteen lines of the conversation, cut by line so the first six are the tail of the bot's long answer.
- `Esc` leaving the composer for `❯ Enter to type`, and two `PgUp` presses lowering the count above from `373` to `357` and then to `341`, each page ending on the first line the window drew before the key.
- `  ↓ M newer messages · Jump to bottom · End` on the window's last row with a blank row above it once the window is scrolled, counting `2` and then `3` newer messages, and no jump row while the window sits at its bottom.
- A scrolled window filling all 21 rows, cut by line, so its first conversation row may be the middle of a message or the blank between two turns.
- The bots column reading ` WORKING  1` over `❯ ◐ pb-chat             now` while the send is out, and ` DONE  1` over `❯ ✓ pb-chat` after it, with `✓ pb-chat done` at the status bar's right end once the reply lands, and no notice row above the composer at any point.
- The window still on the older turns it was reading across the landing, the count above at `344` and the jump marker counting `5`.
- `Esc` and `End` putting the jump marker away, the reply's own last text row ending the window, the schedule line above the earlier marker, and that marker reading `381 lines above` again.
- The head line `<time>  You` over `ping` and the head line `<time>  pb-chat` over `new reply while you read` as the newest exchange.
- `  ↓ Jump to bottom · End` with no count and `  ↑ 382 lines above · PgUp` after one wheel notch up, and the `End` frame again after one notch down.
- `exit=0` and a transcript read of 42 messages whose last two are a `human` `ping` and a `bot` `new reply while you read`, with the file's own line count reading 42.
- The focused chat test prints `test composer_page_keys_scroll_and_keep_the_draft ... ok`, one passed test and `exit=0`. While typing, `PgUp` scrolls the transcript up and `PgDn` returns toward its newest line while preserving the draft and caret.

### Evidence

Copy the whole frame at six decisive moments: at open, where the earlier marker counts the lines above the window and the bots column counts the bot's state. After each `PgUp` press, where the count above has fallen and the jump marker stands on the last row under a blank. On the poll that lands while the send is out, where the bots column reads ` WORKING  1` and the window is still off the bottom. After the reply lands, where the window still draws the older turns and the jump marker counts `5`. After `Esc` and `End`, where the newest exchange is whole and no jump row stands. And after one wheel notch up, where the jump marker names `Jump to bottom` and `End` with no count. Keep the build's `exit=0`, the seed line, the transcript read with its count and its last two messages, and the file's line count. Note the count above at each frame: `373`, `357`, `341`, `343` while the send is out, `344` after the reply, `381` after `End` and `382` after one notch. Note the first conversation row after each `PgUp` press: the operator's head line `<time>  You` over the `Three open questions` message after the first, and the blank line inside the handoff reply after the second. Note that both human turns draw `You` in the head line whatever name their `"by"` key records.

### Pass / Fail

- **Pass**: the window opens on the newest turns under the earlier marker. `PgUp` scrolls it off the bottom a page at a time and each page ends on the first line the window drew before the key. The jump marker shows its count. A reply landing while the window is scrolled keeps it off the reply and preserves the jump marker. `End` returns the window to the newest reply and ends it on that reply's own last text row with the schedule line above the earlier marker. The jump marker disappears. The wheel scrolls one line and offers the jump without a count. The focused typing test passes and the transcript read prints `exit=0` with 42 messages in order.
- **Fail**: the window opens anywhere but the newest turn, either marker is missing or names the other end, a `PgUp` leaves a line drawn on neither page, the window moves onto the reply when it lands, `End` leaves the window scrolled, the window ends on a blank row rather than the reply's own last text row, a wheel notch moves more than one line or moves nothing, a scrolled window leaves a row blank among its lines, the earlier marker's count is not the display lines above the window's first drawn line, the focused typing test fails or the transcript read holds another count or order.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Read `.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md` before running any turn.
2. The page draws no tab and the bots column reads no bot: the status read has not landed or it failed, and both the tab strip and the column come from it. Read the status bar, then run `pbots chat pb-chat --list --json` and `pbots chat pb-chat --transcript --json` in the shell.
3. The transcript is one turn long and no marker stands: the seed wrote to another identity, or the screen read another conversation. Compare the seed path with the `"identity"` value in `$W/checkout/bots/config.json` and with the file the read names.
4. The earlier marker names another operator line: it names the newest operator line among the messages wholly above the window, so a message the window cuts in half names nothing. Read `chat_line` at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs:61` and `scrolled_window` at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:990`.
5. The window jumps to the reply when it lands: the scrolled keep runs only when the scroll is above zero and the read succeeded. Read `on_fetched` at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/reads.rs:122` and the keep it takes at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/reads.rs:154`.
6. No jump marker while the window is scrolled: the marker is drawn only for a scroll above zero, so read `chat_view.scroll_from_bottom` after the key and confirm `PgUp` moved it at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:145`.
7. `End` only moves the caret: the composer holds the keys, and the typing row binds `End` to the line's end before the transcript's. Press `Esc` first, then `End`.
8. One wheel notch moves a page: the transcript's wheel row adds one line per report, so a gesture that sends many reports moves many lines. Roll one detent at a time and read the marker after each.
9. The wheel moves nothing: the mouse is not captured for this launch, or a detail, prompt or menu is open. Read the `Mouse` section of help, and press `Esc` to close what holds the keys.
10. The reply never lands and the bots column keeps ` WORKING  1` over `❯ ◐ pb-chat`: the stand-in never printed. Run `cat "$W/reply.md"` and confirm `$W/bin/codex` is the first executor on PATH.
11. The transcript read prints 41 messages: only the sent line landed. Read `$W/reply.md` and the send's own stderr before reading the scroll turns as failures.
12. The count above differs from the `373`, `357` and `341` this scenario names, or from `343`, `344`, `381` and `382` later: the count is the display lines above the window's first drawn line, so it moves whenever the window's rows move, the terminal is resized, a line above changes height, or a working line joins the transcript's end under a scrolled window. Compare the two frames and read `chat_window` at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:1311`.
13. The row under the earlier marker is the middle of a message with no head line of its own: that is the scrolled cut, which counts lines rather than turns, so a press or a notch that lands inside a message leaves that message's start above the window. Read `scrolled_window` at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:990`.
14. The newest bot message reads `failed: stopped-by-operator` and the transcript holds no `new reply while you read`: `Esc` was pressed while the send was out. While a send is out the composer binds `Esc` to stop it, as its status bar keys `Esc Stop` say. Remove the world, run the block again, and leave `Esc` alone until the reply lands.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `conversations/chat-scroll-and-jump-to-bottom.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/scroll_marker.rs` | Draws the earlier marker with its count of the display lines above the window, its `PgUp` key and the newest operator line above the window, and the jump marker with its count and `End`, shortened to the longest form that fits |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | Builds the transcript's display lines, the composer and window rows, the line cut a window at rest draws, the line cut a scrolled window fills every row with, the two marker rows, and the page and line steps the scroll takes from the line the window at rest ends on |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs` | The scroll the page and line keys take, a page keeping one line of the window in view |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs` | The one row a wheel step takes |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/reads.rs` | The read that keeps a scrolled window where it was |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | Assembles the chat page, draws the page's title row and the window with its blank rows above its lines, names the operator line the earlier marker carries, and maps a click on a marker to the end it names |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs` | Draws a turn's head line and the text rows under it |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs` | Draws the working line's spinner, its working word, its elapsed count and its `Esc to stop` key |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs` | Draws the page's title row as the open-bot tab strip: the tab's name, its close mark and its state mark |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/rule.rs` | Draws a pane's rules with the pane's title on the top one, and cuts a caption longer than the pane with `…` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | Draws the hint the composer shows at rest and while typing |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs` | Binds `PgUp`, `PgDn`, `Home` and `End` on the bot page, and `Esc leave`, `Esc stop` and `Enter send` in the composer |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat.rs` | `tx_26_a_scrolled_transcript_offers_jump_to_bottom` pins the marker above the composer, the click's jump, `End`'s jump and `End`'s caret-first order while typing; `tx_26_every_wheel_notch_moves_the_transcript_one_line` pins that every notch fills the window with one more line and never raises the earlier count or drops it by more than one message; `tx_26_a_wheel_step_scrolls_the_transcript_one_step` pins one line per notch; `tx_22_the_earlier_marker_names_the_operator_line_above_the_window` pins the operator line the earlier marker names, `tx_26_page_up_and_down_leave_no_line_undrawn` pins that every page ends on a line the window before it drew, so no line falls between two pages, and `tx_26_the_first_up_on_a_tall_reply_stays_on_the_lines_in_view` pins that the first `Up` on a reply taller than the window stays on the lines in view |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/fixtures/conversations/long-wrapped.json` | The forty-message conversation the block seeds and dates, long enough to overflow the transcript window |
| `.skilled/bin/bots.cjs` | `transcriptVerb` prints the stored messages verbatim, which is how the final read counts them |

The earlier marker's words, its count of display lines, its `PgUp` key and its named operator line are [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/scroll_marker.rs:64]. The jump marker's shortened forms, including the count-free form a scroll inside the newest turn draws, are [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/scroll_marker.rs:27]. The composer's rule and input row and the window's rows are [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:365] and [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:387]. The window at rest, which cuts by line and gives the marker its two rows, is [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:1032] and [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:934]. The line cut a scrolled window fills every row with, and the counts its two markers carry, are [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:990] and [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:808]. The page and line steps are [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:1433]. The blank rows that stand above the window's lines are [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs:70]. The page keys' scroll, the jump `End` takes and the wheel's one line are [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:145], [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:505] and [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs:498]. The read that keeps a scrolled window where it was is [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/reads.rs:154]. A turn's head line, its time and its speaker, is [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs:32]. The working line's words, elapsed count and stop key are [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs:50]. The page's title row, with its tab's name, close mark and state mark, is [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs:199]. The click on a marker is [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs:542] and [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs:856]. The keys are [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs:43], [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs:106] and [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs:178].

---

## 5. SOURCE METADATA

- Group: Conversations
- Playbook ID: BOT-085
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `conversations/chat-scroll-and-jump-to-bottom.md`
