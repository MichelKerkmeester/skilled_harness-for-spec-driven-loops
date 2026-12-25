---
title: "BOT-085 -- A scrolled conversation keeps its place and Jump to bottom returns"
description: "This scenario proves that a forty-message conversation opens on the last twenty-two lines of it under an `↑ 220 lines above · PgUp` marker, that `PgUp` scrolls the window off the bottom a page at a time, each page keeping one line of the window in view, and draws `↓ M newer messages · Jump to bottom · End` on its last row, that a reply landing while the window is scrolled keeps the window off the newest line and still offers the jump, that `End` returns the window to the newest reply and puts the marker away, and that the wheel scrolls the transcript one line per notch."
version: 1.0.17.0
---

# BOT-085 -- A scrolled conversation keeps its place and Jump to bottom returns

This document is the execution contract for `BOT-085`. It names the keys, the two transcript markers and the rows they stand on, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary, makes a throwaway world holding one chat bot, and seeds the chat with the crate's forty-message conversation, written one JSON message per line into that world's own state root. The operator opens the screen at 100 columns by 30 rows. The conversation takes the full width of the terminal and the transcript opens on the first row. The screen draws no conversation title and no message count, so the two counts this document reads are the earlier marker's count of the display lines above the window and the transcript read's count of the messages. The conversation is far longer than the window, so the window opens on the last twenty-two lines of it, cut by line: the last line of the handoff reply, then the `Three open questions` exchange and the two newest turns whole. Its first row is the earlier marker, `↑ 220 lines above · PgUp`, with the newest operator line among the messages wholly above it after a second separator. The blank row under the marker sets it off from the lines, and the other blank rows in the window are the conversation's own, so every row draws either a line of the conversation or the blank between two of them.

The operator presses `PgUp` twice. Each page keeps one line of the window in view: the first press moves nineteen lines and ends on the first line the window at rest drew, and the second moves nineteen and ends on the first line the first page drew. The count above falls from 220 lines to 201 and then to 182. The window's last row becomes the jump marker, `↓ M newer messages · Jump to bottom · End`, with a blank row above it.

The operator presses `Enter`, types `ping` and presses `Enter`. The send goes out and the composer keeps the keys. The operator does not press `Ctrl+C` now, because it asks to stop the run. The window stays scrolled, so the working line stands below it. `Ctrl+C` still asks to stop the run while one is at work, because the key binds on the page, but no footer row names it, because a conversation page draws no key legend row. The sent line stands at once at the foot of the transcript, below the scrolled window, with the quiet mark `sending…` at its right end, and the window keeps the rows it drew, so the marker above it still counts `182` and the jump marker still counts `6`. The stand-in executor answers after twelve seconds. When the poll brings the sent line's own turn in, the jump marker counts `7`, and when the reply lands the window still draws the older turns it was reading, the marker above it still counts `182` and the jump marker counts `8`.

The operator presses `End`. The jump marker goes, because the scroll is zero. The window ends on the reply's own last text row, with the earlier marker on its first row and no blank row above it. The marker reads `228 lines above` now, eight more than at open, because the two new turns, their run row and the day line `Today` above them stand above the window. A wheel notch up scrolls the transcript one line, moves the marker to `229 lines above`, and brings the jump marker back without a count, because that scroll hid only the newest turn's last text row. A notch down puts it away again and returns the marker to `228 lines above`.

### Why This Matters

A conversation that outgrows its window is the ordinary case for a chat a team has used for a week, and the scroll is the only thing that lets an operator read it. The first failure is a window that jumps to the newest line whenever a reply lands: an operator reading back through an answer loses the line they were on, and the answer interrupts the reading it was meant to serve. The second failure is a scrolled window that draws no marker: the operator cannot tell how far the conversation's start is, and cannot find the way back to the newest line. The two markers answer both. The earlier marker counts the display lines above the window, so one notch of the wheel moves that count by one. The jump marker counts the messages below the window. `End` returning the window and pinning it again is the third fact, because a jump that leaves the window scrolled is a key that has done half its job.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the transcript window opens on the newest turns of a long conversation under an earlier marker, that `PgUp` scrolls it off the bottom and draws the jump marker, that a reply landing while it is scrolled does not move it onto the reply, that `End` returns it to the newest reply and puts the jump marker away, and that a wheel notch scrolls one line and offers the same jump.
- Real user request: `Scroll back through this long conversation, show me a reply landing without my window jumping, and get me back to the newest line in one key.`
- Prompt: `Scroll back through this long conversation, show me a reply landing without my window jumping, and get me back to the newest line in one key.`
- Expected execution process: build the release binary, make the world with one chat bot, seed the crate's forty-message fixture into the world's state root and write a stand-in executor that answers after twelve seconds, open the screen at 100 columns by 30 rows, press `Esc` and `PgUp` twice, read both markers, press `Enter`, type `ping`, press `Enter`, wait for the poll that brings the sent line's own turn into the transcript and read both markers there, wait for the reply and read the window, press `Esc` and `End`, roll the wheel one notch up and one notch down, leave with `Ctrl+D` twice, then read the transcript.
- Expected signals: `  ↑ 220 lines above · PgUp · Good. Prep the handoff notes for whoever is on call during the rollout…` on the window's first row with a blank row under it, then the last line of the handoff reply, the `Three open questions` exchange and the two newest turns under that, twenty-two lines in all, cut by line so the window opens on that reply's last line. Two `PgUp` presses lowering that count to `201` and then to `182`, with `  ↓ 4 newer messages · Jump to bottom · End` and then `  ↓ 6 newer messages · Jump to bottom · End` on the window's last row under a blank row. `Ctrl+C` bound to ask whether the run at work must stop while the send is out, with no footer row naming it. The sent line stands at the foot of the transcript below the window and carries the mark `sending…` at its right end while the send is out. The window still on the older turns it was reading across the landing, with the count above still at `182` and the jump marker counting `7` once the sent line's own turn is read and `8` once the reply lands. After `End`, the newest rows, the day line `Today`, the mark row ` ❯ ping`, the newest run row `HH:MM  ✓ done in <n>s` with `Ctrl+T Steps` at its right end and the mark row ` ● new reply while you read` under empty head rows, ending the window, with `  ↑ 228 lines above · PgUp · Three open questions before tomorrow: do we hold the collaborative-edi…` on the window's first row, and no notice row above the composer. `  ↓ Jump to bottom · End` with no count after one wheel notch and `  ↑ 229 lines above · PgUp · Three open questions before tomorrow: do we hold the collaborative-edi…` on the first row. `exit=0` and a transcript of 42 messages whose last two are a `human` `ping` and a `bot` `new reply while you read`.
- Desired user-visible outcome: the operator reads a long conversation without losing their place, can tell what the window hides at either end, gets back to the newest line with one key, and finds the same one-line scroll on the wheel.
- Pass/fail: PASS if the window opens on the newest turns under the earlier marker, `PgUp` scrolls it off the bottom a page at a time, each page ending on a line the window drew before the key, and draws the jump marker with its count, a reply landing while it is scrolled keeps the window off the reply and keeps the jump marker, `End` returns the window to the newest reply, ends it on that reply's own last text row with the earlier marker on its first row, and puts the jump marker away, the wheel scrolls one line and offers the jump without a count, and the transcript read holds 42 messages in order. FAIL if the window opens anywhere but the newest turn, either marker is missing or names the other end, a `PgUp` leaves a line drawn on neither page, the window moves onto the reply when it lands, `End` leaves the window scrolled, the window ends on a blank row rather than the newest text row, a wheel notch moves more than one line, or the transcript read holds another count or order.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Scroll back through this long conversation, show me a reply landing without my window jumping, and get me back to the newest line in one key.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **The conversation is seeded, not written.** The block copies the crate's `long-wrapped.json` fixture into the world's own state root, one JSON message per line, so the screen reads a conversation of forty messages without a send per message. It dates each seeded message four days and twelve hours back, a minute apart, so the seeded turns stand under an older day's line rather than under `Today`. No head line reads a clock time or a speaker name any more: every seeded bot message records the shown bot's own id in its `botId` key and no message carries a role this build does not know, so every head row draws empty. Every one of those messages records its own sender, `ada`, in its `by` key, and the screen names no sender at all: the operator's turn opens on the prompt mark and the reply on the round reply mark, so no `by` key draws. Nothing here reads a live state root.

> **Executor stand-in.** The scenario writes its own executor at `$W/bin/codex`, ahead of the shipped stub on PATH, because the shipped stub answers at once and this scenario needs a send that stays out long enough to read the window under it. The stand-in answers `--version`, reads the prompt from stdin and discards it, waits twelve seconds and prints `$W/reply.md`, so no model is called. Twelve is chosen so the reply cannot land before the poll that brings the send's own turn into the transcript: that poll is due within five seconds of the send, so a twelve-second send leaves it seven seconds of room.

> **The size matters.** Open the screen at 100 columns by 30 rows and keep it there. The conversation takes the full width of the terminal. The transcript opens on the first row. The composer stands between two rules and grows to at most 30 percent of the terminal rows, at least five. One blank row stands above the composer's top rule from 24 rows on, and two quiet footer lines stand under the composer. The window is 24 rows. A window at rest gives the earlier marker and the blank under it two rows and draws twenty-two lines of the conversation. A scrolled window spends two rows on the earlier marker and the blank under it, and two on the blank and the jump marker at its foot, which leaves twenty lines of the conversation. A page moves nineteen lines, one less than the twenty a scrolled window draws. The wheel moves one line per notch. The window ends on the transcript's last line while the scroll is zero, so the newest turn sits just above the blank row over the composer's top rule whatever the conversation's length. A shorter window gives other counts, a window of three or five rows draws the earlier marker without the blank under it, and a window of two rows or fewer draws no earlier marker. The wheel needs the mouse captured, which the default launch does.

> **The page names no bot above the transcript.** The transcript opens on the first row. Neither the conversation's automatic title nor its message count is drawn anywhere on the screen, so no frame in this scenario is read for them: the count a frame carries is the earlier marker's count of the display lines above the window, and the messages a frame names are the jump marker's count of the messages below it.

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
  ↑ 220 lines above · PgUp · Good. Prep the handoff notes for whoever is on call during the rollout…

   the top of the notes, and the escalation order is on-call, then me, then you.

 ❯ Three open questions before tomorrow: do we hold the collaborative-editing flag at five percent
   through the weekend, does the deprecation warning ship in this release or the next, and who owns
   the post-release metrics review on Tuesday? Give me your recommendation on each.

 ● My recommendations. On the flag: hold at five percent through the weekend, because the cohort is
   still small enough that a bump to ten adds signal but also adds blast radius during hours when
   the full team is not online, and Monday's hundred percent push is the right moment for a bigger
   step. On the deprecation warning: ship it in this release, since the format removal is two
   releases out, warning now gives downstream users two full cycles to migrate, and suppressing it
   just moves the pain into 2.16 with less runway. On the metrics review: give it to Dana, who
   covered support triage this week, sees the ticket side of the story, and presents Tuesday at
   14:00 with the rollup dashboard, the canary timeline, and the support ticket delta attached.

 ❯ All sensible. Lock it in, and send me the final checklist at 08:00 tomorrow.

 ● Locked. Final checklist lands at 08:00 with the rc4 suite result, the canary error budget number,
   the rollback rehearsal verdict, and the known-issues publication state, each marked true or
   pending. One watch item for tomorrow: Priya's sync fix review is the only thing standing between
   us and a quiet freeze, and it closes tonight unless the reviewer raises the conflict-copy edge
   case again.
```

- Expected: the screen draws no conversation title, so nothing on it names the conversation the seeded file holds.
- Expected: the window is shorter than the conversation, so it opens on the newest turns and names what it hides. The window's rows are the earlier marker, one blank row and twenty-two lines of the conversation. The marker reads `  ↑ 220 lines above · PgUp · Good. Prep the handoff notes for whoever is on call during the rollout…`. The count is the display lines above the window's first drawn line, not the messages. The words after the second separator are the newest operator line among the messages wholly above the window, clipped to the row.
- Expected: the window is cut by line, so its first conversation row is the last line of the handoff reply, drawn without a mark. Under its own blank the `Three open questions` exchange draws whole, and the two newest turns and the blanks between them fill the window under that.
- Expected: each operator turn draws an empty head row and opens on the prompt mark, and the line `Three open questions before tomorrow: do we hold the collaborative-editing flag at five percent` stands on the band as ` ❯ Three open questions before tomorrow: do we hold the collaborative-editing flag at five percent`, with its two wrapped rows hanging three cells in under the words. The operator's `All sensible` turn fits one row as ` ❯ All sensible. Lock it in, and send me the final checklist at 08:00 tomorrow.`. A blank row follows each operator turn, the reply's own empty head row, then the reply opens on the round mark and its wrapped rows hang three cells in under its words.
- Expected: no head line of a seeded turn names a clock time or a speaker, because every seeded bot message records the shown bot's own id and no message carries a role this build does not know, so every head row draws empty and no facts line stands under either turn. The block dates every seeded message four days and twelve hours back, a minute apart, so the seeded turns stand under an older day's line rather than under `Today`.
- Expected: the reply's last text row, `the conflict-copy edge case again.`, is the window's last row, and one blank row stands between it and the composer's top rule.
- Expected: the composer's one row reads `❯ Message pb-chat`, because the screen opened on the bot page and the composer took the keys. No `Jump to bottom` row stands anywhere, because the scroll is zero.

### Turn 2 -- Esc and two PgUp scroll the window off the bottom and draw the jump marker

- Action: press `Esc`, then press `PgUp` once and read the window, then press `PgUp` again and read it.

```text
  ↑ 201 lines above · PgUp · One more thing: did the nightly catch anything after the freeze?

   watch list through Friday. Second, the nightly surfaced a deprecation warning from the legacy
   import path that does not fail the build but would be noisy for anyone running with strict
   warnings; Lena is adding it to the known-issues page footnote rather than fixing it, since the
   format is already scheduled for removal. No new failures, no new crashes, and the checksum
   manifest matches what is published.

 ❯ Good. Prep the handoff notes for whoever is on call during the rollout weekend.

 ● Handoff notes are drafted and cover the weekend window from Friday 18:00 to Monday 09:00.

   Rollout state at handoff: canary should sit at twenty percent with the error budget green, and
   the final hundred percent push is Monday morning, not the weekend, so the on-call watches rather
   than acts unless a threshold trips.

   The three thresholds that page immediately are the error rate, the sync conflict ratio, and
   crash-free sessions below ninety-nine percent; the performance board breaches only drop the
   indexer flag, which the on-call can do with one config flip, no deploy.

   Everything else, including the rollback pin, is documented step by step in the runbook linked at
   the top of the notes, and the escalation order is on-call, then me, then you.

  ↓ 4 newer messages · Jump to bottom · End
```

```text
  ↑ 182 lines above · PgUp · Before I give the final go I want it in writing: zero sev-1 open, regr…

   starts with rc4 tonight. Canary error budget under half a percent for twenty-four hours: pending,
   the clock starts at the ten percent push Wednesday morning and completes Thursday. Rollback
   tested on staging: pending, the rehearsal is booked Thursday afternoon with the success bar we
   agreed. Known-issues page live: partially, the draft exists in the docs workspace with three
   entries, and it publishes with the docs freeze Thursday noon. So two items are true, three are
   pending, and every pending one has a scheduled check between now and Thursday noon.

 ❯ Book the release retro for Monday and draft the agenda.

 ● Retro is booked Monday 10:00 with the release channel invited and the rollup dashboard pinned.
   Agenda draft: what the two-day slip on the sync fix cost us, whether the flaky sandbox test
   policy worked, how the canary thresholds held up, and one thing to stop doing next release. I
   will attach the timeline from this week as pre-reading the night before.

 ❯ One more thing: did the nightly catch anything after the freeze?

 ● The nightly ran against the release branch at 01:00 and came back clean, with two notes worth
   recording. First, the installer upgrade path test that timed out on the slow runner last night
   passed this time, which supports the bad-runner theory but still is not proof, so it stays on the
   watch list through Friday. Second, the nightly surfaced a deprecation warning from the legacy

  ↓ 6 newer messages · Jump to bottom · End
```

- Expected: `Esc` leaves the composer, its row still reads `❯ Message pb-chat`. No key legend row draws on the page, so the mode shows in what the keys do rather than in a footer reading.
- Expected: a scrolled window fills all 24 rows: the earlier marker, a blank row, 20 lines of the conversation, a blank row and the jump marker.
- Expected: each page keeps one line of the window in view. The first press ends on `the top of the notes, and the escalation order is on-call, then me, then you.`, the first line the window at rest drew, so the count above falls from `220` to `201`. The second press moves 19 lines and ends on the first line the first page drew, `watch list through Friday. Second, the nightly surfaced a deprecation warning from the legacy`, so the count above falls to `182`. The scroll stops where the conversation's first line reaches the first conversation row, so no press can pass the beginning.
- Expected: the earlier marker stays on the window's first row with a blank row under it. Its words name the newest operator line among the messages wholly above the window. After the first press that is `One more thing: did the nightly catch anything after the freeze?`, and after the second it is `Before I give the final go I want it in writing: zero sev-1 open, regr…`, clipped to the row.
- Expected: the window's last row is the jump marker, `  ↓ M newer messages · Jump to bottom · End`, with a blank row above it. M counts the messages whose first line is still below the window. It reads `4 newer messages` after the first press and `6 newer messages` after the second.
- Expected: a scrolled window is cut by line, not at the start of a turn. After the first press its first conversation row is the tail of the nightly reply, `   watch list through Friday. Second, the nightly surfaced a deprecation warning from the legacy`. After the second press its first conversation row is the middle of a reply, `   starts with rc4 tonight. Canary error budget under half a percent for twenty-four hours: pending,`.
- Expected: nothing else moves. No draft appears and no notice row stands, because no send has run yet.

### Turn 3 -- a send goes out while the window is scrolled and the reply does not move it

- Action: press `Enter`, type `ping` and press `Enter`. Do not press `Ctrl+C` while the send is out. The sent line stands at once at the foot of the transcript. Read the jump marker while the send is out, then wait for the next poll, which brings the sent line's own turn in within five seconds of the send, and read the marker again.

```text
  ↓ 6 newer messages · Jump to bottom · End
```

- Expected: the composer keeps the keys after the send. Its row reads `❯ Message pb-chat`, the words a composer draws only while it holds the keys. `Ctrl+C` here asks to stop the run — the key binds while a send is out — which is why this turn does not press it; no footer row names it, because a conversation page draws no key legend row.
- Expected: the working line stands in the fixed block below the window, above the composer, with one blank row above it and one blank row below it at this height of 30 rows. The window shrinks from 24 rows to 22 and spends its two blanks beside the markers, the blank under the earlier marker and the blank above the jump marker, so the marker stands on the first row with no blank under it and the jump marker stands on the last row with no blank above it while the send is out, and no conversation row moves. The count above stays at `182`, and the first conversation row is the one the second `PgUp` left, `   starts with rc4 tonight. Canary error budget under half a percent for twenty-four hours: pending,`.
- Expected: the working line itself stands below the window, so this frame does not draw it. Do not read its absence from this window as a missing line. The sent line stands at once at the foot of the transcript, below the scrolled window and with the quiet mark `sending…` at its right end, so this frame does not draw it either, and the jump marker does not count it yet, because the marker counts the head rows below the window and the sent line draws no head row while the send is out.
- Expected: the poll that brings the sent line's own turn in keeps the window where it was. The count above stays at `182`, and the jump marker counts `7`, because the sent line's head row now stands below the window. No row on the screen counts the messages.

- Action: wait under the scrolled window until the reply lands.

```text
  ↓ 8 newer messages · Jump to bottom · End
```

- Expected: when the send ends, the working line leaves the fixed block and the window takes its two rows back, the blank under the earlier marker and the blank above the jump marker. The reply's own turn joins the transcript's end below the window, and the window keeps the rows it drew. The count above stays at `182` and the first conversation row is unchanged.
- Expected: the read that brings the reply keeps the window off the reply. The window keeps the lines it drew, so the reply's own lines stay below it.
- Expected: the jump marker still stands, and it is what names the way back. It reads `8 newer messages` once the reply lands, and it does not change sides or leave the last row.
- Expected: the first footer line reads `✓ pb-chat done` at its left end once the reply lands. The footer line is how a scrolled operator knows the reply arrived without seeing it.
- Expected: the composer still holds the keys, now with nothing out. Its row reads `❯ Message pb-chat`, the words a composer draws only while it holds the keys.
- Expected: no notice row stands above the composer's top edge. The send wrote the executor's audit note to its stderr, and the screen drops that note, because it reports how much child output the run kept back. The window therefore keeps all 24 of its rows once the send ends.

### Turn 4 -- End returns the window to the newest reply

- Action: press `Esc` to leave the composer, then press `End`, or click the jump marker with the mouse, which does the same.

```text
  ↑ 228 lines above · PgUp · Three open questions before tomorrow: do we hold the collaborative-edi…

   the full team is not online, and Monday's hundred percent push is the right moment for a bigger
   step. On the deprecation warning: ship it in this release, since the format removal is two
   releases out, warning now gives downstream users two full cycles to migrate, and suppressing it
   just moves the pain into 2.16 with less runway. On the metrics review: give it to Dana, who
   covered support triage this week, sees the ticket side of the story, and presents Tuesday at
   14:00 with the rollup dashboard, the canary timeline, and the support ticket delta attached.

 ❯ All sensible. Lock it in, and send me the final checklist at 08:00 tomorrow.

 ● Locked. Final checklist lands at 08:00 with the rc4 suite result, the canary error budget number,
   the rollback rehearsal verdict, and the known-issues publication state, each marked true or
   pending. One watch item for tomorrow: Priya's sync fix review is the only thing standing between
   us and a quiet freeze, and it closes tonight unless the reviewer raises the conflict-copy edge
   case again.

Today

 ❯ ping

HH:MM  ✓ done in <n>s                    Ctrl+T Steps

 ● new reply while you read
```

- Expected: `Esc` leaves the composer. A composer that holds the keys gives `End` to the caret first, which is why `Esc` comes before it; no key legend row draws on the page, so the mode shows in what `End` does rather than in a footer chip.
- Expected: the jump marker leaves, because the scroll is zero again. The window ends on the reply's own last text row, with the earlier marker on the window's first row.
- Expected: both new turns draw an empty head row, because no message on the page comes from a bot other than the shown one, and open on their marks, ` ❯ ping` over the operator's line and ` ● new reply while you read` over the reply. No clock time draws on any message row. The newest run draws its own row between them, `HH:MM  ✓ done in <n>s` with `Ctrl+T Steps` at its right end.
- Expected: the marker is a button as well as a label, so a click anywhere on it lands here too. It sets the scroll to zero exactly as `End` does, which is the path a mouse-first operator uses.
- Expected: the reply's rows are its empty head row and its mark row ` ● new reply while you read` with the words the send landed, the newest run keeps its row and the blank rows around it above, and the operator's turn with its empty head row and its mark row ` ❯ ping` stands above that, so the window shows the newest exchange whole.
- Expected: the earlier marker reads `  ↑ 228 lines above · PgUp · Three open questions before tomorrow: do we hold the collaborative-edi…`, eight more than at open and the same operator line. The two new turns, their run row and the day line `Today` stand above the window, and those eight lines are what the count grew by. The window still ends on the newest text row, so its first drawn line is now `the full team is not online, and Monday's hundred percent push is the right moment for a bigger`, inside the `My recommendations` reply.
- Expected: the follow is proven by the state it leaves, not by a new message. The scroll is zero, so the window carries the newest line and the next message to land will draw in view rather than below the window.

### Turn 5 -- the wheel scrolls the transcript one line and offers the jump

- Action: with the pointer over the transcript, roll the wheel one notch up.

```text
  ↑ 229 lines above · PgUp · Three open questions before tomorrow: do we hold the collaborative-edi…

   step. On the deprecation warning: ship it in this release, since the format removal is two
   releases out, warning now gives downstream users two full cycles to migrate, and suppressing it
   just moves the pain into 2.16 with less runway. On the metrics review: give it to Dana, who
   covered support triage this week, sees the ticket side of the story, and presents Tuesday at
   14:00 with the rollup dashboard, the canary timeline, and the support ticket delta attached.

 ❯ All sensible. Lock it in, and send me the final checklist at 08:00 tomorrow.

 ● Locked. Final checklist lands at 08:00 with the rc4 suite result, the canary error budget number,
   the rollback rehearsal verdict, and the known-issues publication state, each marked true or
   pending. One watch item for tomorrow: Priya's sync fix review is the only thing standing between
   us and a quiet freeze, and it closes tonight unless the reviewer raises the conflict-copy edge
   case again.

Today

 ❯ ping

HH:MM  ✓ done in <n>s                    Ctrl+T Steps


  ↓ Jump to bottom · End
```

- Expected: one notch scrolls one line. The reply's empty head row stays, its text row goes below the window, and the jump marker takes the last row with a blank row above it. The window is scrolled now, so it fills all 24 rows: the earlier marker, a blank, 20 lines of the conversation, then the blank and the jump marker.
- Expected: the first conversation row is `   step. On the deprecation warning: ship it in this release, since the format removal is two`, drawn in the reply's column, because a scrolled window is cut by line. The count above reads `229`: the window at rest drew 22 lines from line 228, and this window draws 20 lines that end one line short of the transcript's end.
- Expected: the jump marker names no count here, `  ↓ Jump to bottom · End`. Its count names the messages whose first line is still below the window, and this scroll hid only the reply's text row. A notch further up takes the reply's first line under the window too, and the marker reads `1 newer message`.
- Expected: the wheel acts on the open tab rather than on the cell under the pointer, and it scrolls the transcript even while a draft is typed.

- Action: roll the wheel one notch down.

```text
 ● new reply while you read
```

- Expected: the notch down puts the reply's text row back and the jump marker goes, because the window is at its bottom. The frame is the one `End` drew in Turn 4: `  ↑ 228 lines above · PgUp · Three open questions before tomorrow: do we hold the collaborative-edi…` and the same lines under it, ending on the reply's mark row ` ● new reply while you read`.
- Expected: nothing was sent, because a wheel step is not `Enter`.
- Expected: press `Ctrl+D` once to read the exit hint `Second Ctrl+D quits`, then press `Ctrl+D` again inside its two second window to leave the screen for the shell read in the block.

### Expected

- `  ↑ 220 lines above · PgUp · Good. Prep the handoff notes for whoever is on call during the rollout…` on the window's first row at open, then a blank row and twenty-two lines of the conversation, cut by line so the first conversation row is the last line of the handoff reply.
- `Esc` leaving the composer, and two `PgUp` presses lowering the count above from `220` to `201` and then to `182`, each page ending on the first line the window drew before the key.
- `  ↓ M newer messages · Jump to bottom · End` on the window's last row with a blank row above it once the window is scrolled, counting `4` and then `6` newer messages, and no jump row while the window sits at its bottom.
- A scrolled window filling all 24 rows, cut by line, so its first conversation row may be the middle of a message or the blank between two turns.
- `✓ pb-chat done` on the first footer line once the reply lands, and no notice row above the composer at any point.
- The window still on the older turns it was reading across the landing, the count above still at `182` and the jump marker counting `7` once the sent line's own turn is read and `8` once the reply lands.
- `Esc` and `End` putting the jump marker away, the reply's own last text row ending the window, and the earlier marker reading `228 lines above` again.
- The mark row ` ❯ ping`, the newest run row `HH:MM  ✓ done in <n>s` with `Ctrl+T Steps` at its right end and the mark row ` ● new reply while you read` under empty head rows as the newest exchange.
- `  ↓ Jump to bottom · End` with no count and `  ↑ 229 lines above · PgUp · Three open questions before tomorrow: do we hold the collaborative-edi…` after one wheel notch up, and the `End` frame again after one notch down.
- `exit=0` and a transcript read of 42 messages whose last two are a `human` `ping` and a `bot` `new reply while you read`, with the file's own line count reading 42.
- The focused chat test prints `test composer_page_keys_scroll_and_keep_the_draft ... ok`, one passed test and `exit=0`. While typing, `PgUp` scrolls the transcript up and `PgDn` returns toward its newest line while preserving the draft and caret.

### Evidence

Copy the whole frame at six decisive moments: at open, where the earlier marker counts the lines above the window. After each `PgUp` press, where the count above has fallen and the jump marker stands on the last row under a blank. On the poll that lands while the send is out, where the window is still off the bottom. After the reply lands, where the window still draws the older turns and the jump marker counts `8`. After `Esc` and `End`, where the newest exchange is whole and no jump row stands. And after one wheel notch up, where the jump marker names `Jump to bottom` and `End` with no count. Keep the build's `exit=0`, the seed line, the transcript read with its count and its last two messages, and the file's line count. Note the count above at each frame: `220`, `201`, `182`, still `182` while the send is out and after the reply, `228` after `End` and `229` after one notch. Note the first conversation row after each `PgUp` press: `   watch list through Friday. Second, the nightly surfaced a deprecation warning from the legacy` after the first, and `   starts with rc4 tonight. Canary error budget under half a percent for twenty-four hours: pending,` after the second. Note the jump marker's count after the poll that brings the sent line's own turn in is `7`, and `8` after the reply lands. Note that no head row draws a name whatever name a message's `"by"` key records, because every head row draws empty on this page.

### Pass / Fail

- **Pass**: the window opens on the newest turns under the earlier marker. `PgUp` scrolls it off the bottom a page at a time and each page ends on the first line the window drew before the key. The jump marker shows its count. A reply landing while the window is scrolled keeps it off the reply and preserves the jump marker. `End` returns the window to the newest reply and ends it on that reply's own last text row with the earlier marker on its first row. The jump marker disappears. The wheel scrolls one line and offers the jump without a count. The focused typing test passes and the transcript read prints `exit=0` with 42 messages in order.
- **Fail**: the window opens anywhere but the newest turn, either marker is missing or names the other end, a `PgUp` leaves a line drawn on neither page, the window moves onto the reply when it lands, `End` leaves the window scrolled, the window ends on a blank row rather than the reply's own last text row, a wheel notch moves more than one line or moves nothing, a scrolled window leaves a row blank among its lines, the earlier marker's count is not the display lines above the window's first drawn line, the focused typing test fails or the transcript read holds another count or order.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Read `.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md` before running any turn.
2. The transcript read holds no messages: the status read has not landed or it failed. Read the footer line, then run `pbots chat pb-chat --list --json` and `pbots chat pb-chat --transcript --json` in the shell.
3. The transcript is one turn long and no marker stands: the seed wrote to another identity, or the screen read another conversation. Compare the seed path with the `"identity"` value in `$W/checkout/bots/config.json` and with the file the read names.
4. The earlier marker names another operator line: it names the newest operator line among the messages wholly above the window, so a message the window cuts in half names nothing. Read `chat_line` in `src/screens/bot_page.rs` and `scrolled_window` in `src/layout/chat.rs`.
5. The window jumps to the reply when it lands: the scrolled keep runs only when the scroll is above zero and the read succeeded. Read `on_fetched` and `hold_page` in `src/update/reads.rs`.
6. No jump marker while the window is scrolled: the marker is drawn only for a scroll above zero, so read `chat_view.scroll_from_bottom` after the key and confirm `PgUp` moved it in `scroll_page` in `src/update/chat.rs`.
7. `End` only moves the caret: the composer holds the keys, and the typing row binds `End` to the line's end before the transcript's. Press `Esc` first, then `End`.
8. One wheel notch moves a page: the transcript's wheel row adds one line per report, so a gesture that sends many reports moves many lines. Roll one detent at a time and read the marker after each.
9. The wheel moves nothing: the mouse is not captured for this launch, or a detail, prompt or menu is open. Read the `Mouse` section of help, and press `Esc` to close what holds the keys.
10. The reply never lands and the footer line keeps its working state: the stand-in never printed. Run `cat "$W/reply.md"` and confirm `$W/bin/codex` is the first executor on PATH.
11. The transcript read prints 41 messages: only the sent line landed. Read `$W/reply.md` and the send's own stderr before reading the scroll turns as failures.
12. The count above differs from the `220`, `201` and `182` this scenario names, or from `228` and `229` later: the count is the display lines above the window's first drawn line, so it moves whenever the window's rows move, the terminal is resized, or a line above changes height. A send that starts or ends while the window is scrolled does not move it, because the window keeps the lines it drew. Compare the two frames and read `chat_window` in `src/layout/chat.rs`.
13. The row under the earlier marker is the middle of a message with no head line of its own: that is the scrolled cut, which counts lines rather than turns, so a press or a notch that lands inside a message leaves that message's start above the window. Read `scrolled_window` in `src/layout/chat.rs`.
14. The newest bot message reads `failed: stopped-by-operator` and the transcript holds no `new reply while you read`: `Ctrl+C` and then `Enter` were pressed while the send was out, which stops the run. Remove the world, run the block again and leave `Ctrl+C` alone until the reply lands.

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
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | Assembles the chat page, draws the window with its blank rows above its lines, names the operator line the earlier marker carries, and maps a click on a marker to the end it names |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs` | Draws a turn's head row, empty while the band and the mark name the speaker, and the text rows under it |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs` | Draws the working line's stepping star, its working word, its elapsed time in brackets and its `Ctrl+T Steps` key |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/rule.rs` | Draws the composer's rules and cuts a caption longer than the pane with `…` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | Draws the hint the composer shows at rest and while typing |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs` | Binds `PgUp`, `PgDn`, `Home` and `End` on the bot page, and `Esc Read`, `Ctrl+C Stop` and `Enter Send` in the composer |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat.rs` | `tx_26_a_scrolled_transcript_offers_jump_to_bottom` pins the marker above the composer, the click's jump, `End`'s jump and `End`'s caret-first order while typing; `tx_26_every_wheel_notch_moves_the_transcript_one_line` pins that every notch fills the window with one more line and never raises the earlier count or drops it by more than one message; `tx_26_a_wheel_step_scrolls_the_transcript_one_step` pins one line per notch; `tx_22_the_earlier_marker_names_the_operator_line_above_the_window` pins the operator line the earlier marker names, `tx_26_page_up_and_down_leave_no_line_undrawn` pins that every page ends on a line the window before it drew, so no line falls between two pages, and `tx_26_the_first_up_on_a_tall_reply_stays_on_the_lines_in_view` pins that the first `Up` on a reply taller than the window stays on the lines in view |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/fixtures/conversations/long-wrapped.json` | The forty-message conversation the block seeds and dates, long enough to overflow the transcript window |
| `.skilled/bin/bots.cjs` | `transcriptVerb` prints the stored messages verbatim, which is how the final read counts them |


---

## 5. SOURCE METADATA

- Group: Conversations
- Playbook ID: BOT-085
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `conversations/chat-scroll-and-jump-to-bottom.md`
