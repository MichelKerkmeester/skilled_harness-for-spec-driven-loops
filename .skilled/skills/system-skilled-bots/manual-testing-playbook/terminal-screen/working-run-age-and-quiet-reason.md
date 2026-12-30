---
title: "BOT-192 -- A working run's age stands on its list row and a held bot says it needs a look"
description: "This scenario proves that the bots list dates a working bot on its row with the age at the right edge, that a run that died while its executor child still holds the bot reads `needs a look` beside its status word, and that the working bot wears the reply dot `●` in the list while the run's own line in the talk opens on the star `✻`."
version: 1.0.11.0
---

# BOT-192 -- A working run's age stands on its list row and a held bot says it needs a look

This document is the execution contract for `BOT-192`. It names the world, the keys and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with two bots that each run once, so the status read knows them. The world then seeds the runtime's own live-run record: `pb-work` is a run still at work, dispatched 43 minutes ago, whose stdout log last grew six minutes ago. `pb-held` is a run that died while its executor child still works in a process group of its own. The screen reads both through the same `bots activity --json` a live dispatch feeds, and the timeline read builds the page's run entries from that same activity read, with the reason and the detail passed through.

With the screen open at 140 columns by 40 rows the first read chooses `pb-held` for the page, the first bot in attention order. With `Option+S` the bots list opens in the place of the input, with the transcript above it, under its title row `Bots (2)`. The list draws no group headings: both bots stand as flat rows in attention order, `pb-held` picked first with the `›` mark. Each bot's row carries the reply dot `●` a working bot wears, its name, the status word `Working` and the age `for 43m` at the right edge, and `pb-held`'s row adds `needs a look` beside the status word in the quiet ink, because a dead run's leftover child is the list's one warning. The page of `pb-held` draws no working line above the input, because a run with a reason has lost its runner. Its talk holds the run's detail line in the message column, reading `child pid … of a run that died holds the bot until …; bots stop pb-held ends it now`, and one quiet line closes the run under it, reading ` ✻ Working 43m (HH:MM) · leftover-child`. Two `Ctrl+D` presses leave the screen.

The quiet word has no surface on this one screen: `components/activity_row.rs` still builds a `quiet <span>` word, and nothing outside that module calls it, so neither the list nor the page prints one. This scenario therefore asserts no quiet word and would fail if one appeared.

### Why This Matters

A run at work and a run whose output has stopped look alike unless the row counts the span from the dispatch at its right edge. A run whose child outlived it looks like live work unless the row says `needs a look` beside its status word. The bot's row counts the span at its right edge and says `needs a look` where a dead run's child still holds the bot, and the page says the same reason on the line that closes the run.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the bots list dates a working bot on its row with the age at the right edge, says `needs a look` beside the status word of a bot whose dead run still holds it, draws the reply dot `●` on a working bot's row, and leaves the quiet word off the screen because nothing draws it.
- Real user request: `Tell me how long each run has worked and which one still holds its bot after it died.`
- Prompt: `Tell me how long each run has worked and which one still holds its bot after it died.`
- Expected execution process: build the binary, make the world, run both bots once, seed one working run and one dead run whose child still works, open the screen at 140x40, open the bots list with `Option+S` and read its two bots, walk the list with `Down` and `Up` to `pb-work` and back, press `Enter` to open the held bot's page, read its run's lines, then leave with `Ctrl+D` twice.
- Expected signals: the list opens in the place of the input under its title row `Bots (2)` with no group headings, `pb-work`'s row carrying the reply dot `●`, the status word `Working` and the age `for 43m` at the right edge, and `pb-held`'s row carrying `needs a look` beside its status word with `for 43m` at the right edge, the news in the quiet ink. `Down` and `Up` move the picked row. After `Enter` the list closes and the page's talk draws the run's detail line and then the closing line ` ✻ Working 43m (HH:MM) · leftover-child`, and no working line stands above the input. No line carries a `quiet` word. Two `Ctrl+D` presses leave the screen.
- Desired user-visible outcome: the operator reads at a glance how long each run has worked and which bot a dead run's child still holds.
- Pass/fail: PASS if every line above is drawn in its turn. FAIL if a working bot's row carries no age, the held bot's row names no look, a working bot's row wears any mark but the reply dot `●`, a `quiet` word appears on the list or the page, or the run's closing line carries no `✻`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Tell me how long each run has worked and which one still holds its bot after it died.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **A seeded record, not a model.** The last step before the screen writes the runtime's own live-run record: one lease side file and stdout log for the working run, and one for a run that died while its child still works. No model is called. `bots activity --json` reads the record exactly as it reads a live dispatch, so the screen draws the same fields it draws from a real run.

> **The spans move with the clock.** The seed stands 43 minutes 5 seconds of work behind the screen's first read, so the first minute reads `43m`. A read a minute later draws the next minute on both bots.

> **The size matters.** Open at 140 columns by 40 rows, so the list's rows draw whole: at that width a row carries the status word, `needs a look` and the age `for 43m` on one line.

### Commands

Run from the repository root in a POSIX shell. The first block builds the binary, makes the world and opens the screen, the second removes the world.

```bash
# 1. Build the binary once, then a throwaway world.
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/app/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
# bot <id>: one quick run so the status read knows the bot; the record the screen reads is seeded below.
bot() {
  mkdir -p "$W/checkout/bots/$1"
  printf -- '---\nid: %s\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nWrite the seeded note.\nSTUB:say=seeded\n' "$1" > "$W/checkout/bots/$1/BOT.md"
}
bot pb-work
bot pb-held
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
for b in pb-work pb-held; do "$W/pbots" enable "$b" >/dev/null 2>&1; "$W/pbots" run "$b"; echo "exit=$?"; done
# Seed the runtime's own live-run record: one run at work for 43 minutes, and one run that died
# while its executor child still holds the bot.
"$NODE" - "$W" <<'NODE'
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const world = process.argv[2];
const identity = 'local/bots-playbook';
const key = encodeURIComponent(identity);
const leases = path.join(world, 'state', key, 'leases');
const runs = path.join(world, 'skilled', '.skilled', 'skills', '.state', 'system-skilled-bots', key, 'runs');
fs.mkdirSync(leases, { recursive: true });

const now = Date.now();
const dispatchedAt = new Date(now - 43 * 60_000 - 5_000).toISOString();
const quiet = new Date(now - 6 * 60_000 - 5_000);

function log(run, bytes) {
  const folder = path.join(runs, run);
  fs.mkdirSync(folder, { recursive: true });
  const file = path.join(folder, 'stdout.log');
  fs.writeFileSync(file, 'x'.repeat(bytes));
  fs.utimesSync(file, quiet, quiet);
  return folder;
}

function side(bot, run, record) {
  fs.writeFileSync(path.join(leases, `${bot}.${run}.lock.run.json`), `${JSON.stringify(record, null, 2)}\n`);
  fs.writeFileSync(path.join(leases, `${bot}.${run}.lock`), `${JSON.stringify({ owner_pid: record.ownerPid })}\n`);
}

const owner = spawn('sleep', ['3600'], { detached: true, stdio: 'ignore' });
owner.unref();
side('pb-work', 'r-work', {
  ownerPid: owner.pid,
  acquireNonce: 'playbook',
  seed: { identity, botId: 'pb-work', runId: 'r-work', dispatchedAt, evidence: { runFolder: log('r-work', 2048) } },
});

const child = spawn('sleep', ['3600'], { detached: true, stdio: 'ignore' });
child.unref();
side('pb-held', 'r-held', {
  ownerPid: 2147483646,
  acquireNonce: 'playbook',
  seed: { identity, botId: 'pb-held', runId: 'r-held', dispatchedAt, evidence: { runFolder: log('r-held', 1024) } },
  child: { pid: child.pid, pgid: child.pid, startToken: null, deadline: new Date(now + 3_600_000).toISOString() },
});

fs.writeFileSync(path.join(world, 'pids'), `${owner.pid}\n${child.pid}\n`);
console.log(`seeded: working owner ${owner.pid}, leftover child ${child.pid}`);
NODE
"$W/pbots" activity --json > "$W/activity.json"; echo "exit=$?"
"$NODE" -e '
const a = JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8"));
const now = Date.now();
for (const group of a.groups) for (const row of group.rows) if (group.id === "working") {
  const worked = Math.floor((now - Date.parse(row.at)) / 60000);
  console.log(`working ${row.botId} ${worked}m reason=${row.reason ?? "-"}`);
}' "$W/activity.json"; echo "exit=$?"
# 2. Open the screen at 140 columns by 40 rows. Do the turns below, then press Ctrl+D twice.
"$W/pui"
```

```bash
# Last. End the two seeded sleepers and remove the throwaway world.
kill "$(sed -n 1p "$W/pids")" "$(sed -n 2p "$W/pids")" 2>/dev/null
rm -rf "$W" && unset -f bot
```

### Turn 1 -- the list dates both working bots

- Action: wait for the first reads to land, with no key pressed. The first read chooses `pb-held` for the page, the first bot in attention order, and the composer takes the keys. Then press `Option+S` to open the bots list in the place of the input.
- Expected: the list stands in the place of the input with the transcript above it, under its title row `Bots (2)`. It draws no group headings: both bots stand as flat rows in attention order.
- Expected: `pb-held` stands first and carries the `›` pick mark, and `pb-work` stands under it.
- Expected: the `pb-work` row carries the reply dot `●` and its name, the status word `Working` and the age `for 43m` at the right edge, with no news beside the status word, because the activity read names no step for the run.
- Expected: the `pb-held` row carries the reply dot `●` and its name, the status word `Working` with `needs a look` beside it after a separator in the quiet ink, and the age `for 43m` at the right edge.
- Expected: the keys line under the title row reads `type to search · ↑↓ move · Enter open · / actions · Esc close`, with a blank row, the search row and another blank row between it and the first bot row.

### Turn 2 -- the held bot's page names the run's detail and its closing line

- Action: with the list open, press `Down` and read the pick, then press `Up` to come back. Then press `Enter` with `pb-held` picked.
- Expected: the first press moves the pick mark to `pb-work`'s row and the second moves it back to `pb-held`'s.
- Expected: after `Enter` the list closes and the page of `pb-held` holds the keys. The tab keys bind only while more than one tab is open, and this world opens one, so `Ctrl+Left`, `Ctrl+Right` and `Ctrl+W` do nothing here.
- Expected: no working line stands above the input, because a run with a reason has lost its runner and the working line stands only for a run without one.
- Expected: the talk holds the run's detail line in the message column in the hint ink, reading `child pid <pid> of a run that died holds the bot until <deadline>; bots stop pb-held ends it now`, with the leftover child's pid and deadline from the seed line. At 140 columns it is one row cut with `…` before its end.
- Expected: one quiet line closes the run under the detail line, reading ` ✻ Working 43m (HH:MM) · leftover-child`: the star, the words, the clock the run began at in brackets, and the reason after a separator. No line of the page carries a `quiet` word.
- Expected: with `Option+S` again the list keeps `pb-held`'s row reading `● pb-held` with `Working · needs a look` and `for 43m` at the right edge.

### Turn 3 -- leave the screen

- Action: press `Ctrl+D` twice.
- Expected: the first press leaves the screen open and puts `Second Ctrl+D quits` on the first quiet footer line under the input. The second press closes the screen and the shell comes back.

### Expected

- The list stands in the place of the input under its title row `Bots (2)` and draws no group headings.
- `● pb-work` with `Working` and `for 43m` at the right edge.
- `● pb-held` with `Working · needs a look`, the news in the quiet ink, and `for 43m` at the right edge.
- The page draws no working line above the input, and its talk draws the run's detail line and then ` ✻ Working 43m (HH:MM) · leftover-child`.
- No `quiet` word stands on the list or the page.

### Evidence

Copy the list at Turn 1, the whole frame at Turn 2 with the detail line and the closing line, and the shell after the second `Ctrl+D`. Keep the two `run` lines and their `exit=0`, and the seed line with the owner and child pids.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: a working bot's row carries no age, the held bot's row names no look, a working bot's row wears any mark but the reply dot `●`, a `quiet` word appears on the list or the page, or the screen stays open after the second `Ctrl+D`.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, or the CLI refusing with `child-write-refused` or exit 3 because the world was built inside an AI session, naming the blocker.

### Failure Triage

1. No working row: the seeded lease's owner is no longer alive, so the runtime drops the run. Rerun the seed block and open the screen again.
2. The span reads `?` or `0s`: the seeded `dispatchedAt` did not parse or stands ahead of the screen's clock. Rerun the seed block.
3. No `needs a look` on the held bot's row: the leftover child's group has ended, so the runtime no longer reports the run's reason. Rerun the seed block and read the screen again.
4. No list opens on `Option+S`: the status read named no bot, so there is no list to open. Read `"$W/pbots" status --json` for the bot rows.
5. The closing line names no `leftover-child`: the activity read has not reported the dead run's reason yet. Wait one more poll and read `"$W/pbots" activity --json` for the row's reason.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/working-run-age-and-quiet-reason.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | `news` chooses `Working` or `NeedsLook`, `row_time` reads the span as `for 43m`, and `bot_line` draws the pick mark, the reply dot, the name, the status word, the news and the age at the right edge |
| `.skilled/skills/system-skilled-bots/app/src/components/activity_row.rs` | `reason`, which the list reads for the look, and `quiet`, which nothing outside the module calls |
| `.skilled/skills/system-skilled-bots/app/src/state/attention.rs` | `QUIET_MS`, `quiet_for` and `working_row` judge the silence and the fresh live run |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_panel.rs` | `list_lines` and `list_window` draw every bot once as a flat row and mark the picked bot |
| `.skilled/skills/system-skilled-bots/app/src/components/timeline_event.rs` | `event_line` and `closing_row`, the run's detail line in the talk and the quiet line that closes the run with its clock and reason |
| `.skilled/skills/system-skilled-bots/app/src/state/tabs.rs` | The open bots' order, which the tab keys walk and close while more than one tab is open |
| `.skilled/skills/system-skilled-bots/backend/lib/activity.ts` | The live row's `dispatchedAt`, `progress.lastOutputAt` and `leftover-child` reason and detail |
| `.skilled/skills/system-skilled-bots/backend/lib/timeline.ts` | `runEntries` builds the page's run entries from the activity read, with the reason and the detail passed through |
| `.skilled/skills/system-skilled-bots/backend/lib/status.ts` | `liveRunsFor` reads the lease side file's seed and progress |
| `.skilled/skills/system-skilled-bots/backend/lib/run-control.ts` | `readRunProgress` dates the log's last growth and `leftoverChildOf` finds the child of a dead run |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-192
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/working-run-age-and-quiet-reason.md`
