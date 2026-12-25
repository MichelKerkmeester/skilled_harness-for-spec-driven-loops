---
title: "BOT-079 -- A long markdown reply draws its blocks, scrolls and rewraps"
description: "This scenario proves that one chat send answered with a long markdown document draws its heading, nested bullets, ordered items, task ticks and fenced code as structure rather than as markers, that the 120-column window ends its talk on the reply's newest row with spare blank rows under it, that at 80 columns by 24 rows the reply is taller than the window and the window at rest draws its newest rows under a marker that counts the lines it leaves above, with a spare blank row above the marker and one blank row under it, that `Up` moves it one line each press and `PgUp` thirteen, the first `Up` dropping the spare row and giving its last row to the jump marker and the second bringing the count from 14 to 13, over a window cut by line, that one `PgUp` then reaches the transcript's top over three blank rows, with `↓ Jump to bottom · End` naming the other end and `End` returning it, that `Ctrl+F` opens the transcript search over that reply, counts the one row holding `runbook` and jumps the window to it from the lines the earlier marker names, the searched row and the `↓ Jump to bottom · End` marker standing over the reply's last rows, that `Esc` puts the window back at rest, and that a narrower terminal rewraps the reply with the bullet hangs kept."
version: 1.0.17.0
---

# BOT-079 -- A long markdown reply draws its blocks, scrolls and rewraps

This document is the execution contract for `BOT-079`. It names the keys, the rows and the reply it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary, makes a throwaway world holding one chat bot, and writes the stand-in executor's answer from the crate's `markdown-every-block` fixture, so the next send is answered with that file's second bot message: `### Worker Queue Rollout`, one paragraph, three bullets with one nested under the first, three ordered items, a three-item task list and one fenced `bash` block. The operator opens the screen at 120 columns by 44 rows, types `how is the rollout tracked?` and presses `Enter`. The reply lands and draws as structure: the heading without its hashes, the sheet's `◦` in place of every bullet, its `✓` and `○` in place of the task boxes, the ordered rows keeping their own numbers, and the fenced line as one code row with no fence of its own. The operator resizes the terminal to 80 columns by 24 rows, where the 29-line transcript is taller than the 18-row window, so the window draws the reply's newest rows under a marker that counts the 14 lines it leaves above, with a spare blank row above the marker and one blank row under it. Two `Up` presses then move the window: the first drops the spare row and gives its last row to the jump marker while the count stays 14, and the second brings the count to 13 and an earlier blank row to the top. One `PgUp` moves the text thirteen lines to the transcript's top, over the three blank rows above its day line, and the next two presses leave the same frame. `End` returns it to the window it stood in before the scroll. `Ctrl+F` then opens the transcript search over that reply, the word `runbook` typed into it counts one match, and `Enter` jumps the window to the row that holds it, which the window at rest drew near its own last rows. `Esc` puts the window back at rest, and one more resize to 60 columns by 24 rows rewraps the reply so every wrapped row hangs under the item it belongs to.

### Why This Matters

A reply that arrives with its `###`, `-` and backticks still in the cells cannot be read at the pace it was written, and a reply that arrives as one long row makes the operator do the wrapping. Markdown drawn as structure is the difference between an answer an operator can scan for the one row they need and one they have to decode, and the wrap is what keeps that structure at the width the operator actually has. The two end markers are the only way to tell which end of a long answer is on screen: without the `↑ N lines above · PgUp` and `↓ Jump to bottom · End` labels the window looks complete while it hides a turn, the count of lines above the window is the one fact that says a reply runs on past its top, and `End` is the one key that puts the window back at its bottom. A bullet whose continuation falls to the pane's left edge comes apart on the screen at exactly the width where structure matters most. The row an operator wants is often one of the lines a tall reply hides, so the search matters for the reason the marker does: it is the difference between reading the answer and hunting it.

---

## 2. SCENARIO CONTRACT

- Objective: Prove a long markdown reply draws as headings, nested bullets, ordered items, task ticks and code, that at 120 columns by 44 rows the conversation takes 29 of the 38 window rows and the reply's newest row ends the talk, and that at 80 columns by 24 rows the window counts the lines it leaves above, that `Up` steps it one line and `PgUp` thirteen, that `End` returns it, with the end markers, that `Ctrl+F` searches the reply and its jump draws the row in a scrolled window whose first row names the lines above, and that a narrower terminal rewraps it with the hangs kept.
- Real user request: `Ask my bot how the rollout is tracked, then let me read its long answer scrolled and rewrapped.`
- Prompt: `Ask my bot how the rollout is tracked, then let me read its long answer scrolled and rewrapped.`
- Expected execution process: build the binary, make the world with one chat bot, write the fixture's second bot message into the stand-in's reply file, open the screen at 120 columns by 44 rows, type `how is the rollout tracked?` and press `Enter`, read the landed reply, resize to 80 columns by 24 rows, scroll with `Up` and `PgUp`, return with `End`, search the reply with `Ctrl+F` for `runbook` and `Enter` and close the search with `Esc`, resize to 60 columns by 24 rows, leave with `Ctrl+D` twice, then read the transcript as JSON.
- Expected signals: the transcript opens on the first row of the terminal, the same while the send is out and after the reply lands, with the working line ` ✻ Working… (0s)` drawn above the composer's rule, one blank row above it and one blank row below it at this height of 44 rows, while the send is out. The sent row carries the quiet mark `sending…` at its right end. The operator's turn drawn under the day line `Today`, as the row ` ❯ how is the rollout tracked?` that opens on the prompt mark. The reply's heading `Worker Queue Rollout` on the row that opens on the round reply mark `●`, with no hash, its bullets on `◦` with the nested one two cells further in, its ordered rows `   1.`, `   2.` and `   3.`, its task rows `   ✓ Shadow mode enabled in staging` and `   ○ Production canary tenants selected`, the code row `   node scripts/queue/drain.js --tenant canary --dry-run`, and the reply's last code row as the newest row at 120 columns by 44 rows, with nine spare blank rows under it inside the window and one blank row between the window and the composer's top rule. No notice row above the composer's rule, with `✓ pb-chat done` at the left end of the first footer line. The 80-column window at rest has a spare blank row on its first row, then `  ↑ 14 lines above · PgUp · how is the rollout tracked?` on its second row, one blank row under it, and the reply's own last row `   node scripts/queue/drain.js --tenant canary --dry-run` as its last, with no jump marker. After one `Up` the marker stands on the first row at `  ↑ 14 lines above · PgUp · how is the rollout tracked?`, the reply's last row has left the window, and the window's last row is `  ↓ Jump to bottom · End` with a blank row above it and fourteen conversation rows between the markers. After a second `Up` the count reads `13` and one earlier blank row stands at the window's top. One `PgUp` moves the text thirteen lines to the transcript's top, where three blank rows open the window, the day line `Today` stands on the fourth, the operator's turn draws on the sixth row and the reply's heading on the eighth, and the last row is `  ↓ Jump to bottom · End`. Two more `PgUp` presses draw the same frame. The rest frame is back after `End`, ending on `   node scripts/queue/drain.js --tenant canary --dry-run`, the search line `  search: runbook · 1 match · Enter jump · Esc close` while the word is typed and `  search: runbook · 1 of 1 · n N match · Esc end search` after `Enter`, the row `   The drain command the runbook ships is the one to use:` drawn in the window after the jump with `  ↓ Jump to bottom · End` on the window's last row, a blank row above it and no count of hidden lines under it, and the Turn 4 frame back at rest after `Esc`, ending on `   node scripts/queue/drain.js --tenant canary --dry-run`. No key legend row draws on the page. Its two footer lines name the place and the shown bot's last run. The wrapped rows `   The rollout runs in three passes, and each pass owns its`, `   own gate:`, `     ◦ Compare queue depth against the legacy worker every`, `       hour`, `   ◦ Full cutover flips the default once canaries hold for` and `     48h` at 60 columns. `exit=0` and a transcript of two messages whose roles are `human` then `bot`.
- Desired user-visible outcome: the operator reads a long answer as the document it was written as, knows how many lines a taller transcript leaves above the window, gets back to the window's bottom with one key, reaches the transcript's top with the key its first row names, and keeps the structure when the terminal narrows.
- Pass/fail: PASS if the reply draws its blocks as structure with the newest row last at 120 columns by 44 rows, the earlier marker stands on the 80-column window's second row at rest with a spare blank row above it and one blank row under it, the count falls from `14` to `13` on the second `Up`, one `PgUp` reaches the transcript's top over three blank rows where no earlier marker draws, the window at rest ends on the reply's own last row, the search counts the one row holding `runbook` and its jump draws that row in a window whose last row is the jump marker, `Esc` returns the window to rest on the reply's last row, the jump marker leaves after `End` and the window stands pinned at its bottom, the reply rewraps with every hang kept at 60 columns, and the read after exit holds two messages in order. FAIL if a marker character reaches a row, a task box keeps its `[x]` or `[ ]`, a continuation loses its hang, the newest row is not drawn when the reply lands at 120 columns by 44 rows, a marker is missing or names another end, the earlier marker's count or the line it names is wrong, two blank rows stand under the marker, a scrolled window leaves a row empty for a whole message, the first `Up` raises the count above `14` or the second does not bring it to `13`, `PgUp` fails to reach the transcript's top in one press from the second `Up`, `End` leaves the window scrolled, the searched row is not drawn after the search's `Enter` or no jump marker stands under it, a notice row appears for the send's audit line, or the read holds another count or order.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Ask my bot how the rollout is tracked, then let me read its long answer scrolled and rewrapped.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **Executor stand-in.** `pui` and `pbots` put `$W/bin` and the shipped test executor first on `PATH`, so `runtime: {kind: cli-codex}` resolves to the script the world writes at `$W/bin/codex`, which prints `$W/reply.md` and never calls a model. Every send is answered with the whole fixture reply, so the answer is the same on every run and no turn waits on a model.

> **The size matters.** Open the screen at 120 columns by 44 rows: the whole exchange is 29 transcript rows and the window holds 38 rows, so the conversation starts on the top row and keeps nine blank rows under its last row. Resize to 80 columns by 24 rows for the scroll turns, because the window needs to be shorter than the transcript for a scroll to have anywhere to go, and at that height the transcript is taller than the window, so the window draws its newest rows and counts the ones it leaves above. The body holds all 24 rows of the terminal. The framed composer block takes the input row, two rule rows and the two footer rows that ride with it, and one blank row stands above its top rule from 24 rows on. The window is 18 rows. A scrolled window gives four of those rows to its markers and the blanks beside them, which leaves fourteen lines between the markers, and a page moves thirteen. A window at rest whose cut lands on an empty row puts a spare blank row above the marker and exactly one blank row under it. Then resize to 60 columns by 24 rows for the wrap turn, because the narrower 57-cell text column makes the reply's wider rows wrap and proves the hangs the wrap keeps. The bots list opens as a layer over the whole terminal at every width, so the page keeps its full width and no column beside it narrows the rows.

> **A send is fast.** The stand-in answers in well under a second, so the working line is drawn for a frame at most and a slow eye may never catch it. The reply, the markers, the wrap and the read are the pass; the working line is read from the frame that catches it.

> **The send's audit line stays off the row.** A send that exits 0 still writes the executor audit line to its own stderr, because the child's stdout is not echoed: `[executor-audit] child stdout 818 bytes, not echoed`, where 818 is this reply's own byte count. The screen drops that line before it reads the stderr, because it is a diagnostic of a send that went through, so no notice row stands above the blank row over the composer's top rule and the first footer line reads `✓ pb-chat done` at its left end for the five seconds after the reply lands. A notice row here would be the failure: it would put an audit line in the failure ink.

### Commands

Run from the repository root in a POSIX shell. One block, four steps: the block builds the binary and the world once, writes the stand-in and its reply, opens the screen, and reads the transcript once the screen has exited. The second block removes the world.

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
# 2. Write the long markdown reply the stand-in answers with, and the stand-in itself.
"$NODE" -e 'const t=JSON.parse(require("fs").readFileSync(process.argv[1]));const b=t.messages.filter(m=>m.role==="bot");process.stdout.write(b[1].text)' "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/fixtures/conversations/markdown-every-block.json" > "$W/reply.md"
printf '#!/bin/sh\nif [ "$1" = "--version" ]; then echo "codex-cli 0.0.0-standin"; exit 0; fi\ncat >/dev/null\ncat "%s/reply.md"\n' "$W" > "$W/bin/codex" && chmod +x "$W/bin/codex"
# 3. Open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
pui
# 4. Read what the scenario changed: the two messages the send appended.
pbots chat pb-chat --transcript --json; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- the question is typed and the long reply lands

- Keys: type `how is the rollout tracked?`, then press `Enter` once, then wait for the reply.
- Expected: while typing, the composer draws the draft as it was typed, `❯ how is the rollout tracked?`, between its two grey rules.
- Expected: while the send is out, the working line stands above the composer's rule with one blank row above it and one blank row below it at this height of 44 rows, its star one of `✻ ✽ ✶ ✢` and its time in brackets counting whole seconds since the send. The operator's turn stands at once as the row ` ❯ how is the rollout tracked?` with the quiet mark `sending…` at its right end, before the bot's file holds the message.

```text
 ❯ how is the rollout tracked?

 ✻ Working… (0s)
```

- Expected: when the reply lands, the transcript opens on the blank line the page starts with, the day line `Today` under it, and the operator's turn draws under its own blank, opening on the prompt mark as ` ❯ how is the rollout tracked?`. The reply's heading draws without the `###` it was written with, on the row that opens on the round reply mark `●`, in the column the operator's words start in.

```text

Today

 ❯ how is the rollout tracked?

 ● Worker Queue Rollout

   The rollout runs in three passes, and each pass owns its own gate:

   ◦ Shadow traffic mirrors real jobs with no side effects
     ◦ Compare queue depth against the legacy worker every hour
   ◦ Canary tenants get the new queue behind WORKER_QUEUE_V2
   ◦ Full cutover flips the default once canaries hold for 48h
```

- Expected: no row of a turn carries its clock time or names its speaker, because the mark names the speaker and no head row carries a clock: the day line draws the day's name alone and the clock stands on the run row only. The operator's turn opens on the prompt mark `❯` and a plain reply on the round reply mark `●`, a blank on each side of the mark, so the words of both turns start in the same column and every wrapped row hangs under them.
- Expected: the inline code `WORKER_QUEUE_V2` draws in the code look with no backticks around it, and the nested bullet's `◦` stands two cells further in than its parent's, its text under the parent's text.
- Expected: the ordered rows keep their own `1.`, `2.` and `3.` in the mark's column, and each task row draws the sheet's `✓` for a checked box and its `○` for an empty one in the mark's own cell, so no `[x]`, no `[ ]` and no `◦` reaches a task row.

```text
   ✓ Shadow mode enabled in staging
   ✓ Latency report reviewed by the platform team
   ○ Production canary tenants selected
```

- Expected: the fenced block draws one code row per line of the block, with no fence row of its own and no `bash` tag.

```text
   The drain command the runbook ships is the one to use:

   node scripts/queue/drain.js --tenant canary --dry-run
```

- Expected: the reply's last code row is the transcript's newest row. The window holds 38 rows at this height and the conversation takes 29, so the window starts on the page's first blank row and keeps nine spare blank rows under the reply. No row of this reply is wider than the 100-cell text column at 120 columns, so nothing wraps here. Turn 6 proves the wrap at a narrower width.
- Expected: no notice row stands above the blank row over the composer's top rule, because the send's only stderr line is the executor audit note and the screen drops it, the composer's own row reads `❯ Message pb-chat` again because the draft was sent, and the first footer line reads `✓ pb-chat done` at its left end for five seconds after the reply lands.

### Turn 2 -- the terminal narrows to 80 columns and the window counts the lines above it

- Keys: resize the terminal window to 80 columns by 24 rows. No key is pressed.
- Expected: the transcript is now taller than the window, so the window draws the reply's newest rows and counts the display lines it leaves above it. Fourteen lines stand above the first line the window draws, so the row reads `  ↑ 14 lines above · PgUp · how is the rollout tracked?`. It names the newest operator line above the window after that count, which is the question whole at this width.
- Expected: the window at rest opens with one spare blank row above the marker and exactly one blank row under it. Its first conversation row is a blank row the reply carries above `The steps the on-call owns, in order:`, and no row of this exchange is wider than the 77-cell text column at 80 columns, so nothing wraps here.
- Expected: no jump marker stands yet, because the window is at its bottom and the scroll is zero, and no count of hidden lines stands under it either, because the window at rest runs to the transcript's end. Its last row is the reply's own last row, `   node scripts/queue/drain.js --tenant canary --dry-run`.

```text

  ↑ 14 lines above · PgUp · how is the rollout tracked?

   The steps the on-call owns, in order:

   1. Watch the shadow-diff dashboard during peak hours
   2. Promote two canary tenants and confirm job latency
   3. Announce the cutover window in the ops channel

   Checklist for this week:

   ✓ Shadow mode enabled in staging
   ✓ Latency report reviewed by the platform team
   ○ Production canary tenants selected

   The drain command the runbook ships is the one to use:

   node scripts/queue/drain.js --tenant canary --dry-run
```

### Turn 3 -- Up and PgUp scroll the window and add the jump marker

- Keys: press `Esc`, then `Up` twice, then `PgUp` three times.
- Expected: `Esc` leaves the composer with no draft waiting to be sent, which the `Up` presses below prove by scrolling the transcript rather than walking the draft's history. No key legend row draws on a conversation page, so no footer line names the mode or its keys.
- Expected: the first `Up` turns the window at rest into a scrolled one. The spare blank row above the marker leaves, so the marker moves to the window's first row and keeps its count `14`, the blank conversation row above `The steps the on-call owns, in order:` stays the first conversation row now on the row under the marker's blank, the reply's last code row leaves the window, and the window's last row becomes `  ↓ Jump to bottom · End` with a blank row above it, because the marker is the button that returns to the newest row and it says so. The second `Up` moves the text one line more, so the count falls to `13` and one earlier blank row stands at the window's top.
- Expected: the window is scrolled and taller than three rows, so it is cut by line rather than at the start of a turn. Its two marker rows and the blank above the jump marker are the window's own, and its fourteen middle rows hold fourteen consecutive transcript lines, so no row is left empty to hold a whole message back. After the second `Up` that run opens on the blank line the reply carries above `   The steps the on-call owns, in order:`, which no turn opens on, because the window is cut by line rather than at the start of a turn.

```text
  ↑ 14 lines above · PgUp · how is the rollout tracked?

   The steps the on-call owns, in order:

   1. Watch the shadow-diff dashboard during peak hours
   2. Promote two canary tenants and confirm job latency
   3. Announce the cutover window in the ops channel

   Checklist for this week:

   ✓ Shadow mode enabled in staging
   ✓ Latency report reviewed by the platform team
   ○ Production canary tenants selected

   The drain command the runbook ships is the one to use:


  ↓ Jump to bottom · End
```

- Expected: the earlier marker counts the display lines above the window's first line, so it reads `14` after the first `Up` and `13` after the second. It names the question whole at this width.
- Expected: the jump marker stands on the window's last row, and its count of newer messages is zero, so it drops the count and names the key alone. After the first `Up` the two rows above it are blank: the reply's own trailing blank row and the window's blank above the jump marker. The row above them is `   The drain command the runbook ships is the one to use:`, so the reply's own last code row has left the window.

```text
   The drain command the runbook ships is the one to use:


  ↓ Jump to bottom · End
```

- Expected: each `PgUp` moves the text thirteen lines at this window. From the second `Up`'s scroll, the first `PgUp` brings the transcript's first line to the window's top, and the second and third leave the same frame. The window then opens on three blank rows, the row the earlier marker would take and never fills at the top of the transcript, the blank the window keeps under it, and the blank line the page starts with. The day line `Today` draws on the fourth, the operator's turn opens on the sixth row as ` ❯ how is the rollout tracked?` and the reply's heading draws on the eighth as ` ● Worker Queue Rollout`. Nothing above the window means no earlier marker at all, so no count and no question stand on its first row, and a click on that blank row does nothing. The frame below opens on those blank rows and the day line.

```text



Today

 ❯ how is the rollout tracked?

 ● Worker Queue Rollout
```

### Turn 4 -- End returns the window to its bottom

- Keys: press `End`.
- Expected: the jump marker leaves the window, because `End` puts the scroll back to zero, and the window stands where it stood before the scroll: the spare blank row above the marker, the earlier marker counting `14` lines above it, one blank row under it, and the reply's newest rows, with the reply's own last row on the window's last row because the window at rest ends on the transcript's end.

```text

  ↑ 14 lines above · PgUp · how is the rollout tracked?

   The steps the on-call owns, in order:

   1. Watch the shadow-diff dashboard during peak hours
   2. Promote two canary tenants and confirm job latency
   3. Announce the cutover window in the ops channel

   Checklist for this week:

   ✓ Shadow mode enabled in staging
   ✓ Latency report reviewed by the platform team
   ○ Production canary tenants selected

   The drain command the runbook ships is the one to use:

   node scripts/queue/drain.js --tenant canary --dry-run
```

- Expected: the key acts on the transcript and not on the draft, because the composer was left in Turn 3. A press of `End` while the composer holds the keys ends the draft line first, and jumps only when the caret already stands at the line's end.

### Turn 5 -- Ctrl+F finds a row of the reply and the jump draws it under the markers

- Keys: press `Ctrl+F`, type `runbook`, press `Enter` once, then press `Esc`.
- Expected: `Ctrl+F` opens the transcript search on the bot page from either place the key table binds it, the chat at rest and the composer while it holds the keys, so the key needs no `Esc` first. The search takes the last body row above the blank row that parts the body from the composer's top rule, and the window loses its spare blank row above the marker while the search is open, so the marker stands on the window's first row with `  ↑ 14 lines above · PgUp · how is the rollout tracked?`, one blank row under it, and the reply's own last row under it.
- Expected: the search line names the text typed, the count of the rows that hold it and the two keys the search takes. With `runbook` typed it reads `  search: runbook · 1 match · Enter jump · Esc close`, in two leading spaces and the hint role. The count is `1 match` because the word stands on one drawn row of the reply, and it is counted on every keystroke, before any jump (`chat_search_line` and `transcript_matches` in `src/layout/chat.rs`).

```text
  search: runbook · 1 match · Enter jump · Esc close
```

- Expected: `Enter` jumps to the newest match, the last one in reading order, and the search line turns to its stepped form, which names the match's place from the newest one and the two keys that step through the rest. One match reads `1 of 1`.

```text
  search: runbook · 1 of 1 · n N match · Esc end search
```

- Expected: the stepped form fits whole at this width and names the keys it takes.
- Expected: the jump draws the row the word stands on, `   The drain command the runbook ships is the one to use:`, which fits on one row at this width and which the window at rest drew near its own bottom. The scroll it takes is the one that puts that row inside the window, so the row stands in the window after `Enter`, and the word takes the selected-row role in it, because the screen patches every cell that draws the search text once the query is not empty.

```text
   The drain command the runbook ships is the one to use:
```

- Expected: the window that carries it is a scrolled one, so it is cut by line rather than at the start of a turn. Its last row is `  ↓ Jump to bottom · End` with a blank row above it, no count of hidden lines stands anywhere in it, and its first row reads `  ↑ 15 lines above · PgUp · how is the rollout tracked?`, because fifteen lines stand above the window's first line and the operator's question is the newest one among them, whole at this width.

```text
  ↓ Jump to bottom · End
```

- Expected: the search keeps its two key names on its own search line, because no key legend row draws on the page for it to share.
- Expected: `Esc` closes the search with the scroll put back to the value it held when the search opened, which is the rest Turn 4 left, so the search line leaves the frame and the window is the Turn 4 frame again, ending on `   node scripts/queue/drain.js --tenant canary --dry-run`.

### Turn 6 -- the terminal narrows to 60 columns and the reply rewraps

- Keys: resize the terminal window to 60 columns by 24 rows. No key is pressed.
- Expected: the pane is 60 cells wide at this size and its text column narrows to 57 cells, so the rows wider than that wrap, and every wrapped row keeps the reply's columns: a paragraph and an ordered item's continuation start in the speaker's column, a top-level bullet's continuation two cells in from its mark, and the nested bullet's two cells in from its own, so no continuation falls back to the pane's left edge.

```text
   The rollout runs in three passes, and each pass owns its
   own gate:
```

```text
     ◦ Compare queue depth against the legacy worker every
       hour
```

```text
   ◦ Full cutover flips the default once canaries hold for
     48h
```

- Expected: the inline code `WORKER_QUEUE_V2` stays on its bullet row in the code look with no backticks, so the marker the reply was written with never reaches a cell.

### Expected

- The transcript on the first row, the same while the send is out and after the reply lands, with the working line ` ✻ Working… (0s)` above the composer's rule, one blank row above it and one blank row below it at 44 rows, for the frames the send is out. The sent row carries the quiet mark `sending…` at its right end.
- The operator's turn drawn under the day line `Today`, as the row ` ❯ how is the rollout tracked?` that opens on the prompt mark, then the reply's heading `Worker Queue Rollout` on the row that opens on the round reply mark `●`, with the bullets on `◦`, the nested bullet two cells further in, the ordered rows keeping their own numbers and the task rows drawn as `✓` and `○` with no `[x]` or `[ ]` in a cell.
- The code row `   node scripts/queue/drain.js --tenant canary --dry-run` with no fence row and no language tag, and the reply's last code row as the newest row of the transcript at 120 columns by 44 rows, with nine spare blank rows under it in the 38-row window.
- No notice row above the blank row over the composer's top rule, with `✓ pb-chat done` at the left end of the first footer line for its five seconds, and no key legend row on the page once the composer is left.
- A spare blank row above `  ↑ 14 lines above · PgUp · how is the rollout tracked?` on the 80-column window's second row at rest, one blank row under it, `   node scripts/queue/drain.js --tenant canary --dry-run` on its last at rest, and `  ↓ Jump to bottom · End` there from the first `Up` on, with the jump marker gone after `End` and the reply's last row back.
- A scrolled window whose fourteen middle rows hold fourteen consecutive lines of the reply cut by line, so after the first `Up` its marker stands on the first row at `  ↑ 14 lines above · PgUp · how is the rollout tracked?`, its last conversation row is `   The drain command the runbook ships is the one to use:`, and its last row is the jump marker. One earlier blank row stands on top after the second `Up` with the count at `13`, and three blank rows open the window at the transcript's top once one `PgUp` carries it there from the second `Up`, the day line `Today` on the fourth, with the operator's turn on the sixth row and no count drawn.
- The search line `  search: runbook · 1 match · Enter jump · Esc close` while the word is typed and `  search: runbook · 1 of 1 · n N match · Esc end search` after `Enter`, with the row `   The drain command the runbook ships is the one to use:` drawn in a window whose last row is `  ↓ Jump to bottom · End`, no count of hidden lines standing under it, and the Turn 4 frame back at rest after `Esc`.
- The wrapped rows `   The rollout runs in three passes, and each pass owns its` in the speaker's column, `   own gate:` in the speaker's column, `     ◦ Compare queue depth against the legacy worker every` with its mark at the speaker's column, `       hour` two cells in from its mark, `   ◦ Full cutover flips the default once canaries hold for` and `     48h` two cells in from its mark, at 60 columns.
- `exit=0` and one transcript object holding two messages whose roles are `human` then `bot`.

### Evidence

Copy the frame with the working line above the composer's rule. Copy the landed frame with the operator's turn, the heading, the nested bullet, the ordered rows and the task ticks. Copy the frame with the code row and no notice row, and note the footer line's `✓ pb-chat done`. Copy the frame at 80 columns by 24 rows with the spare blank row above the earlier marker counting fourteen lines and the reply's last row under it, the frame after the first `Up` where the marker stands on the first row at fourteen and the window ends on the jump marker, the frame after the second `Up` where the count reads thirteen and one earlier blank row stands on top, the frame after the first `PgUp` where three blank rows open the window over the day line, with the operator's turn on the sixth row and the reply's heading below it, and the frame after `End` where the jump marker is gone and the reply's last row is back. Copy the frame with the search line while `runbook` is typed, the frame after `Enter` where the searched row is drawn in a scrolled window whose last row is the jump marker, and the frame after `Esc` where the window is back at rest. Copy the frames at 60 columns by 24 rows with the wrapped paragraph, the wrapped nested bullet and the wrapped top-level bullet, and name the column each continuation starts in. Copy the whole transcript object with `exit=0` and note the clock time in the human message's `"at"`, which no row of the turn draws.

### Pass / Fail

- **Pass**: the reply draws its heading, bullets, ordered items, task ticks and code as structure with the newest row last at 120 columns by 44 rows, the task rows carry `✓` and `○` with no brackets, the earlier marker counts the display lines above the window and names `PgUp` and the question whole, the window at rest keeps a spare blank row above the marker and one blank row under it, no earlier marker draws once the scroll reaches the transcript's top, a scrolled window draws fourteen consecutive conversation lines between its markers, cut by line so a run can open on a line no turn opens on, the first `Up` drops the spare row and gives its last row to the jump marker while the count stays fourteen, the second `Up` brings the count to thirteen and an earlier blank row to the top, one `PgUp` reaches the transcript's top, the window at rest ends on the reply's own last row, the jump marker names `Jump to bottom` and `End` while the window is scrolled and leaves after `End`, the search counts the one row holding `runbook` and its jump draws that row in a window whose last row is the jump marker, `Esc` puts the window back at rest on the reply's last row, the reply rewraps at 60 columns with every hang kept, and the read after exit prints `exit=0` with two messages whose roles are `human` then `bot`.
- **Fail**: a `###`, a `-`, an `*` or a backtick reaches a cell, a task box keeps its `[x]` or `[ ]`, a bullet's continuation starts at the pane's left edge, the newest row is not drawn when the reply lands at 120 columns by 44 rows, either marker is missing or names another end, a count stands above a window with nothing above it, the earlier marker's count or the line it names is wrong, two blank rows stand under the marker, a scrolled window leaves a row empty for a whole message, the first `Up` raises the count above fourteen or the second does not bring it to thirteen, one `PgUp` does not reach the transcript's top from the second `Up`, `End` leaves the window scrolled, the searched row is not drawn after the search's `Enter` or no jump marker stands under it, a notice row appears for the send's audit line, or the read holds another count, another order or another role.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Read the crate table in the terminal UX build spec before running any turn.
2. `bots: bot-unknown: pb-chat`: the checkout does not define the bot the config read names. Read `$W/checkout/bots/pb-chat/BOT.md` and the `exit=` of the enable step.
3. The reply lands with its `###` and `-` still in the cells: the pane drew the turn's text rather than its render. Read the `md` field of the row's `TextLine` and the branch of the reply line that takes it.
4. The reply opens on `◇` rather than on its heading: the stored role word is not `bot`, so the pane draws the unknown mark this build gives that role. Read the bot message's `"role"` in the JSON read.
5. No reply lands at all: the send was refused, or the stand-in exited without printing. Read the first footer line, the composer's own row and the send's `exit=`, then `$W/reply.md`, then the world's `world: <path>` line to confirm the file the stand-in prints.
6. The earlier marker is missing at 80 columns by 24 rows: the window fits the whole conversation at that height, so the transcript is not longer than its window and no marker stands while it fits. The jump marker is missing after an `Up` for the same reason, because a window that holds the whole conversation has nowhere to scroll. Confirm the terminal is 24 rows, not a taller size the resize did not apply.
7. `Up` does not scroll the transcript: the composer still holds the keys, so the key walked the draft's history. Press `Esc` first, then `Up`.
8. The first `Up` raises the earlier count above `14`, or the second does not bring it to `13`: the window cut or the one-line step is wrong. Read `rest_lines` and `scrolled_window` in `src/layout/chat.rs`, rebuild with the block's `cargo build --release --locked` line, then press `End` and `Up` twice more and confirm the first `Up` drops the spare row with the count still `14` and the second shows `13` with the earlier blank row on top.
9. `End` only moves the caret: the composer was focused again, and `End` ends the draft line before it jumps. Leave the composer with `Esc`, then press `End`.
10. Nothing wraps at 60 columns: the terminal kept its width. Read the terminal's own width and the pane's text column, which is the pane's width less the three cells of a turn's mark and its blanks, so it is 57 cells at 60 columns and never grows past 100.
11. A bullet's continuation starts at the pane's left edge: the hang was lost in the wrap. Read the item's own column and the wrap that keeps it, and compare it against the nested bullet's seven-cell continuation (three-cell lead, two-cell indent, two cells for the glyph and its space).
12. The searched row is not drawn after `Enter`: the jump was lifted off the lines under the window at rest, so the scroll it took put the window back where the row is still hidden. Read `transcript_search_jump` in `src/update/chat.rs` and the lift `off_rest_lines` makes in the same file, rebuild with the block's `cargo build --release --locked` line, then press `Esc`, open the search again with `Ctrl+F`, type `runbook` and press `Enter` once more and confirm the row `   The drain command the runbook ships is the one to use:` stands in the window.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `conversations/chat-long-markdown-reply.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs` | The mark a turn opens on, the reply line and the turn's text, with the hang |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs` | The role each mark draws in, the sheet's list glyph that replaces every bullet, and the `✓` and `○` that replace a task box |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/text/markdown.rs` | The parse of every block kind, and the wrap that keeps an item's hang under it |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs` | The working line a run at work draws with its star and elapsed time |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/scroll_marker.rs` | The earlier, newer and below markers, their counts and the `Jump to bottom`, `End` and `PgUp` words |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | The order the pane's title, the transcript window, the notice row and the composer draw in |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | The text column, the transcript lines and the scrolled window the pane draws |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs` | The transcript search's keys, its jump from the searched row to the window, and the lift that keeps a window off the lines a turn taller than it leaves under it |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/fixtures/conversations/markdown-every-block.json` | The conversation whose second bot message is the reply the stand-in prints |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat.rs` | The crate tests for the chat screen, `tx_26_a_search_hit_under_a_tall_reply_is_drawn` among them, where a search hit under a tall reply is drawn after the jump |

The mark a turn opens on and the words after it are drawn by `bar_line` in `src/components/turn.rs` for the operator's row and by `reply_line` in the same file for a reply's row, the reply's mark is chosen by `reply_mark` in the same file, and the head row that draws empty while the band and the mark name the speaker is `head_line` in the same file. The list glyph and the task marks are drawn in `md_spans` in `src/components/markdown.rs`, and the wrap that keeps the hang is `row_lines` in `src/text/markdown.rs`. The text column and its wrap are `chat_text_budget` and `chat_turn_lines` in `src/layout/chat.rs`, the transcript lines are `chat_lines` in the same file, and the window with its end markers is `chat_window` and the cut by line a scrolled window takes is `scrolled_window` in the same file. The markers themselves are built by `earlier_line` and `earlier_line_naming` in `src/components/scroll_marker.rs`, the below marker is `below_line` and the newer marker is `newer_marker` in the same file, with the window's own count of the lines it hides in `rest_lines` in `src/layout/chat.rs`, and the working line is `line` in `src/components/working_line.rs`. The transcript search's keys are taken by `transcript_search_key` in `src/update/chat.rs`, its jump from the matched row to the window is `transcript_search_jump` and the lift of a window off the lines under it is `off_rest_lines` in the same file, with the two `Ctrl+F` bindings in `CHAT_ROWS` in `src/keys/chat.rs`, the search line's words in `chat_search_line` in `src/layout/chat.rs`, the row that line costs the window in `chat_head_rows` in the same file and the row it draws in `chat_pane` in `src/screens/bot_page.rs`.

---

## 5. SOURCE METADATA

- Group: Conversations
- Playbook ID: BOT-079
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `conversations/chat-long-markdown-reply.md`
