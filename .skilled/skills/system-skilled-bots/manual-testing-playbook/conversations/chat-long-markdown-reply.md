---
title: "BOT-079 -- A long markdown reply draws its blocks, scrolls and rewraps"
description: "This scenario proves that one chat send answered with a long markdown document draws its heading, nested bullets, ordered items, task ticks and fenced code as structure rather than as markers, that the 120-column window ends on the reply's newest row, that a reply taller than the window draws its newest rows at rest and counts the lines it leaves above on its first row, that `Up` moves it one line and `PgUp` ten, the first `Up` opening the scrolled window one line above the rows the window at rest drew and giving its last row to the jump marker, over a window cut by line, its `↑ 29 lines above · PgUp` marker counting the lines above the window and cutting the question it names into the row, the count falling ten lines a page and the marker giving way to a blank row once the window reaches the transcript's top, with `↓ Jump to bottom · End` naming the other end and `End` returning it, that `Ctrl+F` opens the transcript search over that reply, counts the one row holding `runbook` and jumps the window to it from the lines the earlier marker names, the searched row and the `↓ Jump to bottom · End` marker standing over the reply's last rows, that `Esc` puts the window back at rest, and that a narrower terminal rewraps the reply with the bullet hangs kept."
version: 1.0.16.0
---

# BOT-079 -- A long markdown reply draws its blocks, scrolls and rewraps

This document is the execution contract for `BOT-079`. It names the keys, the rows and the reply it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary, makes a throwaway world holding one chat bot, and writes the stand-in executor's answer from the crate's `markdown-every-block` fixture, so the next send is answered with that file's second bot message: `### Worker Queue Rollout`, one paragraph, three bullets with one nested under the first, three ordered items, a three-item task list and one fenced `bash` block. The operator opens the screen at 120 columns by 44 rows, types `how is the rollout tracked?` and presses `Enter`. The reply lands and draws as structure: the heading without its hashes, the sheet's `◦` in place of every bullet, its `✓` and `○` in place of the task boxes, the ordered rows keeping their own numbers, and the fenced line as one code row with no fence of its own. The operator resizes the terminal to 80 columns by 24 rows, where the transcript is taller than the window, so the window draws the reply's newest rows and counts the lines it leaves above on its first row. Two `Up` presses then move the text one line each, the first opening the scrolled window one line above the rows the window at rest drew and giving its last row to the jump marker, and a `PgUp` moves it ten lines. Three presses carry the window to the transcript's top, over the blank rows above its day line. `End` returns it to the window it stood in before the scroll. `Ctrl+F` then opens the transcript search over that reply, the word `runbook` typed into it counts one match, and `Enter` jumps the window to the row that holds it, which the window at rest drew near its own last rows. `Esc` puts the window back at rest, and one more resize to 60 columns by 24 rows rewraps the reply so every wrapped row hangs under the item it belongs to.

### Why This Matters

A reply that arrives with its `###`, `-` and backticks still in the cells cannot be read at the pace it was written, and a reply that arrives as one long row makes the operator do the wrapping. Markdown drawn as structure is the difference between an answer an operator can scan for the one row they need and one they have to decode, and the wrap is what keeps that structure at the width the operator actually has. The two end markers are the only way to tell which end of a long answer is on screen: without the `↑ N lines above · PgUp` and `↓ Jump to bottom · End` labels the window looks complete while it hides a turn, the count of lines above the window is the one fact that says a reply runs on past its top, and `End` is the one key that puts the window back at its bottom. A bullet whose continuation falls to the pane's left edge comes apart on the screen at exactly the width where structure matters most. The row an operator wants is often one of the lines a tall reply hides, so the search matters for the reason the marker does: it is the difference between reading the answer and hunting it.

---

## 2. SCENARIO CONTRACT

- Objective: Prove a long markdown reply draws as headings, nested bullets, ordered items, task ticks and code, that its window ends on the newest row at 120 columns by 44 rows and counts the lines it leaves above at 80 columns by 24 rows, that `Up` steps it one line and `PgUp` ten, that `End` returns it, with the end markers, that `Ctrl+F` searches the reply and its jump draws the row in a scrolled window whose first row names the lines above, and that a narrower terminal rewraps it with the hangs kept.
- Real user request: `Ask my bot how the rollout is tracked, then let me read its long answer scrolled and rewrapped.`
- Prompt: `Ask my bot how the rollout is tracked, then let me read its long answer scrolled and rewrapped.`
- Expected execution process: build the binary, make the world with one chat bot, write the fixture's second bot message into the stand-in's reply file, open the screen at 120 columns by 44 rows, type `how is the rollout tracked?` and press `Enter`, read the landed reply, resize to 80 columns by 24 rows, scroll with `Up` and `PgUp`, return with `End`, search the reply with `Ctrl+F` for `runbook` and `Enter` and close the search with `Esc`, resize to 60 columns by 24 rows, leave with `Ctrl+D` twice, then read the transcript as JSON.
- Expected signals: the transcript opens on the first row of the terminal, the same while the send is out and after the reply lands, with the working line ` ✻ Working… (0s)` drawn above the composer's rule, one blank row between them at this height of 44 rows, while the send is out. The operator's turn drawn under the day line `Today`, as the row ` ❯ how is the rollout tracked?` that opens on the prompt mark. The reply's heading `Worker Queue Rollout` on the row that opens on the round reply mark `●`, with no hash, its bullets on `◦` with the nested one two cells further in, its ordered rows `   1.`, `   2.` and `   3.`, its task rows `   ✓ Shadow mode enabled in staging` and `   ○ Production canary tenants selected`, the code row `   node scripts/queue/drain.js --tenant canary --dry-run`, and the reply's last code row as the newest row at 120 columns by 44 rows. No notice row above the composer's rule, with `✓ pb-chat done` at the left end of the first footer line. The 80-column window's first row `  ↑ 29 lines above · PgUp · how is the rollout trac…` at rest, with the question cut into that row, and the reply's own last row `        -dry-run` as its last, the window opened one line above those rows after one `Up` with a count of `30`, the window's last row given to `  ↓ Jump to bottom · End`, eleven rows between the markers each holding a line of the conversation, the count back to `29` after a second `Up`, `19` after one `PgUp`, three blank rows once three presses carry the window to the transcript's top, with the day line `Today` on the fourth and the operator's turn drawing on the sixth row, and the rest frame back after `End`, ending on `        -dry-run`, the search line `  search: runbook · 1 match · Enter jump · Esc close` while the word is typed and `  search: runbook · 1 of 1 · n N match · Esc end se…` after `Enter`, the row `       The drain command the runbook ships is the` drawn in the window after the jump with `  ↓ Jump to bottom · End` on the window's last row and no count of hidden lines under it, and the Turn 4 frame back at rest after `Esc`, ending on `        -dry-run`. No key legend row draws on the page; its two footer lines name the place and the shown bot's last run. The wrapped rows `       pass owns its own gate:`, `           against the legacy` and `         WORKER_QUEUE_V2` at 60 columns. `exit=0` and a transcript of two messages whose roles are `human` then `bot`.
- Desired user-visible outcome: the operator reads a long answer as the document it was written as, knows how many lines a taller transcript leaves above the window, gets back to the window's bottom with one key, reaches the transcript's top with the key its first row names, and keeps the structure when the terminal narrows.
- Pass/fail: PASS if the reply draws its blocks as structure with the newest row last at 120 columns by 44 rows, the earlier marker stands on the window's first row while the transcript is taller than the window and gives way to a blank row once the scroll reaches the transcript's top, every `Up` moves the window's text one line, the first included, so the first `Up` opens the scrolled window one line above the rows the window at rest drew and gives its last row to the jump marker, and `PgUp` moves it ten lines at this window, so three presses reach the transcript's top, the window at rest ends on the reply's own last row, the search counts the one row holding `runbook` and its jump draws that row in a window whose last row is the jump marker, `Esc` returns the window to rest on the reply's last row, the jump marker leaves after `End` and the window stands pinned at its bottom, the reply rewraps with every hang kept at 60 columns, and the read after exit holds two messages in order. FAIL if a marker character reaches a row, a task box keeps its `[x]` or `[ ]`, a continuation loses its hang, the newest row is not drawn when the reply lands at 120 columns by 44 rows, a marker is missing or names another end, the earlier marker's count or the line it names is wrong, a scrolled window leaves a row empty for a whole message, the first `Up` does not open one line above the rows the window at rest drew, a page moves more or fewer than ten lines at this window, `End` leaves the window scrolled, the searched row is not drawn after the search's `Enter` or no jump marker stands under it, a notice row appears for the send's audit line, or the read holds another count or order.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Ask my bot how the rollout is tracked, then let me read its long answer scrolled and rewrapped.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **Executor stand-in.** `pui` and `pbots` put `$W/bin` and the shipped test executor first on `PATH`, so `runtime: {kind: cli-codex}` resolves to the script the world writes at `$W/bin/codex`, which prints `$W/reply.md` and never calls a model. Every send is answered with the whole fixture reply, so the answer is the same on every run and no turn waits on a model.

> **The size matters.** Open the screen at 120 columns by 44 rows: the whole exchange is 29 transcript rows and a shorter body would hide its first rows behind the earlier marker. Resize to 80 columns by 24 rows for the scroll turns, because the window needs to be shorter than the transcript for a scroll to have anywhere to go, and at that height the transcript is taller than the window, so the window draws its newest rows and counts the ones it leaves above on its first. The body holds all 24 rows of the terminal. The framed composer block takes the input row, two rule rows and the two footer rows that ride with it, and its own top rule sets the transcript off from it. The window is 15 rows. A scrolled window gives four of those rows to its markers and the blanks beside them, which leaves eleven lines between the markers, and a page moves ten. Then resize to 60 columns by 24 rows for the wrap turn, because the narrower text column makes the reply's wider rows wrap and proves the hangs the wrap keeps. The bots list opens as a layer over the whole terminal at every width, so the page keeps its full width and no column beside it narrows the rows.

> **A send is fast.** The stand-in answers in well under a second, so the working line is drawn for a frame at most and a slow eye may never catch it. The reply, the markers, the wrap and the read are the pass; the working line is read from the frame that catches it.

> **The send's audit line stays off the row.** A send that exits 0 still writes the executor audit line to its own stderr, because the child's stdout is not echoed: `[executor-audit] child stdout 818 bytes, not echoed`, where 818 is this reply's own byte count. The screen drops that line before it reads the stderr, because it is a diagnostic of a send that went through, so no notice row stands above the top edge of the composer's frame and the first footer line reads `✓ pb-chat done` at its left end for the five seconds after the reply lands. A notice row here would be the failure: it would put an audit line in the failure ink.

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
- Expected: while the send is out, the working line stands above the composer's rule with one blank row between them at this height of 44 rows, its star one of `✻ ✽ ✶ ✢` and its time in brackets counting whole seconds since the send. The operator's turn stands at once as the row ` ❯ how is the rollout tracked?`, before the bot's file holds the message.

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

- Expected: the reply's last code row is the transcript's newest row, and the body starts at its top at this size, so the window ends where the conversation ends rather than on a blank row. No row of this reply is wider than the 100-cell text column at 120 columns, so nothing wraps here. Turn 6 proves the wrap at a narrower width.
- Expected: no notice row stands above the top edge of the composer's frame, because the send's only stderr line is the executor audit note and the screen drops it, the composer's own row reads `❯ Message pb-chat` again because the draft was sent, and the first footer line reads `✓ pb-chat done` at its left end for five seconds after the reply lands.

### Turn 2 -- the terminal narrows to 80 columns and the window counts the lines above it

- Keys: resize the terminal window to 80 columns by 24 rows. No key is pressed.
- Expected: the transcript is now taller than the window, so the window draws the reply's newest rows and counts the display lines it leaves above it on its first row. Twenty-nine lines stand above the window's first line, so the row reads `  ↑ 29 lines above · PgUp`. It names the newest operator line above the window after that count, and at this width the row cuts the question short with its own ellipsis, so it ends ` · how is the rollout trac…`.
- Expected: the marker takes the window's first row with two blank rows under it, and the conversation's rows wrap wherever the pane's text column ends, so the second task row carries its last word on the row under it.
- Expected: no jump marker stands yet, because the window is at its bottom and the scroll is zero, and no count of hidden lines stands under it either, because the window at rest runs to the transcript's end. Its last row is the reply's own last row, `        -dry-run`, the tail of the drain command the text column wrapped.

```text
  ↑ 29 lines above · PgUp · how is the rollout trac…


       Checklist for this week:

       ✓ Shadow mode enabled in staging
```

```text
       node scripts/queue/drain.js --tenant canary -
       -dry-run
```

### Turn 3 -- Up and PgUp scroll the window and add the jump marker

- Keys: press `Esc`, then `Up` twice, then `PgUp` three times.
- Expected: `Esc` leaves the composer with no draft waiting to be sent, which the `Up` presses below prove by scrolling the transcript rather than walking the draft's history. No key legend row draws on a conversation page, so no footer line names the mode or its keys.
- Expected: the first `Up` moves the text one line, so the scrolled window opens one line above the first row the window at rest drew and its count rises from `29` to `30`. The window gives its last row to the jump marker with a blank row above it, because the marker is the button that returns to the newest row and it says so. The second `Up` moves the text one line more, so the count falls back to `29` and one more earlier line stands at the window's top.
- Expected: the window is scrolled and taller than three rows, so it is cut by line rather than at the start of a turn. Its two marker rows and the blank above the jump marker are the window's own, and its eleven middle rows hold eleven consecutive transcript lines, so no row is left empty to hold a whole message back. After the second `Up` that run opens on the blank the transcript carries above `       Checklist for this week:`, which no turn opens on, because the window is cut by line rather than at the start of a turn.

```text
  ↑ 29 lines above · PgUp · how is the rollout trac…


       Checklist for this week:

       ✓ Shadow mode enabled in staging
```

- Expected: the earlier marker counts the display lines above the window's first line, so it reads `30` after the first `Up` and `29` after the second. It still names the question, cut into the row at this width.
- Expected: the jump marker stands on the window's last row, and its count of newer messages is zero, so it drops the count and names the key alone. After the first `Up` the row above it is blank, and the row above that is the first of the two rows the drain command wraps into, so the reply's own last row has left the window.

```text
       node scripts/queue/drain.js --tenant canary -

  ↓ Jump to bottom · End
```

- Expected: each `PgUp` moves the text ten lines, so the first takes the count from `29` to `19`, the second takes it to `9` and the third brings the transcript's first line to the window's top. The window then opens on three blank rows, the row the earlier marker would take and never fills at the top of the transcript, the blank the window keeps under it, and the blank line the page starts with. The day line `Today` draws on the fourth, the operator's turn opens on the sixth row as ` ❯ how is the rollout tracked?` and the reply's heading draws on the eighth as ` ● Worker Queue Rollout`. Nothing above the window means no earlier marker at all, so no count and no question stand on its first row, and a click on that blank row does nothing. The frame below opens on those blank rows and the day line.

```text



Today

 ❯ how is the rollout tracked?

 ● Worker Queue Rollout
```

### Turn 4 -- End returns the window to its bottom

- Keys: press `End`.
- Expected: the jump marker leaves the window, because `End` puts the scroll back to zero, and the window stands where it stood before the scroll: the earlier marker counting `29` lines above it, then the reply's newest rows, with the reply's own last row on the window's last row because the window at rest ends on the transcript's end.

```text
  ↑ 29 lines above · PgUp · how is the rollout trac…


       Checklist for this week:

       ✓ Shadow mode enabled in staging
```

```text
       node scripts/queue/drain.js --tenant canary -
       -dry-run
```

- Expected: the key acts on the transcript and not on the draft, because the composer was left in Turn 3. A press of `End` while the composer holds the keys ends the draft line first, and jumps only when the caret already stands at the line's end.

### Turn 5 -- Ctrl+F finds a row of the reply and the jump draws it under the markers

- Keys: press `Ctrl+F`, type `runbook`, press `Enter` once, then press `Esc`.
- Expected: `Ctrl+F` opens the transcript search on the bot page from either place the key table binds it, the chat at rest and the composer while it holds the keys, so the key needs no `Esc` first. The search takes the row directly above the top edge of the composer's frame, and that row is one the transcript window had, so the window loses a row while the search is open and the earlier marker counts one line more, `  ↑ 30 lines above · PgUp · how is the rollout trac…`, with the reply's own last row under it.
- Expected: the search line names the text typed, the count of the rows that hold it and the two keys the search takes. With `runbook` typed it reads `  search: runbook · 1 match · Enter jump · Esc close`, in two leading spaces and the hint role. The count is `1 match` because the word stands on one drawn row of the reply, and it is counted on every keystroke, before any jump (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:292`).

```text
  search: runbook · 1 match · Enter jump · Esc close
```

- Expected: `Enter` jumps to the newest match, the last one in reading order, and the search line turns to its stepped form, which names the match's place from the newest one and the two keys that step through the rest. One match reads `1 of 1`.

```text
  search: runbook · 1 of 1 · n N match · Esc end se…
```

- Expected: the stepped form is cut at this width, so it names the keys it takes with its last word on the row's ellipsis.
- Expected: the jump draws the row the word stands on, `       The drain command the runbook ships is the`, the first of the two rows the sentence wraps into at this width, which the window at rest drew at its own bottom. The scroll it takes is the one that puts that row inside the window, so the row stands in the window after `Enter`, and the word takes the selected-row role in it, because the screen patches every cell that draws the search text once the query is not empty.

```text
       The drain command the runbook ships is the
       one to use:
```

- Expected: the window that carries it is a scrolled one, so it is cut by line rather than at the start of a turn. Its last row is `  ↓ Jump to bottom · End` with a blank row above it, no count of hidden lines stands anywhere in it, and its first row reads `  ↑ 29 lines above · PgUp · how is the rollout trac…`, because twenty-nine lines stand above the window's first line and the operator's question is the newest one among them, cut into the row at this width.

```text
  ↓ Jump to bottom · End
```

- Expected: the search keeps its two key names on its own search line, because no key legend row draws on the page for it to share.
- Expected: `Esc` closes the search with the scroll put back to the value it held when the search opened, which is the rest Turn 4 left, so the search line leaves the frame and the window is the Turn 4 frame again, ending on `        -dry-run`.

### Turn 6 -- the terminal narrows to 60 columns and the reply rewraps

- Keys: resize the terminal window to 60 columns by 24 rows. No key is pressed.
- Expected: the pane is 34 cells wide at this size and its text column narrows to 27 cells, so the rows wider than that wrap, and every wrapped row keeps the reply's columns: a paragraph and an ordered item's continuation start in the speaker's column, a top-level bullet's continuation two cells in from its mark, and the nested bullet's two cells in from its own, so no continuation falls back to the pane's left edge.

```text
       The rollout runs in
       three passes, and each
       pass owns its own gate:
```

```text
         ◦ Compare queue depth
           against the legacy
           worker every hour
```

```text
       ◦ Canary tenants get the
         new queue behind
         WORKER_QUEUE_V2
```

- Expected: the inline code `WORKER_QUEUE_V2` takes the whole continuation row in the code look with no backticks, so the marker the reply was written with never reaches a cell.

### Expected

- The transcript on the first row, the same while the send is out and after the reply lands, with the working line ` ✻ Working… (0s)` above the composer's rule, one blank row between them at 44 rows, for the frames the send is out.
- The operator's turn drawn under the day line `Today`, as the row ` ❯ how is the rollout tracked?` that opens on the prompt mark, then the reply's heading `Worker Queue Rollout` on the row that opens on the round reply mark `●`, with the bullets on `◦`, the nested bullet two cells further in, the ordered rows keeping their own numbers and the task rows drawn as `✓` and `○` with no `[x]` or `[ ]` in a cell.
- The code row `   node scripts/queue/drain.js --tenant canary --dry-run` with no fence row and no language tag, and the reply's last code row as the newest row of the transcript at 120 columns by 44 rows.
- No notice row above the top edge of the composer's frame, with `✓ pb-chat done` at the left end of the first footer line for its five seconds, and no key legend row on the page once the composer is left.
- `  ↑ 29 lines above · PgUp · how is the rollout trac…` on the 80-column window's first row at rest, with the question cut into the row, `        -dry-run` on its last at rest, and `  ↓ Jump to bottom · End` there from the first `Up` on, with the jump marker gone after `End` and the reply's last row back.
- A scrolled window whose eleven middle rows hold eleven consecutive lines of the reply cut by line, so after the first `Up` its run opens one line above the rows the window at rest drew and its last conversation row is `       node scripts/queue/drain.js --tenant canary -`, one earlier blank row on top after the second `Up`, and three blank rows opening the window at the transcript's top once three `PgUp` presses carry it there, the day line `Today` on the fourth, with the operator's turn on the sixth row and no count drawn.
- The search line `  search: runbook · 1 match · Enter jump · Esc close` while the word is typed and `  search: runbook · 1 of 1 · n N match · Esc end se…` after `Enter`, with the row `       The drain command the runbook ships is the` drawn in a window whose last row is `  ↓ Jump to bottom · End`, no count of hidden lines standing under it, and the Turn 4 frame back at rest after `Esc`.
- The wrapped rows `       pass owns its own gate:` in the speaker's column, `           against the legacy` seven cells in and `         WORKER_QUEUE_V2` nine cells in, at 60 columns.
- `exit=0` and one transcript object holding two messages whose roles are `human` then `bot`.

### Evidence

Copy the frame with the working line above the composer's rule. Copy the landed frame with the operator's turn, the heading, the nested bullet, the ordered rows and the task ticks. Copy the frame with the code row and the empty notice row, and note the footer line's `✓ pb-chat done`. Copy the frame at 80 columns by 24 rows with the earlier marker counting twenty-nine lines and the reply's last row under it, the frame after the first `Up` where the count reads thirty and the window ends on the jump marker, the frame after the second `Up` where the count reads twenty-nine again and one earlier blank row stands on top, the frame after the third `PgUp` where three blank rows open the window over the day line, with the operator's turn on the sixth row and the reply's heading below it, and the frame after `End` where the jump marker is gone and the reply's last row is back. Copy the frame with the search line while `runbook` is typed, the frame after `Enter` where the searched row is drawn in a scrolled window whose last row is the jump marker, and the frame after `Esc` where the window is back at rest. Copy the frames at 60 columns by 24 rows with the wrapped paragraph, the wrapped nested bullet and the wrapped top-level bullet, and name the column each continuation starts in. Copy the whole transcript object with `exit=0` and note the clock time in the human message's `"at"`, which no row of the turn draws.

### Pass / Fail

- **Pass**: the reply draws its heading, bullets, ordered items, task ticks and code as structure with the newest row last at 120 columns by 44 rows, the task rows carry `✓` and `○` with no brackets, the earlier marker counts the lines above the window and names `PgUp` and the question, cut into the row at this width, and it gives way to a blank row with no count once the scroll reaches the transcript's top, a scrolled window draws eleven consecutive conversation lines between its markers, cut by line so a run can open on a line no turn opens on, every `Up` moves the window's text one line, the first included, so the scrolled window opens one line above the rows the window at rest drew and gives its last row to the jump marker, and `PgUp` moves the text ten lines, so three presses reach the transcript's top, the window at rest ends on the reply's own last row, the jump marker names `Jump to bottom` and `End` while the window is scrolled and leaves after `End`, the search counts the one row holding `runbook` and its jump draws that row in a window whose last row is the jump marker, `Esc` puts the window back at rest on the reply's last row, the reply rewraps at 60 columns with every hang kept, and the read after exit prints `exit=0` with two messages whose roles are `human` then `bot`.
- **Fail**: a `###`, a `-`, an `*` or a backtick reaches a cell, a task box keeps its `[x]` or `[ ]`, a bullet's continuation starts at the pane's left edge, the newest row is not drawn when the reply lands at 120 columns by 44 rows, either marker is missing or names another end, a count stands above a window with nothing above it, the earlier marker's count or the line it names is wrong, a scrolled window leaves a row empty for a whole message, the first `Up` does not open one line above the rows the window at rest drew, a page moves more or fewer than ten lines at this window, `End` leaves the window scrolled, the searched row is not drawn after the search's `Enter` or no jump marker stands under it, a notice row appears for the send's audit line, or the read holds another count, another order or another role.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Read the crate table in the terminal UX build spec before running any turn.
2. `bots: bot-unknown: pb-chat`: the checkout does not define the bot the config read names. Read `$W/checkout/bots/pb-chat/BOT.md` and the `exit=` of the enable step.
3. The reply lands with its `###` and `-` still in the cells: the pane drew the turn's text rather than its render. Read the `md` field of the row's `TextLine` and the branch of the reply line that takes it.
4. The reply opens on `◇` rather than on its heading: the stored role word is not `bot`, so the pane draws the unknown mark this build gives that role. Read the bot message's `"role"` in the JSON read.
5. No reply lands at all: the send was refused, or the stand-in exited without printing. Read the first footer line, the composer's own row and the send's `exit=`, then `$W/reply.md`, then the world's `world: <path>` line to confirm the file the stand-in prints.
6. The earlier marker is missing at 80 columns by 24 rows: the window fits the whole conversation at that height, so the transcript is not longer than its window and no marker stands while it fits. The jump marker is missing after an `Up` for the same reason, because a window that holds the whole conversation has nowhere to scroll. Confirm the terminal is 24 rows, not a taller size the resize did not apply.
7. `Up` does not scroll the transcript: the composer still holds the keys, so the key walked the draft's history. Press `Esc` first, then `Up`.
8. The first `Up` on the tall transcript does not open one line above the rows the window at rest drew: the binary was built before the scroll fix, which counted a step from the transcript's end rather than from the line the window at rest ends on. Rebuild with the block's `cargo build --release --locked` line, then press `End` and `Up` once more and confirm the window still opens on the blank row above `       Checklist for this week:`.
9. `End` only moves the caret: the composer was focused again, and `End` ends the draft line before it jumps. Leave the composer with `Esc`, then press `End`.
10. Nothing wraps at 60 columns: the terminal kept its width. Read the terminal's own width and the pane's text column, which is the pane's width less the three cells of a turn's mark and its blanks, so it narrows with the pane and never grows past 100.
11. A bullet's continuation starts at the pane's left edge: the hang was lost in the wrap. Read the item's own column and the wrap that keeps it, and compare it against the nested bullet's seven-cell continuation (three-cell lead, two-cell indent, two cells for the glyph and its space).
12. The searched row is not drawn after `Enter`: the jump was lifted off the lines under the window at rest, so the scroll it took put the window back where the row is still hidden. Read `transcript_search_jump` at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:97` and the lift `off_rest_lines` makes at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:165`, rebuild with the block's `cargo build --release --locked` line, then press `Esc`, open the search again with `Ctrl+F`, type `runbook` and press `Enter` once more and confirm the row `       The drain command the runbook ships is the` stands in the window.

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

The mark a turn opens on and the words after it are drawn at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs:66` for the operator's row and `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs:137` for a reply's row, the reply's mark is chosen at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs:226`, and the head row that draws empty while the band and the mark name the speaker stands at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs:32`. The list glyph is taken at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs:29`, the task marks at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs:55`, and the wrap that keeps the hang is `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/text/markdown.rs:387`. The text column and its wrap are `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:312` and `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:335`, the transcript lines at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:381`, and the window with its end markers at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:539` and the cut by line a scrolled window takes at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:501`. The markers themselves are built at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/scroll_marker.rs:26` and `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/scroll_marker.rs:53`, the below marker at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/scroll_marker.rs:96` with the window's own count of the lines it hides at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:609`, and the working line at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs:45`. The transcript search's keys are taken at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:177`, its jump from the matched row to the window is `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:97` and the lift of a window off the lines under it is `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:165`, with the two `Ctrl+F` bindings at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs:58` and `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs:202`, the search line's words at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:292`, the row that line costs the window at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:232` and the row it draws at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs:1119`.

---

## 5. SOURCE METADATA

- Group: Conversations
- Playbook ID: BOT-079
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `conversations/chat-long-markdown-reply.md`
