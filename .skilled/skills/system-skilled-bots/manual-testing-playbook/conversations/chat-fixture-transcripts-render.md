---
title: "BOT-086 -- The conversation fixtures render their transcript rows as built"
description: "This scenario proves that each conversation transcript the crate ships as a fixture, seeded one JSON message per line into the world's own state root, draws the rows the built screen draws: markdown as structure with no marker reaching a cell, fenced code coloured per tag with Alt+H putting the colour away, long paragraphs wrapped between words, CJK and emoji holding two cells with no drift in the rows below, the failed and parked turns on their own marks, the redacted reply drawn as text with its token, and a reply with nothing to say drawing `(empty reply)` over the blank rows its own text keeps."
version: 1.0.12.0
---

# BOT-086 -- The conversation fixtures render their transcript rows as built

This document is the execution contract for `BOT-086`. It names the six fixtures, the keys and the rows each one draws, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary, makes a throwaway world holding one chat bot, and defines a `seed` shell function that converts one of the crate's conversation fixtures into the one-JSON-message-per-line file the runtime stores. Six fixtures live at `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/fixtures/conversations/`: `markdown-every-block.json` (6 messages: headings at three levels, bold, italic, inline code, a link, nested bullets, a numbered list, a task list, a blockquote, a table, a rule and a fenced `bash` block), `code-languages.json` (12 messages: fenced blocks tagged `rust`, `python`, `typescript`, `yaml`, `bash`, `json` and `diff`, one untagged log block and one curl line over 120 characters), `long-wrapped.json` (40 messages of single paragraphs over 400 characters), `cjk-and-emoji.json` (8 messages of Japanese, Chinese, Korean and Arabic text, a ZWJ family emoji, a flag, a skin tone, keycaps, a long CJK line with no space and a code block with CJK comments), `failed-turn.json` (12 messages: a failed reply, the same request sent again and answered, a parked `needs you:` reply and a reply holding `[redacted: deploy-token]`) and `empty-reply.json` (6 messages: one reply with empty text and one holding only blank lines and spaces).

For each fixture the operator seeds the world, opens the screen at 100 columns by 50 rows, reads the rows the transcript draws, and leaves with `Ctrl+D` twice. Every fixture draws on the page, with the transcript opening on the first row of the terminal, each turn's head row drawing empty and its words opening on the turn's mark three cells in, with the transcript window opening on the newest turns under an `↑ N lines above · PgUp` marker whenever the conversation is longer than its window. After the last fixture the operator reads the transcript as JSON, which prints the six messages of the last seeded file.

### Why This Matters

The fixtures are the crate's own long, realistic conversations, written so that one file exercises a whole renderer at once: a reply that draws its heading but drops a bullet, or colours five code tags and misses the sixth, or wraps a real paragraph but cuts a word at the column, passes short unit strings and fails exactly where an operator reads. Seeding the file the runtime stores, rather than sending messages one by one, puts the same record the CLI writes in front of the same read the screen makes, so the rows prove the whole path from the JSONL file to the cells. The odd turns matter as much as the pretty ones: a failed reply, a parked question and a redacted secret each draw a mark and a panel row an operator acts on, and a reply with nothing to say must still draw the muted placeholder that says a reply came.

---

## 2. SCENARIO CONTRACT

- Objective: Prove each of the six conversation fixtures, seeded into the world's state root, draws the transcript rows the built screen draws: markdown as structure, code coloured per tag with the `Alt+H` toggle leaving the text unchanged, long paragraphs wrapped between words, wide characters holding two cells with no drift, the failed and parked turns on their own marks, the redacted reply drawn as text, and an empty reply drawing `(empty reply)` after the reply's mark, at the message's text column three cells in.
- Real user request: `Seed each conversation fixture the crate ships into my bot's chat, one at a time, and show me the transcript rows each one draws.`
- Prompt: `Seed each conversation fixture the crate ships into my bot's chat, one at a time, and show me the transcript rows each one draws.`
- Expected execution process: build the binary, make the world with one chat bot, define the seed function, then for each of the six fixtures seed the world, open the screen at 100 columns by 50 rows, read the rows, leave with `Ctrl+D` twice, and read the transcript as JSON after the last one.
- Expected signals: the transcript opens on the first row of the terminal, and no row draws the open bots, a conversation title or a message count, the same for every fixture. Headings drawn without their hashes, bullets on the sheet's `◦`, task rows on the sheet's `✓` and `○`, the blockquote behind its `▎` bar, the table as aligned columns over a rule and the `---` as a rule. The seven code tags each coloured by its kind with no fence row and no language tag on screen, and `Alt+H` taking the colour off and back on with every character unchanged. The long paragraphs breaking only between words. CJK, the flag, the family emoji, the keycaps and the skin tone each two cells wide with the rows below undrifted and the no-space line broken at forty-eight characters a row. `× failed: executor exited 1`, `? needs you: Deploy to staging now? (item 20261130T101500Z-1a2b3c4d)` and the fields panel rows `title         did the nightly build for the payments service finish?`, `messages      12` and `redacted      deploy-token`. `(empty reply)` for both replies with nothing to say and the blank rows kept under the whitespace reply. `exit=0` and a transcript of six messages from the last read.
- Desired user-visible outcome: the operator sees each fixture read from its file and drawn as the built screen draws it, and can compare any row against the fixture's own text.
- Pass/fail: PASS if the transcript opens on the first row with no row drawing the open bots, a title or a count, the rows its turn names draw as named, and each scrolled window fills its rows, under the earlier marker its block names or, where the window stands at the top of its conversation, on three blank rows with the day heading on the fourth, one `PgUp` ending on a line the window drew before the key. FAIL if a `#`, a bullet `-` or `*`, a backtick, a fence row, a `[x]` or `[ ]`, a table `|` or a `>` reaches a cell, a wrap cuts a word, a wide row shifts the rows under it, a mark draws on the wrong state, a scrolled window draws fewer than its rows, a `PgUp` steps over the line its window drew before the key or an `Up` or a `Down` moves the text by other than one line, the fields panel names another secret or another title, a row names another bot or counts a number, or the read holds another count.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Seed each conversation fixture the crate ships into my bot's chat, one at a time, and show me the transcript rows each one draws.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **The conversation is seeded, not written.** The block defines a `seed` function that converts one fixture into the file the runtime stores, `<stateRoot>/local%2Fbots-playbook/conversations/pb-chat.jsonl`, one JSON message per line, so the screen reads a whole conversation without a send per message. Every seeded human message records the actor the fixture was written with, `ada`, in its `by` key, and the head row over that turn draws empty — the seed keeps each fixture message's own `botId`, which is `pb-chat` in every fixture, the shown bot, so no name stands on any fixture page — so the stored actor never draws and neither does the login of whoever ran the screen. Nothing here reads a live state root.

> **The size matters.** Open the screen at 100 columns by 50 rows and keep it there for every fixture. A conversation takes the whole terminal, so the transcript window holds 44 rows above the input: the 50 rows less the composer block of five rows and one blank row above its top rule. The input stands between two rules with two footer lines under it, and it grows to 30 percent of the terminal rows, at least five, as the draft grows. The text column is the pane's width less the three cells a turn's mark takes, clamped to 100 cells at most, so it is 97 cells at this size and every wrap point and every count below is the one this size gives. A window the operator scrolls draws its conversation lines between its marker rows, twenty conversation lines between the earlier marker and the jump marker, so one press of `PgUp` from a scrolled window moves the text 39 lines, one less than the 40 conversation lines it draws, and the first line the window drew before the key is the last line it draws after. A `PgUp` from the window at rest ends on the first conversation line that window drew, unless the fixture holds fewer lines above it than a page, where the press stops at the top of the conversation instead, and every press stops at the fixture's own highest scroll. Record the window height this run draws and read the counts against it. A shorter window changes which rows the turns name, and a terminal under 24 columns or 8 rows draws the too-small line in whichever form fits: `Too small <cols>x<rows> · needs 24x8 · Ctrl+D Exit`, then `Too small · Ctrl+D Exit`, then `Ctrl+D Exit` alone.

> **The times are the clock's.** No head row prints a timestamp any more: every seeded message is addressed to `pb-chat`, the shown bot, so each head row draws empty, and no clock time draws on a message turn — the day heading names the day of each message's own `at` on the operator's clock, and only a run row carries a clock, and no run is seeded here. A machine in another zone reads the same instants on its own clock. Record the day headings this run draws, and note that no age row and no sender row draws under a turn.

### Commands

Run from the repository root in a POSIX shell. One block, eight steps: the block builds the binary and the world once, defines the seed function, opens the screen once per fixture, and reads the transcript once the last screen has exited. The second block removes the world.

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
seed() { CONV="$W/state/local%2Fbots-playbook/conversations"; mkdir -p "$CONV"; "$NODE" -e 'const t=JSON.parse(require("fs").readFileSync(process.argv[1]));for(const m of t.messages)console.log(JSON.stringify(m))' "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/fixtures/conversations/$1" > "$CONV/pb-chat.jsonl"; }
pbots enable pb-chat >/dev/null 2>&1; echo "exit=$?"
# 2. Turn 1: seed the markdown fixture, then open the screen. Press Ctrl+D twice to leave.
seed markdown-every-block.json
pui
# 3. Turn 2: seed the code fixture and open the screen again.
seed code-languages.json
pui
# 4. Turn 3: seed the long-wrapped fixture.
seed long-wrapped.json
pui
# 5. Turn 4: seed the CJK and emoji fixture.
seed cjk-and-emoji.json
pui
# 6. Turn 5: seed the failed-turn fixture.
seed failed-turn.json
pui
# 7. Turn 6: seed the empty-reply fixture.
seed empty-reply.json
pui
# 8. Read what the last screen drew: the six messages the empty-reply fixture holds.
pbots chat pb-chat --transcript --json; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

The rows below quote the transcript rows as the screen draws them at 100 columns by 50 rows. Every drawn row pads its text out to the pane's text column. The blocks drop that padding and the pane's rule and blank column at its left, right-trim every row, and drop a window's spare blank rows at the end of a frame. A window that cuts its conversation ends on the transcript's last row, the newest turn's last text row or the `↓ N newer messages` marker, and one blank row stands between it and the composer's top edge. A window that holds its whole conversation draws from the top and keeps its spare blank rows under its lines. Rows the turn does not read stand between the quoted rows where the blocks show a gap.

A window the operator scrolls, which the `PgUp` presses below show, fills all 44 of its rows and is cut by line rather than at the start of a turn: the earlier marker takes the first row, one blank row follows it, the conversation's own 40 lines fill the rest, and the blank row over the `↓ N newer messages · Jump to bottom · End` marker closes the window. A window that stands at the top of its conversation draws no earlier marker: its first two rows are blank, the conversation's own first line is a third blank row, and its day heading stands on the fourth. The cut can land inside a turn, so a scrolled window's first conversation row can be the middle of a message with no mark in front of it. One `Up` moves the text down a line, so an earlier line enters at the top and every other line stands one row lower, and one `Down` moves it back up a line, so the frame one step above rest returns to rest. At the top of the conversation `Up` moves nothing. The `↑` count names the display lines above the window's first line, and the words after it name the newest operator line among the messages wholly above the window. The `↓` count names the messages whose first line still stands below it.

### Turn 1 -- the markdown fixture draws every block kind as structure

- Keys: run `seed markdown-every-block.json`, run `pui`, wait for the two reads, read the rows the window opens on, press `Esc` and then `PgUp` once, which stops at the top of the conversation, read the rows there, then press `Ctrl+D` twice.
- Expected: the transcript opens on the first row of the terminal, and no row draws the open bots, a conversation title or a message count. The conversation's title and its message count stand in the fields panel the menu's `fields` entry opens, `title         give me the sprint 47 wrap-up before the retro` over `messages      6`. The window opens on the marker, which counts the 13 lines it hides and names `@pb-chat give me the sprint 47 wrap-up before the retro` above them, and draws from the last line of the first reply through the last reply.

```text
  ↑ 13 lines above · PgUp · @pb-chat give me the sprint 47 wrap-up before the retro
   ▎ Retro theme of the sprint: fewer handoffs, smaller diffs.

 ❯ nice. how is the rollout of the new worker queue being tracked?

 ● Worker Queue Rollout

   The rollout runs in three passes, and each pass owns its own gate:

   ◦ Shadow traffic mirrors real jobs with no side effects
     ◦ Compare queue depth against the legacy worker every hour
   ◦ Canary tenants get the new queue behind WORKER_QUEUE_V2
   ◦ Full cutover flips the default once canaries hold for 48h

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

 ❯ any numbers on queue latency from last week?

 ● Latency held steady while shadow mode ran beside the legacy worker:

   Percentile  Legacy worker  Queue v2
   ───────────────────────────────────
   p50         120 ms         96 ms
   p95         410 ms         350 ms
   p99         980 ms         890 ms

   ─────────────────────────────────────────────────────────────────────────────────────────────────

   These are staging shadows, so treat the p99 gap as noise until the canary week closes. I will
   post the canary table here once it fills in.
```

- Expected: the table draws as aligned columns under its header, `Percentile  Legacy worker  Queue v2`, over a `─` rule of 35 cells, with `|` in no cell. The `---` the reply typed draws as one rule across the 97-cell text column, the reply's paragraph breaks only between words, and the reply's last text row is the transcript's newest row.
- Expected: after `Esc` and the `PgUp`, the window stands at the top of the conversation, where nothing is above it, so no earlier marker draws: its first two rows are blank, the conversation's own first line is a third blank row, and the `30 Nov` day heading stands on the fourth with a blank row under it. The window fills all 44 rows and is cut by line, so the first three messages draw whole and the fourth is cut after its `The drain command the runbook ships is the one to use:` row, which leaves its fenced `bash` block and both of the last two messages below the window, with a blank row under the drain line, the window's blank row and the `  ↓ 2 newer messages · Jump to bottom · End` marker closing the pane. The heading rows draw without the hashes they were written with: `Sprint 47 Digest` opens the reply's own rows, `Highlights` stands in the same column, `Worker Queue Rollout` opens the later reply's rows, three levels and no `#` anywhere.

```text



30 Nov

 ❯ @pb-chat give me the sprint 47 wrap-up before the retro

 ● Sprint 47 Digest

   Highlights

   The release pipeline stayed green all week, and the flaky auth suite finally settled after we
   pinned vite@5.4.2 in the lockfile. Full notes live in the team handbook
   (https://example.com/docs).

   ▎ Retro theme of the sprint: fewer handoffs, smaller diffs.

 ❯ nice. how is the rollout of the new worker queue being tracked?

 ● Worker Queue Rollout

   The rollout runs in three passes, and each pass owns its own gate:

   ◦ Shadow traffic mirrors real jobs with no side effects
     ◦ Compare queue depth against the legacy worker every hour
   ◦ Canary tenants get the new queue behind WORKER_QUEUE_V2
   ◦ Full cutover flips the default once canaries hold for 48h

   The steps the on-call owns, in order:

   1. Watch the shadow-diff dashboard during peak hours
   2. Promote two canary tenants and confirm job latency
   3. Announce the cutover window in the ops channel

   Checklist for this week:

   ✓ Shadow mode enabled in staging
   ✓ Latency report reviewed by the platform team
   ○ Production canary tenants selected

   The drain command the runbook ships is the one to use:


  ↓ 2 newer messages · Jump to bottom · End
```

- Expected: `release pipeline` draws in the bold ink, `flaky` in the italic ink and `vite@5.4.2` and `WORKER_QUEUE_V2` in the code ink, each as its own word with no `**`, `*` or backtick in a cell. The link draws its text and then its target on the next wrapped row, `team handbook` and then `(https://example.com/docs).`, with no square bracket in any cell.
- Expected: every bullet draws the sheet's `◦`, never the `-` the reply typed, and the nested item's `◦` stands two cells further in than its parent's, its text under its parent's text. The ordered rows keep their own `1.`, `2.` and `3.` at the message's text column, and the task rows draw the sheet's `✓` and `○` in place of the boxes, `✓ Shadow mode enabled in staging`, with no `[x]` or `[ ]` in a cell.
- Expected: the blockquote draws behind the sheet's `▎` bar, `▎ Retro theme of the sprint: fewer handoffs, smaller diffs.`, with no `>` in the row. The fenced `bash` block at the second reply's end stands below the window's reach at this height; the fence never draws a row of its own, which Turn 2 shows at every tag the fixtures carry.
- Expected: the head row over a seeded turn draws empty, because every seeded message is addressed to `pb-chat`, the shown bot, so no name stands and no clock time draws on any head row; a turn opens on its mark instead, ` ❯ ` for the operator and ` ● ` for a plain reply, and the empty head row stands where a blank separated the turns before. No sender row and no age row draws under a turn, so a turn's text rows and the next turn's empty head row are all that follow it.

### Turn 2 -- the code fixture colours every tag and Alt+H puts the colour away

- Keys: run `seed code-languages.json`, run `pui`, read the rows the window opens on, press `Esc`, then `Alt+H`, then `Alt+H` again, then `PgUp`, then `PgUp` again (the second press stops at the top of the conversation), then press `Ctrl+D` twice.
- Expected: the transcript opens on the first row of the terminal, and no row draws the open bots, a title or a count, the same for every fixture. The window opens on the last row of the `yaml` block and runs to the newest turn, under the marker that counts the 52 lines it hides. The untagged log block draws each log line as code in the one block look, and the longest of them, `2026-11-30T13:58:07Z ERROR ingest::worker giving up after 5 attempts job=checkout-session-4471`, is 94 cells and stays one row of the 97-cell column. The `diff` block draws its rows with the removed line and the added line each in their own ink, and the `json` block draws its braces and strings in the JSON looks, every fence row and every language tag gone. The 253-cell `curl` line in the `bash` block wraps hard between characters into three rows of the 97-cell column.

```text
  ↑ 52 lines above · PgUp · Ops keeps asking for retry knobs they can edit without a rebuild.

     jitter_ratio: 0.25

   After a reload, ops smoke-tests the endpoint with this call:

   curl -sS -X POST 'https://ingest.internal.example.com/api/v1/events?source=webhook&dedupeKey=chec
   kout-session-4471&window=PT30S&traceparent=00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-0
   1' -H 'content-type: application/json' --data @payload.json

 ❯ Staging just failed its smoke test after the deploy.
   Can you pull what the worker logged around 13:58?

 ● Here is the tail of the staging log.
   The retries burn through and the job gives up right after the config reload:

   2026-11-30T13:58:02Z WARN ingest::worker retry attempt 3 failed status=500
   2026-11-30T13:58:04Z WARN ingest::worker retry attempt 4 failed status=500
   2026-11-30T13:58:07Z ERROR ingest::worker giving up after 5 attempts job=checkout-session-4471

   The reload clobbers max_attempts with a zero from the partial file.
   This patch clamps it:

   --- a/crates/ingest/src/worker.rs
   +++ b/crates/ingest/src/worker.rs
   @@ -41,4 +41,4 @@ impl Worker {
        fn on_reload(&mut self, cfg: &WorkerConfig) {
   -        self.max_attempts = cfg.retry.max_attempts;
   +        self.max_attempts = cfg.retry.max_attempts.max(1);
            self.backoff_base_ms = cfg.retry.base_delay_ms;
        }

 ❯ Merged, and staging is green again.
   Last thing for the runbook: what body does the events endpoint actually accept?

 ● The parser takes these four fields and silently ignores anything else, so senders can attach
   extra context freely:

   {
     "kind": "webhook.delivered",
     "source": "checkout",
     "dedupeKey": "session-4471",
     "deliveredAt": "2026-11-30T14:12:00Z"
   }
```

- Expected: with the colouring off, every run of every block on screen takes the one block look and every character stays where it was; with it back on, the inks return. The text never changes.
- Expected: after the first `PgUp`, the earlier marker counts the 13 lines above it, and the `python` and `typescript` blocks draw whole while the `rust` block's closing rows open the window and the `yaml` block closes it. The cut lands inside the `rust` block's `Duration::from_millis` row, so `       Duration::from_millis(capped + rand::rng().random_range(0..=capped / 4))` is the first conversation row, right under the marker's blank row, with no turn mark in front of it, while the block's opening rows and every turn above them stand above the window. This window ends on the blank row after the `yaml` block's `jitter_ratio: 0.25` row, leaving the `After a reload` paragraph, the `curl` line and the four newer messages below it, and the `  ↓ 4 newer messages · Jump to bottom · End` marker closes the pane. Each row keeps its own kind of code across the break.

```text
  ↑ 13 lines above · PgUp · Morning! I picked up the webhook ingest ticket.

       Duration::from_millis(capped + rand::rng().random_range(0..=capped / 4))
   }

   Copy it as-is. Those constants are the contract both services share.

 ❯ The scheduler job is Python though.
   Port it with the same knobs so ops tunes both services from one place.

 ● Same shape for the scheduler job.
   It reads the same RETRY_BASE_MS, RETRY_MAX_ATTEMPTS and RETRY_CEILING_MS variables as the Rust
   service.

   def backoff_delay(attempt: int, base_ms: int = 250, ceiling_ms: int = 30_000) -> float:
       delay = min(base_ms * (1 << min(attempt, 7)), ceiling_ms)
       return delay + random.uniform(0, delay / 4)

   The jitter term keeps the pollers from waking up in lockstep.

 ❯ Frontend side, the delivery chart keeps crashing whenever an event arrives malformed.
   What does the guard in the dashboard client look like?

 ● The dashboard narrows the payload before the chart ever touches it.

   export function isWebhookEvent(value: unknown): value is WebhookEvent {
     if (typeof value !== 'object' || value === null) return false;
     return (value as { kind?: unknown }).kind === 'webhook.delivered';
   }

   Events that fail the guard fall through to the dead-letter table instead of the chart.

 ❯ Ops keeps asking for retry knobs they can edit without a rebuild.
   Can you wire those into the worker config?

 ● The worker already reads its knobs from /etc/ingest/worker.yaml.

   retry:
     base_delay_ms: 250
     max_attempts: 5
     ceiling_ms: 30000
     jitter_ratio: 0.25

  ↓ 4 newer messages · Jump to bottom · End
```

- Expected: after the second `PgUp`, the window moves 39 lines further up to the top of the conversation, where no earlier marker draws: the first three rows are blank and the `30 Nov` day heading stands on the fourth with a blank row under it. The `rust` block draws whole, its keywords, its string-free body and its numbers each in their own ink, and the `python` block does the same for its def line. The window ends on the `typescript` block's closing `}` row, so the block's closing paragraph and every turn under it stand below the window, with `  ↓ 6 newer messages · Jump to bottom · End` closing the pane.

```text



30 Nov

 ❯ Morning! I picked up the webhook ingest ticket.
   Can you show me the retry helper the Rust ingest service uses? I want the new worker to match it.

 ● Here is the helper the ingest service ships today.
   Attempts cap at five, and the delay doubles per attempt with a thirty second ceiling.
   A quarter of the delay is added back as jitter.

   pub(crate) fn backoff_delay(attempt: u32) -> Duration {
       let base_ms = 250u64;
       let capped = base_ms.saturating_mul(1u64 << attempt.min(7)).min(30_000);
       Duration::from_millis(capped + rand::rng().random_range(0..=capped / 4))
   }

   Copy it as-is. Those constants are the contract both services share.

 ❯ The scheduler job is Python though.
   Port it with the same knobs so ops tunes both services from one place.

 ● Same shape for the scheduler job.
   It reads the same RETRY_BASE_MS, RETRY_MAX_ATTEMPTS and RETRY_CEILING_MS variables as the Rust
   service.

   def backoff_delay(attempt: int, base_ms: int = 250, ceiling_ms: int = 30_000) -> float:
       delay = min(base_ms * (1 << min(attempt, 7)), ceiling_ms)
       return delay + random.uniform(0, delay / 4)

   The jitter term keeps the pollers from waking up in lockstep.

 ❯ Frontend side, the delivery chart keeps crashing whenever an event arrives malformed.
   What does the guard in the dashboard client look like?

 ● The dashboard narrows the payload before the chart ever touches it.

   export function isWebhookEvent(value: unknown): value is WebhookEvent {
     if (typeof value !== 'object' || value === null) return false;
     return (value as { kind?: unknown }).kind === 'webhook.delivered';
   }

  ↓ 6 newer messages · Jump to bottom · End
```

- Expected: the code rows keep the indent they came with inside the reply's three-cell lead, and no block draws a row for its fence or a cell for its tag. Every code line stays one row when it fits the 97-cell text column and wraps hard between characters when it does not, never dropping a character.

### Turn 3 -- the long fixture wraps its paragraphs with no cut word

- Keys: run `seed long-wrapped.json`, run `pui`, wait for the two reads, read the rows the window opens on, then press `Ctrl+D` twice.
- Expected: the transcript opens on the first row of the terminal, and no row draws the open bots, a title or a count. The window opens on the last six rows of the nightly reply and the exchanges that follow it through the final checklist reply, under the marker that counts the 200 lines it hides, and every break lands on the space between two words.

```text
  ↑ 200 lines above · PgUp · One more thing: did the nightly catch anything after the freeze?

   passed this time, which supports the bad-runner theory but still is not proof, so it stays on the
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

- Expected: a wrapped reply row stands at the message's text column, three cells in, and a wrapped row of the operator's turn stands there too, on the band its turn's first row stands on. No turn mark stands in front of a wrapped row, and no row carries a word cut at the column or a hyphen the writer never typed.

### Turn 4 -- the wide fixture holds its two-cell columns

- Keys: run `seed cjk-and-emoji.json`, run `pui`, read the rows the window opens on, press `Esc` and then `PgUp` once (the window stops at the top), read the rows there, then press `Ctrl+D` twice.
- Expected: the transcript opens on the first row of the terminal, and no row draws the open bots, a title or a count. Nothing of the wide conversation's title or its count draws on that row, at this width or any other. The window opens on the second message, the `整理しました` reply, and runs to the newest turn, under the marker that counts the 7 lines it hides. The long CJK line with no space breaks at the column, forty-eight characters of CJK per row, and the rows under it start at the same text column, so no row drifts.

```text
  ↑ 7 lines above · PgUp · おはようございます。今日はリリース判定の日なので、まず朝会のメモを共有し…

 ● 整理しました 👨‍👩‍👧‍👦
   朝会のメモは三件です。1️⃣ リリース候補の切り出し、2️⃣ ダッシュボードの描画崩れ、3️⃣
   監視アラートのしきい値の見直し。
   今日は 2️⃣ を先に片付けましょう。担当は二人なので、レビュー待ちを減らすほうが早いです 👍🏽

 ❯ 好的，先把仪表盘的渲染问题定位出来。
   我改过缓存那边的配置，文件名里带重音符号：café，部署脚本按字节比较文件名，所以要留意 NFC 和 NFD
   的差别。
   用 git log 看昨天的提交，分页大小被写成了字符串。

 ● 分页参数的问题确认了。类型断言把字符串放了过去，所以它一路流到了查询构造层。

   // ページサイズは数値であること
   export function normalizePageSize(raw: unknown, fallback = 20): number {
     const parsed = Number(raw);
     // 未設定や NaN のときは既定値に戻す
     if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
     return Math.min(Math.trunc(parsed), 100); // 上限は API の制約に合わせる
   }

   呼び出し側でこの関数を通せば直ります。キャッシュのキーは変えていないので、再ビルドだけで反映され
   ます。

 ❯ ممتاز، شكراً على التوضيح. سأفتح طلب السحب الآن.
   QA also asked whether the event feed survives right-to-left text. Can you check the layout before
   I merge?

 ● レイアウトは方向に依存しない作りなので、右から左の文章でも崩れません。確認用に、空白を含まない長
   い行を貼っておきます。

   本日確認した範囲では日本語と中国語と韓国語が混在した長い文章が空白なしで続いても折り返し位置は崩
   れず行の高さも一定に保たれることが分かりましたが幅の狭い端末では単語の途中で改行される可能性が残
   っています

   この行は折り返しの計算が文字単位か単語単位かを見分けるのに使えます。

 ❯ Perfect, thanks. Two things before the merge: the changelog entry and the PR description.
   两者都写日文和英文吗？

 ● 両方とも二言語で書きます。日本語の見出しのあとに英語の一行要約を置く形です。
   PR の説明も同じ構成にして、レビュー依頼を出しておきます。承認が出たら 16 時までにマージできます
   🚀
```

- Expected: the reply's last text row reads `出たら 16 時までにマージできます`, and the rocket stands alone on the next row at the message's text column, two cells wide with nothing after it, and a wide cell never splits across two rows. The Arabic turn above draws its characters one cell each in the order they are stored.
- Expected: after `Esc` and the `PgUp`, the window stands at the top of the conversation, where nothing is above it, so no earlier marker draws: its first two rows are blank, the conversation's own first line is a third blank row, and the `30 Nov` day heading stands on the fourth with a blank row under it. The first five messages draw whole, and the sixth, the `レイアウト` reply, is cut after the last row of its long no-space paragraph, `っています`, so its closing line, the `Perfect` turn and the last reply stand below the window, with one blank row and `  ↓ 2 newer messages · Jump to bottom · End` closing the pane. The flag, the ZWJ family emoji, the keycaps and the skin tone each draw two cells, and the family emoji holds its row beside `整理しました` with no break.

```text



30 Nov

 ❯ おはようございます。今日はリリース判定の日なので、まず朝会のメモを共有します 🇯🇵
   어제 머지된 PR 은 세 개였고, 스테이징 확인까지 끝난 것은 두 개입니다.
   残りはダッシュボードの描画崩れだけで、QA からは今日中に直してほしいと言われています。

 ● 整理しました 👨‍👩‍👧‍👦
   朝会のメモは三件です。1️⃣ リリース候補の切り出し、2️⃣ ダッシュボードの描画崩れ、3️⃣
   監視アラートのしきい値の見直し。
   今日は 2️⃣ を先に片付けましょう。担当は二人なので、レビュー待ちを減らすほうが早いです 👍🏽

 ❯ 好的，先把仪表盘的渲染问题定位出来。
   我改过缓存那边的配置，文件名里带重音符号：café，部署脚本按字节比较文件名，所以要留意 NFC 和 NFD
   的差别。
   用 git log 看昨天的提交，分页大小被写成了字符串。

 ● 分页参数的问题确认了。类型断言把字符串放了过去，所以它一路流到了查询构造层。

   // ページサイズは数値であること
   export function normalizePageSize(raw: unknown, fallback = 20): number {
     const parsed = Number(raw);
     // 未設定や NaN のときは既定値に戻す
     if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
     return Math.min(Math.trunc(parsed), 100); // 上限は API の制約に合わせる
   }

   呼び出し側でこの関数を通せば直ります。キャッシュのキーは変えていないので、再ビルドだけで反映され
   ます。

 ❯ ممتاز، شكراً على التوضيح. سأفتح طلب السحب الآن.
   QA also asked whether the event feed survives right-to-left text. Can you check the layout before
   I merge?

 ● レイアウトは方向に依存しない作りなので、右から左の文章でも崩れません。確認用に、空白を含まない長
   い行を貼っておきます。

   本日確認した範囲では日本語と中国語と韓国語が混在した長い文章が空白なしで続いても折り返し位置は崩
   れず行の高さも一定に保たれることが分かりましたが幅の狭い端末では単語の途中で改行される可能性が残
   っています

  ↓ 2 newer messages · Jump to bottom · End
```

- Expected: the code block in the reply between them keeps its CJK comments two cells wide, and the `café` row keeps the accented name one cell per letter with the CJK around it on the same row, no column drift in the rows below.

### Turn 5 -- the failed fixture draws its two marks and names the redacted secret

- Keys: run `seed failed-turn.json`, run `pui`, read the rows the window opens on, press `Ctrl+P`, type `fields`, press `Enter`, read the fields panel, press `Esc` to close it, then press `Ctrl+D` twice.
- Expected: the transcript opens on the first row of the terminal, and no row draws the open bots, a title or a count. The whole conversation fits the 44-row window, so no earlier marker draws: the window opens on a spare blank row, draws the `30 Nov` day line on its second row, and ends its conversation on the redacted reply's last row, with the remaining spare blank rows under its lines. The failed turn, the parked turn and the redacted reply are all in view. The failed reply opens on the sheet's `×` and keeps its words. The parked reply opens on the sheet's `?` and keeps its question and its item id whole on one row. The redacted reply draws as text with the bracketed token in it, wrapping between `[redacted:` and `deploy-token]`.

```text

30 Nov

 ❯ did the nightly build for the payments service finish?

 ● Yes. Nightly build 2026.11.30-01 wrapped up at 09:58: all 412 tests green and the image is pushed
   to the registry.

 ❯ nice. run the integration suite against the staging database and tell me if the migration applies
   clean

 ● Integration suite passed on staging: 57 checks green, and migration 0042_add_refund_table applied
   in 1.8s with no warnings.

 ❯ good. now deploy the payments service to staging so I can demo the refund flow

 × failed: executor exited 1

 ❯ good. now deploy the payments service to staging so I can demo the refund flow

 ● Retry succeeded. The payments service is deployed to staging, three replicas are healthy, and the
   refund flow smoke test passed, so you are clear to demo.

 ❯ ship the refund flow to staging for the demo too

 ? needs you: Deploy to staging now? (item 20261130T101500Z-1a2b3c4d)

 ❯ why did the first deploy stall?

 ● Looked into why the first deploy stalled: the executor pulled credentials as [redacted:
   deploy-token], hit the health-check gate and backed off. The retry cleared it, so no action is
   needed.
```

- Expected: with the menu's `fields` entry, the fields panel docks under a rule and names the conversation, its title whole with no ellipsis, its count and its newest reply, and the redacted line carries the secret's name from the bracketed token, `redacted      deploy-token`, with the label padded to the panel's thirteen-cell column. `d` or `Esc` closes the panel.

```text
 ──────────────────────────────────────────────────────────────────────────────────────────────────
 Detail · Esc Back

 conversation  pb-chat
 title         did the nightly build for the payments service finish?
 default bot   pb-chat
 messages      12
 last reply    pb-chat · 10:18
 run           20261130T101805Z-f27b8d41
 redacted      deploy-token
```

- Expected: `last reply` names the newest bot message's bot and the UTC minute that message was written at, `pb-chat · 10:18`, and `run` names that message's run id, both taken from the file the seed wrote.

### Turn 6 -- the empty fixture draws its placeholder over blank rows

- Keys: run `seed empty-reply.json`, run `pui`, wait for the two reads, read the rows the window opens on (the whole conversation fits its window, so no marker draws), then press `Ctrl+D` twice.
- Expected: the transcript opens on the first row of the terminal, and no row draws the open bots, a title or a count. The whole conversation fits the 44-row window, so no earlier marker draws: the window opens on a spare blank row, draws the `30 Nov` day line on its second row, and keeps its spare blank rows under its lines. The empty reply draws the muted `(empty reply)` after the reply's mark, at the message's text column, under its own empty head row. The whitespace reply draws the same placeholder on its first row, then the two blank rows its blank line and its two-space line give.

```text

30 Nov

 ❯ how did the release branch hold up overnight?

 ● Green. Two fixes merged, the flaky auth suite passed three runs straight, and staging deployed at
   08:52.

 ❯ which pull requests still need a reviewer?

 ● (empty reply)

 ❯ any flaky tests left in the last CI run?

 ● (empty reply)


```

- Expected: the two rows under the whitespace reply's first row hold only the message's three cells and the line's own two spaces, so the block shows them as the blank-looking rows they are. No reply draws a word of its own where it had none, `(empty reply)` follows the mark on each reply's first row, and the fields panel still counts six.

### Expected

- Every fixture draws the same open: the transcript on the first row of the terminal, with no row drawing the open bots, a conversation title or a message count. The conversation's title and its count stand in the fields panel the menu's `fields` entry opens, `title         did the nightly build for the payments service finish?` over `messages      12` on the failed fixture and `messages      6` on the empty one.
- The markdown fixture draws headings without hashes, bullets on `◦`, the nested item two cells further in, the ordered rows on their own numbers, the task rows on the sheet's `✓` and `○`, the blockquote behind its `▎` bar, the table as aligned columns over a rule and the `---` as one rule, with the bold, italic and code words in their own inks and no marker in a cell.
- The code fixture draws the `rust`, `python`, `typescript`, `yaml`, `bash`, `json` and `diff` blocks each in their own colouring, the untagged log block in the one block look, no fence row and no tag on screen, code lines kept at their indent and wrapped hard between characters at the 97-cell measure, and `Alt+H` taking the colour off and back on with the text unchanged.
- The long fixture breaks its paragraphs only between words, every continuation row at the message's text column, with the `  ↑ 200 lines above · PgUp` marker over the turns it shows.
- The wide fixture draws CJK, the flag, the family emoji, the keycaps and the skin tone two cells wide, the family emoji unbroken beside its text, the long no-space line broken at forty-eight CJK characters a row with no drift in the rows below, and the rocket alone on its reply's last row at the message's text column.
- Each scrolled window fills all 44 rows, its 40 conversation lines between the earlier marker row and the blank row over the jump marker, and is cut by line, so a row can be the middle of a turn with no mark in front of it. A `PgUp` moves a scrolled window 39 lines, one less than the 40 it draws, so the first line it drew before the key is the last line it draws after. The markdown and wide frames stand at the top of their conversations, so each opens on three blank rows with the day heading on the fourth. The markdown fixture's frames read `↑ 13 lines above` at rest and `↓ 2 newer messages` at the top, the code fixture's rest frame reads `↑ 52 lines above`, its first `PgUp` frame reads `↑ 13 lines above` and `↓ 4 newer messages`, and its second `PgUp` frame stands at the top with `↓ 6 newer messages`.
- The failed fixture draws `× failed: executor exited 1`, `? needs you: Deploy to staging now? (item 20261130T101500Z-1a2b3c4d)` and the redacted reply as text in a whole conversation that fits the 44-row window, and the fields panel naming `title         did the nightly build for the payments service finish?`, `messages      12`, `run           20261130T101805Z-f27b8d41` and `redacted      deploy-token`.
- The empty fixture draws `(empty reply)` for the empty reply and again for the whitespace reply, after the reply's mark at the message's text column, with the whitespace reply's two blank rows kept under it.
- The transcript read after the last screen prints `exit=0` and six messages: the three human questions and the three bot replies of the empty-reply fixture, with the empty text and the whitespace text stored unchanged.

### Evidence

Copy the frame each turn names: the markdown fixture's open rows and its rows after the `PgUp` press. The code fixture's open rows, its `Alt+H` state twice, and its rows after each of the two `PgUp` presses. The long fixture's open rows. The wide fixture's open rows and its rows after one `PgUp`. The failed fixture's open rows and the fields panel with its `title` and `redacted      deploy-token` rows in it. The empty fixture's open rows with both `(empty reply)` rows. Note the day headings and the earlier counts this run draws, and copy the whole transcript object with `exit=0` from step 8. On every scrolled frame, copy each marker row and the rows beside it, with the blank rows and the day heading of any frame that stands at the top of its conversation. On the code fixture's first `PgUp` frame, press `Up` once and confirm one older line enters at the top, every other line stands one row lower, and the window still fills all 44 rows. On a frame that stands at the top of its conversation, `Up` moves nothing.

### Pass / Fail

- **Pass**: the transcript opens on the first row with no row drawing the open bots, a title or a count, every row each turn names draws as named, the `Alt+H` toggle changes no character, the fields panel names `redacted      deploy-token` and the conversation's title, each scrolled window fills its rows, under the earlier marker its block names or, where the window stands at the top of its conversation, on three blank rows with the day heading on the fourth, one `PgUp` ends on a line the window drew before the key, one `Up` on a frame below the top moves its text down one row, and the read prints `exit=0` with the six messages of the last seeded fixture.
- **Fail**: a `#`, a bullet `-` or `*`, a backtick, a fence row, a `[x]` or `[ ]`, a table `|` or a `>` stands in a cell where the sheet draws its own mark, a wrap cuts a word or a wide cell, a row below a wide row drifts, a mark draws on the wrong state, a scrolled window draws fewer than its rows, puts a turn's mark on a row that does not open the turn, a `PgUp` from a scrolled window moves its text by other than one page, an `Up` or a `Down` moves it by other than one line, or an `Up` at the top of a conversation moves it at all, the fields panel names another secret, another title or another count, a row names another bot or counts a number, or the read holds another count or order.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, or when the release binary fails to build, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Read the crate table in the phase 003 spec before running any turn.
2. `bots: bot-unknown: pb-chat`: the checkout does not define the bot the config read names. Read `$W/checkout/bots/pb-chat/BOT.md` and the `exit=` of the enable step.
3. The transcript draws no row: the seed wrote no lines the read could parse. Read `$W/state/local%2Fbots-playbook/conversations/pb-chat.jsonl` and run the seed's `node` conversion by hand for the fixture the turn names.
4. A `#`, a bullet `-` or `*`, a backtick or a `[x]` reaches a cell: the pane drew the turn's text rather than its render. Read the `md` field of the row's `TextLine` and the branch of the reply line that takes it.
5. A paragraph row cuts a word or a wide cell: the wrap broke at the column instead of the last space. Read the wrap that walks glyphs and the text column it walks at.
6. The rows under a wide row start at another column: the width table gave a character the wrong cells. Read the width the pane measures and the blank cells the reply's lead pads.
7. The earlier count differs from the turn's number: the window is another height than the one this run drew, or it stands at another scroll step than the one the block names. Read the terminal's own size, then the rows the input and its footer lines take under the window, then press `End` and the turn's `PgUp` presses again to reach the step the block quotes.
8. The fields panel shows no `redacted` row: the newest bot message is not the redacted one, so another fixture is still seeded. Run the seed for `failed-turn.json` again, then reopen the screen.
9. A day heading names another day than the file's messages: the day line prints the day of each message's own `at` on the operator's clock, and no head row prints a time any more. Read the seeded line's `"at"` in `pb-chat.jsonl`, then compare it with the clock the machine reads.
10. The `messages` row in the fields panel counts another number: the file holds lines from another fixture. Count the lines in `pb-chat.jsonl` and compare them with the fixture the turn names.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `conversations/chat-fixture-transcripts-render.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs` | The turn rows: the head row, empty unless a second speaker talks, the turns' marks, the three-cell lead and the failed and needs-you marks a reply's own text chooses |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs` | The line a send in flight draws as a fixed row above the input, with blank rows above and below it, absent here because no turn is sent |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs` | The role each mark draws in, and the sheet's list glyph that replaces every bullet and task marker |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/highlight.rs` | The per-tag tokenizer and the token looks the fenced blocks draw in |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/detail_block.rs` | The chat fields panel, its label column and the redacted line it names |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/scroll_marker.rs` | The earlier and newer markers and the counts they name |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/text/markdown.rs` | The parse of every block kind, the fenced blocks and the glyph wrap |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | The text column, the transcript lines and the scrolled window the page draws |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | The order the transcript window, the notice row, the composer and the footer lines draw in |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/read.rs` | The transcript read the screen and the shell both make |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/fixtures/conversations/` | The six seeded transcripts and their README |

The message keys, with `by` carrying the human actor and `by: "bot"` a bot message, are [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/002-conversation-runtime-and-chat-verb/spec.md:153]. The transcript envelope the read prints is [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/002-conversation-runtime-and-chat-verb/spec.md:156]. The `failed: ` and `needs you: ` prefixes a parked or failed run writes are [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/010-conversations/002-conversation-runtime-and-chat-verb/spec.md:157]. The docked chat fields the menu's `fields` entry opens on the bot page are [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/spec.md:113]. The marks, the hang and the head row are drawn in `bar_line`, `reply_line` and `head_line` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs`, and the mark a failed or parked text chooses in `reply_mark`. The per-mark looks are in `md_spans` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs`, the parse is `render` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/text/markdown.rs`, the fenced block lines `block_lines` there and the glyph wrap `wrap_glyphs` there. The text column and the transcript lines are `text_column` and `chat_lines` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs`, the window with its markers `rest_window` and `scrolled_window` there, the fields panel `chat_detail` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/detail_block.rs` with its redacted line named by `redacted_name`, and the transcript read `chat_transcript` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/read.rs`.

---

## 5. SOURCE METADATA

- Group: Conversations
- Playbook ID: BOT-086
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `conversations/chat-fixture-transcripts-render.md`
