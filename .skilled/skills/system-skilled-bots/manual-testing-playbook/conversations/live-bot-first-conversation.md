---
title: "BOT-087 -- The first live conversation through the screen"
description: "This scenario proves that a first chat send from the composer to a real model draws the working line with a counting elapsed label, lands one non-empty bot turn in the transcript, and leaves a two message transcript and a dispatch receipt that names the route `opencode-go/deepseek-v4.1-flash`."
version: 1.0.20.0
---

# BOT-087 -- The first live conversation through the screen

This document is the execution contract for `BOT-087`. It names the keys, the rows and the record it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary, makes a throwaway world holding one bot whose runtime is `cli-pi` with `model: opencode-go/deepseek-v4.1-flash`, and opens the screen with a scratch state root pinned inside that world. The screen opens on the bot page with the bot chosen and the composer holding the keys, so the operator types `Reply with one short sentence: what is a terminal UI?` and presses `Enter` with no other key first. The call behind that send is a real model call, so the working line stands as a fixed row above the input, with one blank row above it and one blank row below it at this height of 24 rows, while it counts whole seconds. When the call returns, one bot turn lands under the operator's, and the reads after exit hold the same two messages in the conversation file and the composed route in the dispatch receipt beside the run record.

Under the frame the send is one `bots chat pb-live --message -` run. That child writes `· pb-live · working…` on its stderr and the reply as `pb-live › <reply>` on its stdout, and the screen draws neither, because its own working line and its own turn carry both. The screen drops that progress line, and it keeps no line of the executor's own as the send's warning: a send's notice carries only the first line the bots CLI wrote itself, marked `bots: `, so a send that lands clean draws no notice row at all.

### Why This Matters

Every other chat scenario in this group answers from the shipped stub executor, which replies `stub done` inside one frame. That stub proves the rows and the count, and it cannot prove the working line, because the line stands for less than a tick. It also cannot prove that the bot reaches a model at all: a send that dies on a missing credential, a refused model id or an absent provider route draws a refusal that a stub never draws. The difference matters because the working line is the only row that tells a slow bot from a stuck screen, and an operator who cannot tell those apart either waits on a dead send or sends again over a live one. A real call also puts the evidence where it belongs: the conversation, the run record and the dispatch receipt are written under the root the world pins, and the receipt carries the selector the runtime composed, so the operator can read back which route answered without trusting the screen. That is the difference between a screen that answers and a screen that answers through the provider the bot named.

---

## 2. SCENARIO CONTRACT

- Objective: Prove a first chat send from the composer to a real model draws the working line with a counting elapsed label, lands one non-empty bot turn in the transcript, and leaves a transcript of two messages plus the route `opencode-go/deepseek-v4.1-flash` in the state the world holds, with no bots state written to the operator's real root.
- Real user request: `Talk to my bot for real from the screen, show me its answer, and show me the evidence that says which model it called.`
- Prompt: `Talk to my bot for real from the screen, show me its answer, and show me the evidence that says which model it called.`
- Expected execution process: build the binary, make the world with the live bot, run the three preconditions on the `pi` CLI, open the screen on the bot page with the composer holding the keys, type the question, press `Enter` once, watch the working line and then the reply land, leave with `Ctrl+D` twice, then read the transcript as JSON and the state of the world from the shell.
- Expected signals: the composer row a bare `❯` between its two accent rules. The working line ` ✻ Working… (<elapsed>)` while the call is out, with an elapsed count that grows. The operator's turn as the row ` ❯ Reply with one short sentence: what is a terminal UI?` that opens on the prompt mark, then one bot turn whose row opens on the round reply mark `●` above a non-empty reply, closing with the line ` ✻ Turn took <n>s (HH:MM)` under it. `Second Ctrl+D quits` on the first exit key. `exit=0` on the transcript read with two messages whose `"role"` values are `human` then `bot`. `exit=0` on both state listings, with the identity folder inside each, and one `opencode-go/deepseek-v4.1-flash` line from the route search.
- Desired user-visible outcome: the operator watches a real model answer without the screen going quiet, then reads the same exchange in the saved conversation and the route the run used, with their own bots state untouched.
- Pass/fail: PASS if a non-empty bot reply lands in the transcript, the transcript read exits zero with two messages whose roles are `human` then `bot`, and the state under the world yields the route `opencode-go/deepseek-v4.1-flash`. FAIL if no reply lands, the reply is empty, the transcript holds another count, order or role, the route is absent from the world, or the conversation, record or receipt landed outside the world. The wording of the reply is not graded.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Talk to my bot for real from the screen, show me its answer, and show me the evidence that says which model it called.`

> **A real terminal only.** Run this from a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a chat send whose ancestry names an executor.

> **A live model.** `pb-live` declares `runtime: {kind: cli-pi, model: opencode-go/deepseek-v4.1-flash}`, and the cli-pi command builder maps that id to the provider `opencode-go` and composes the two segment selector `opencode-go/deepseek-v4.1-flash`, so each send is one short model call to that route. The reply takes several seconds, which is what makes the working line readable, and the call needs network access. What the model answers is not graded beyond being non-empty.

> **Scratch state root.** `penv` pins `SKILLED_BOTS_STATE_ROOT` to `$W/state`, and `$W/checkout/bots/config.json` names `$W/state` and `$W/skilled`, so the conversation, the run record, the receipts and the run folder all land inside the world. `HOME` is left exactly as it is, because the child authenticates from the operator's own Pi config directory, which the runtime's env filter passes through. So a real login is used, and `pi` may write its own session files where it keeps them, while no bots state is read from or written to the operator's real root. The one argument outside the world is `--skilled-tree`, which only tells the screen where `bots.cjs` lives.

> **Preconditions.** Run these in the shell that will run the screen, and record each: `command -v pi` prints a path; `pi auth check --provider opencode-go` prints `ready`; and `pi --list-models deepseek-v4.1-flash 2>/dev/null | grep -c '^opencode-go'` prints `1`, so that provider's catalog carries the model this bot names. Judge the send itself by its output text and never by an exit code alone, because the cli-pi packet recorded the same unauthenticated dispatch exiting `0` on one run and `1` on another, and a run that prints `No API key found for the selected model` never reached a model.

> **The size matters.** Open the screen at 80 columns by 24 rows, and the page holds all 24 rows of the terminal, since a conversation takes the whole terminal. On a conversation page the composer stands between its two accent rules at every height, so it is never one bare row, at 92x12 and 24x8 included. One blank row stands above the composer's top rule from 24 rows on. Under 24 columns or 8 rows the screen draws the too-small line in whichever form fits: `Too small <cols>x<rows> · needs 24x8 · Ctrl+D Exit`, then `Too small · Ctrl+D Exit`, then `Ctrl+D Exit` alone. The rows this scenario reads need the room.

### Commands

Run from the repository root in a POSIX shell. One block, three turns: the block builds the binary and the world once, opens the screen, then reads the transcript and the state once the screen has exited. The second block removes the world.

```bash
# 1. Build the binary once, then a throwaway world with one live chat bot.
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/app/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-live" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-live\ntrigger: {kind: manual}\nruntime: {kind: cli-pi, model: opencode-go/deepseek-v4.1-flash}\nsandbox: read-only\nisolation: shared\ndelivery: local-only\nbudget: {maxIterations: 1, maxDurationMinutes: 5, timeoutSeconds: 180}\n---\nYou are a test chat bot. Answer the chat message briefly. Do not run tools or edit files.\n' > "$W/checkout/bots/pb-live/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "live chat bot"
penv() { env SKILLED_BOTS_STATE_ROOT="$W/state" "$@"; }
pbots() { penv "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout"; }
pui() { penv TERM="${TERM:-xterm-256color}" "$UI" --repo "$W/checkout" --skilled-tree "$REPO_ROOT" "$@"; }
command -v pi; echo "exit=$?"
pi auth check --provider opencode-go; echo "exit=$?"
pi --list-models deepseek-v4.1-flash 2>/dev/null | grep -c '^opencode-go'; echo "exit=$?"
pbots enable pb-live >/dev/null 2>&1; echo "exit=$?"
# 2. Open the screen. Do the turns below in it, then press Ctrl+D twice to leave.
pui
# 3. Read what the scenario changed: the two messages, then the state and the route the run used.
pbots chat pb-live --transcript --json; echo "exit=$?"
ls "$W/state"; echo "exit=$?"
ls "$W/skilled/.skilled/skills/.state/system-skilled-bots"; echo "exit=$?"
grep -rho 'opencode-go/deepseek-v4.1-flash' "$W/state" | sort -u; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f penv pbots pui
```

### Turn 1 -- the screen opens on the chat with the composer holding the keys

- Action: in the shell where step 1 defined `pui`, run `pui`, and look at the bot page once the first reads have landed.
- Expected: the screen opens on the bot page, and the transcript opens on the first row of the terminal. The page draws no caption, so neither the count of a conversation that holds no message nor the conversation's title stands on a row.
- Expected: the start header opens the page on its first rows while the transcript holds no turn: a blank row, the name `bots`, the key rows `/` for commands, `/bots` to see 1 bot, `Ctrl+N` to open the next bot that needs you, `Ctrl+T` to read each step and `Ctrl+D` twice to leave, then the line `pb-live has no conversation yet. Write a message to start one.`
- Expected: the composer's row, between its two accent rules, reads a bare `❯`. Typing goes to `pb-live` with no key pressed first.

```text
 bots

 /           for commands
 /bots       to see 1 bot
 Ctrl+N      to open the next bot that needs you
 Ctrl+T      to read each step
 Ctrl+D      twice to leave

 pb-live has no conversation yet. Write a message to start one.

❯
```

The start header opens the page on its first rows while the transcript holds no turn, so the block above quotes the header's rows and the composer row rather than the rows between them.

### Turn 2 -- the question goes out to the model and one answer lands

- Action: with the composer focused, type `Reply with one short sentence: what is a terminal UI?` and press `Enter` once, then watch the page until the reply lands. The `?` at the end is a letter here, because `?` opens help only while the draft holds no text.
- Expected: while typing, the composer draws the draft as it was typed, `❯ Reply with one short sentence: what is a terminal UI?`, in place of the bare prompt.
- Expected: while the call is out, the working line stands as a fixed row above the input, with one blank row above it and one blank row below it at this height of 24 rows: ` ✻ Working… (<elapsed>)`, with no clock in front of the star. It does not scroll with the transcript. The star steps through `✻ ✽ ✶ ✢` every 250 ms and the time in brackets counts whole seconds since the send, so a live call shows `(0s)`, then `(1s)`, `(2s)` and up. Record the largest count you see: a screen that reaches only `(0s)` never drew a second tick.
- Expected: the composer keeps the keys and reads a bare `❯` while the send is out, and `Enter` queues a typed line.

```text
 ✻ Working… (<elapsed>)
```

- Expected: the operator's turn stands at once when the send goes out, before the bot's file holds the message, opening on the prompt mark as ` ❯ Reply with one short sentence: what is a terminal UI?` with the quiet mark `sending…` at its right end while the send is out. When the call returns the same turn stands where it stood.
- Expected: one bot turn follows, opening on the round reply mark `●`, its non-empty text answering the question in one or two sentences, and the turn closes with the line ` ✻ Turn took <n>s (HH:MM)` under the reply. A run that fails instead closes with ` ✻ Turn failed after <n>s (HH:MM) · /ask why for the reason`, and a stored bot text that begins `failed: ` draws as a turn opening on the failed mark `×`.
- Expected: the conversation's title derives from its first human line, because the list read titles a conversation that way, and that title never stands on a row. The count of two is proved by the transcript read in step 3.

```text
 ❯ Reply with one short sentence: what is a terminal UI?

 ● <the model's one or two sentences>

 ✻ Turn took <n>s (HH:MM)
```

- Expected: once the page has read the run, the turn closes with the line ` ✻ Turn took <n>s (HH:MM)` under the reply, and the brackets hold the step count beside the clock, `(<n> steps · HH:MM)`, while the steps are read and the row is wide enough.
- Expected: a body this short draws from the top of the transcript, so these rows stand at the top of the page with the spare blank rows under them, rather than just above the blank row over the composer's top rule.
- Expected: no notice row stands above the blank row that parts the body from the composer's top rule. A landing send draws no line there: the progress line the child prints is dropped, the `[executor-audit] child stdout <N> bytes, not echoed` note the run writes on stderr is a diagnostic of a send that went through and is dropped too, and only a line the bots CLI wrote itself, which starts `bots: `, may stand on the row. Record whether no notice row stands, and record its exact words if one does, because a line of the executor's own there is a failure of the send's notice path.

### Turn 3 -- the screen is left and the run is read back

- Action: press `Ctrl+D` twice, the second press while the exit hint stands, then run the reads of step 3 in the shell.
- Expected: the first `Ctrl+D` draws `Second Ctrl+D quits` on the first footer line and the screen stays open, and the second closes the screen with the shell prompt back. The draft is empty after a landed send, so the hint is that short form rather than `Second Ctrl+D quits and drops the unsent draft to pb-live`.
- Expected: the transcript read prints one JSON object with `exit=0`, carrying `"version": 1`, `"conversationId": "pb-live"` and a `messages` array of two entries in the order they were appended.
- Expected: the first entry carries `"role": "human"`, a `"text"` equal to the question typed, the operator's own account name in `"by"` and `"runId": null`, because a human message belongs to no run. The second carries `"role": "bot"`, a non-empty `"text"`, `"by": "bot"` and a `"runId"` naming the run the message answered.
- Expected: `ls "$W/state"` prints `exit=0` with the identity folder `local%2Fbots-playbook` among the entries, so the conversation, the run record and the receipts sit under the root the world pinned.
- Expected: `ls "$W/skilled/.skilled/skills/.state/system-skilled-bots"` prints `exit=0` with the same identity folder, so the run folder landed in the skilled tree the world's config names and not in the checkout you ran from.
- Expected: the route search prints `exit=0` with the single line `opencode-go/deepseek-v4.1-flash`, because `sort -u` folds the matches. The match lives in the dispatch receipt the runtime wrote beside the run record, in that receipt's `args`, which is where the composed selector is written. The run record's own `posture.model` records the model the bot declared, `opencode-go/deepseek-v4.1-flash`, while the receipt carries the composed route selector.

### Expected

- The composer row a bare `❯` between its two accent rules on the first landed frame, and the start header's notice `pb-live has no conversation yet. Write a message to start one.` naming `pb-live`.
- The working line ` ✻ Working… (<elapsed>)` for the frames the call is out, with one blank row above it and one blank row below it at 24 rows, and an elapsed count that reaches past `(0s)`.
- The operator's turn as the row ` ❯ Reply with one short sentence: what is a terminal UI?` that opens on the prompt mark and carries `sending…` at its right end while the call is out, then one non-empty bot turn on the row that opens on the round reply mark `●`.
- No notice row standing above the blank row over the composer's top rule after the landed send, with no line the executor wrote on it.
- `Second Ctrl+D quits` on the first press, the shell prompt after the second, and `exit=0` with two messages, `human` then `bot`, from the transcript read.
- `exit=0` from both state listings, with the identity folder `local%2Fbots-playbook` inside each, and one `opencode-go/deepseek-v4.1-flash` line from the route search.

### Evidence

Copy the frame that catches the working line with its elapsed count, and note the largest count it reached. Copy the frame with both turns, the operator's row opening on the prompt mark `❯` and the reply's row opening on the round reply mark `●`, and note whether no notice row stood. Copy the whole transcript object with `exit=0`, and note the account name the human message carries against the operator's own login and the run id the bot message carries. Copy the three precondition outputs. Copy both state listings and the route line with their exits, and name the receipt file the route was found in when you open it: the route sits in `args`, beside the read-only tool allowlist the run's `sandbox: read-only` adds.

### Pass / Fail

- **Pass**: the composer holds the keys on `pb-live`, the working line draws with an elapsed count that grows, a non-empty bot reply lands on the round reply mark with no notice row and no row naming the open bots, the transcript read exits zero with two messages whose roles are `human` then `bot`, and the state under the world yields `opencode-go/deepseek-v4.1-flash`.
- **Fail**: the send draws no turn, the reply is empty or missing, the working line never counts past `(0s)`, a turn names another bot than `pb-live`, the transcript holds another count, order or role, the route is absent from `$W/state`, or the conversation, record or receipt landed outside the world.
- **Skip**: only when there is no interactive terminal, when `cargo` is missing, when the release binary fails to build, when `pi` is not on `PATH`, when `pi auth check --provider opencode-go` does not print `ready`, when `pi --list-models deepseek-v4.1-flash` lists no `opencode-go` row, or when the host has no network access, naming the missing piece as the blocker and the environment as the cause.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Check that the checkout holds `.skilled/skills/system-skilled-bots/app/` before running any turn.
2. `cli-pi executor unavailable: command -v pi failed`: the child never started, because the `pi` binary is not on the `PATH` the send inherits. Run `command -v pi` in the same shell as the screen, then in a `penv` subshell, because `penv` sets no `PATH` of its own.
3. `No API key found for the selected model`: the child reached pi and pi had no credential for `opencode-go`. Read the run's own output text, never the exit code, then run `pi auth check --provider opencode-go` and log in again before the next send.
4. A refusal or a failed dispatch naming `cli-pi model ... is not in the enforced allowlist`, `executor-kind-not-allowed`, `posture-unhonorable` or `executor-config-invalid`: the bot's runtime or sandbox is refused before any model call. Read `$W/checkout/bots/pb-live/BOT.md` against the roster and the sandbox values the runtime accepts.
5. No turn draws: the send was refused or it failed before the append. Read the notice row, then the transcript read in the shell, and read the run folder's state log under `$W/skilled/.skilled/skills/.state/system-skilled-bots/`.
6. The operator's turn draws and no reply follows it: the run failed or parked. Read the notice row, then the transcript, where a bot message beginning `failed: ` or `needs you: ` is the outcome the run wrote, and the record's `exit.reason` is the same fact.
7. A turn that opens on `×` stands where the reply belongs: the stored bot text begins `failed: `, so the run failed and the text is that failure, and the run closes with its failed closing line. Read the record's `exit.class` and the run's state log rather than sending again.
8. The notice row draws a line the executor wrote, such as `× [executor-audit] child stdout <N> bytes, not echoed` or pi's `Warning: No project session found with id '<id>'`, after a send that appended both messages: only the first line the bots CLI wrote itself, which starts `bots: `, may stand there, so an executor line is a failure of the send's notice path. Do not press `Enter` to send again, because the two messages are already there and the empty draft sends nothing. Report the row against the notice's warning path.
9. The reply lands and the route search prints nothing: the search read another root, which almost always means `W` is unset or was reset in a second shell. Re-run `echo "$W"` and the route search in the shell that built the world, then read `PI_MODEL_PROVIDERS` in the fan-out command builder, because a model with no provider mapping is refused before dispatch and a landed reply cannot come from a refused model.
10. The route is present and the run folder is missing from `$W/skilled/.skilled/skills/.state/system-skilled-bots`: the checkout's config did not name the world's skilled tree, so the run landed beside the checkout. Read the `skilledTree` key of `$W/checkout/bots/config.json`.
11. `bots: bot-unknown: pb-live`: the checkout does not define the bot the config read names. Read `$W/checkout/bots/pb-live/BOT.md` and the `exit=` of the enable step.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `conversations/live-bot-first-conversation.md` | Canonical per-feature execution contract |
| [../../skilled-bot-execution/feature-catalog/conversations/bot-conversations.md](../../skilled-bot-execution/feature-catalog/conversations/bot-conversations.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/components/working_line.rs` | The working line a live call draws for as long as it runs as a fixed row above the input, with one blank row above it and one blank row below it from 24 rows on, the elapsed count in brackets in the line, and its test for `(3s)` |
| `.skilled/skills/system-skilled-bots/app/src/components/composer.rs` | The bare prompt row the composer draws at rest and while a send is out, between its two accent rules |
| `.skilled/skills/system-skilled-bots/app/src/components/turn.rs` | The marks a turn opens on, the round reply mark and the failed mark for a text that begins `failed: ` |
| `.skilled/skills/system-skilled-bots/app/src/components/welcome.rs` | The start header a page with no turn opens on, its key rows and its notice |
| `.skilled/skills/system-skilled-bots/app/src/components/timeline_event.rs` | The closing line under a turn, `Turn took <n>s (HH:MM)` and the failed form with its `/ask why` tail |
| `.skilled/skills/system-skilled-bots/app/src/cli/write.rs` | The send the screen runs, the progress line it drops and the warning it keeps |
| `.skilled/skills/system-skilled-bots/app/src/update/chat.rs` | The send, the empty draft that sends nothing and the read the landing issues |
| `.skilled/skills/system-skilled-bots/app/src/state/timeline.rs` | The elapsed count the working line names (`run_length`) |
| `.skilled/skills/system-skilled-bots/app/src/state/chat.rs` | The notice row's key |
| `.skilled/bin/bots.cjs` | The chat verb, the progress line, the printed reply and the transcript read |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | The cli-pi command, its model provider map and the selector it composes |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | The dispatch receipt, its `args` and the child stdout audit line |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | The pinned state root, the identity folders and the run root |

The star frames are in `SHEET` in `.skilled/skills/system-skilled-bots/app/src/style/sheet.rs` and the 250 ms tick is `WORKING_TICK` in `.skilled/skills/system-skilled-bots/app/src/event.rs`. The selector the route is composed from is built by `buildPiLineageCommand` from `PI_MODEL_SELECTORS` and `PI_MODEL_PROVIDERS` in `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`.

---

## 5. SOURCE METADATA

- Group: Conversations
- Playbook ID: BOT-087
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `conversations/live-bot-first-conversation.md`
