---
title: "BOT-192 -- A working run's age stands on its panel line and a held bot says it needs a look"
description: "This scenario proves that the bots list dates a working bot on its main row with the age at the right edge, that a run that died while its executor child still holds the bot reads `needs a look` beside its status word in the tile ink, and that the working mark is `◐` in the list and on the run's own line."
version: 1.0.10.0
---

# BOT-192 -- A working run's age stands on its panel line and a held bot says it needs a look

This document is the execution contract for `BOT-192`. It names the world, the keys and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with two bots that each run once, so the status read knows them. The world then seeds the runtime's own live-run record: `pb-work` is a run still at work, dispatched 43 minutes ago, whose stdout log last grew six minutes ago. `pb-held` is a run that died while its executor child still works in a process group of its own. The screen reads both through the same `bots activity --json` a live dispatch feeds.

With the screen open at 140 columns by 40 rows the first read chooses `pb-held` for the page, the first bot in attention order. With `Option+S` the bots list opens over the page under its title row ` Bots · 2` and lists both bots under its open `Working  2` heading: each bot's main row carries its glyph, its name, the status word `Working` and the age `43m` at the right edge, and `pb-held`'s row adds `needs a look` beside the status word, in the tile ink because a dead run's leftover child is the list's one warning. The list holds the keys while it is open and shows `pb-held` picked, the first in its order. The page of `pb-held` draws the run's own line, its clock time and `◐ working 43m · leftover-child` with `Ctrl+T Steps` at the right end, and a second line under it names the child that holds the bot. Two `Ctrl+D` presses leave the screen.

The quiet word has no surface on this one screen: `components/activity_row.rs` still builds `quiet <span>` for the removed Activity list, and nothing in `screens/` calls it, so neither the list nor the page prints one. This scenario therefore asserts no quiet word and would fail if one appeared.

### Why This Matters

A working run's age used to read `now`, and a bot at work read `Working` with no span at all. A run whose output had stopped, and a run whose child outlived it, looked like work that had just begun. The bot's row counts the span from the dispatch at its right edge and says `needs a look` beside its status word where a dead run's child still holds the bot.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the bots list dates a working bot on its main row with the age at the right edge, says `needs a look` beside the status word of a bot whose dead run still holds it, draws the working mark `◐`, and leaves the quiet word off the screen because nothing draws it.
- Real user request: `Tell me how long each run has worked and which one still holds its bot after it died.`
- Prompt: `Tell me how long each run has worked and which one still holds its bot after it died.`
- Expected execution process: build the binary, make the world, run both bots once, seed one working run and one dead run whose child still works, open the screen at 140x40, open the bots list with `Option+S` and read its two bots, walk the list with `Down` and `Up` to `pb-work` and back, press `Enter` to open the held bot's page, read its run line, then leave with `Ctrl+D` twice.
- Expected signals: the list opens under its title row ` Bots · 2` with the heading `Working  2`, `pb-work`'s main row carrying the age `43m` at the right edge, and `pb-held`'s main row carrying `needs a look` beside its status word with `43m` at the right edge, `needs a look` in the tile ink. `Down` and `Up` move the picked bot and open no tab. After `Enter` the list closes and the page draws `◐ working 43m · leftover-child` after the run's clock time. No line carries a `quiet` word. Two `Ctrl+D` presses leave the screen.
- Desired user-visible outcome: the operator reads at a glance how long each run has worked and which bot a dead run's child still holds.
- Pass/fail: PASS if every line above is drawn in its turn. FAIL if a working bot's row carries no age, the held bot's row names no look, the working mark draws as anything but `◐`, a `quiet` word appears on the list or the page, or the run's own line carries no `◐`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Tell me how long each run has worked and which one still holds its bot after it died.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **A seeded record, not a model.** The last step before the screen writes the runtime's own live-run record: one lease side file and stdout log for the working run, and one for a run that died while its child still works. No model is called. `bots activity --json` reads the record exactly as it reads a live dispatch, so the screen draws the same fields it draws from a real run.

> **The spans move with the clock.** The seed stands 43 minutes 5 seconds of work behind the screen's first read, so the first minute reads `43m`. A read a minute later draws the next minute on both bots.

> **The size matters.** Open at 140 columns by 40 rows, so the list's rows draw whole: at that width a main row carries the status word, `needs a look` and the age `43m` on one line.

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

- Action: wait for the first reads to land, with no key pressed. The first read chooses `pb-held` for the page, the first bot in attention order, and the composer takes the keys. Then press `Option+S` to open the bots list over the page.
- Expected: the list draws the title row ` Bots · 2`, and the first group row under it is the heading `Working  2`, open because a bot at work asks for a look.
- Expected: `pb-held` stands first and carries the `❯` pick mark, and `pb-work` stands under it.
- Expected: the `pb-work` main row carries `◐` and its name, the status word `Working` and the age `43m` at the right edge, with no row under it, because a run still working has nothing else to say and `Working` stands on the row itself.
- Expected: the `pb-held` main row carries `◐` and its name, the status word `Working` with `needs a look` beside it in the tile ink, and the age `43m` at the right edge.

### Turn 2 -- the held bot's page names the working mark and what holds the bot

- Action: with the list open, press `Down` and read the pick, then press `Up` to come back. Then press `Enter` with `pb-held` picked.
- Expected: the first press moves the pick mark to `pb-work`'s row and the second moves it back to `pb-held`'s. Neither press opens a tab, because walking the list previews a bot and opens none.
- Expected: after `Enter` the list closes and the page of `pb-held` holds the keys. No row draws the open bots: they stay open in an order of their own, which `Ctrl+Left` and `Ctrl+Right` walk and `Ctrl+W` closes.
- Expected: the page's run line reads the clock time the run started and then `◐ working 43m · leftover-child`, with `Ctrl+T Steps` at its right end. The line under it starts `child pid`, with the leftover child's pid from the seed line, and `of a run that died holds the bot until`. At 140 columns it is one row cut with `…` before its end. Widened to 200 columns the line ends `bots stop pb-held ends it now`. No line of the page carries a `quiet` word.
- Expected: with `Option+S` again the list keeps `pb-held`'s row reading `◐ pb-held` with `Working · needs a look` and `43m` at the right edge.

### Turn 3 -- leave the screen

- Action: press `Ctrl+D` twice.
- Expected: the first press leaves the screen open and puts `Second Ctrl+D quits` on the first quiet footer line under the input. The second press closes the screen and the shell comes back.

### Expected

- The list draws the title row ` Bots · 2` and opens on the heading `Working  2`.
- `◐ pb-work` with `Working` and `43m` at the right edge.
- `◐ pb-held` with `Working · needs a look`, the words in the tile ink, and `43m` at the right edge.
- No row draws the open bots, and the page draws `◐ working 43m · leftover-child` after the run's clock time.
- No `quiet` word stands on the list or the page.

### Evidence

Copy the list at Turn 1, the whole frame at Turn 2 with the run line and its detail line, and the shell after the second `Ctrl+D`. Keep the two `run` lines and their `exit=0`, and the seed line with the owner and child pids.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: a working bot's row carries no age, the held bot's row names no look, the working mark draws as anything but `◐`, a `quiet` word appears on the list or the page, or the screen stays open after the second `Ctrl+D`.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, or the CLI refusing with `child-write-refused` or exit 3 because the world was built inside an AI session, naming the blocker.

### Failure Triage

1. No working row: the seeded lease's owner is no longer alive, so the runtime drops the run. Rerun the seed block and open the screen again.
2. The span reads `?` or `0s`: the seeded `dispatchedAt` did not parse or stands ahead of the screen's clock. Rerun the seed block.
3. No `needs a look` on the held bot's row: the leftover child's group has ended, so the runtime no longer reports the run's reason. Rerun the seed block and read the screen again.
4. No list opens on `Option+S`: the status read named no bot, so there is no list to open. Read `"$W/pbots" status --json` for the bot rows.
5. The run line names no `leftover-child`: the activity read has not reported the dead run's reason yet. Wait one more poll and read `"$W/pbots" activity --json` for the row's reason.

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
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | `news` chooses `Working` or `NeedsLook`, `panel_age` reads the span, and `list_bot_line` draws the mark, name, status word, news and the age at the right edge |
| `.skilled/skills/system-skilled-bots/app/src/components/activity_row.rs` | `reason`, which the list reads for the look, and `quiet`, which nothing outside the module calls |
| `.skilled/skills/system-skilled-bots/app/src/state/attention.rs` | `QUIET_MS`, `quiet_for` and `working_row` judge the silence and the fresh live run, and `Group::title` names `Working` |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_panel.rs` | `list_lines` and `list_window` group every bot once under its heading and mark the picked bot |
| `.skilled/skills/system-skilled-bots/app/src/components/timeline_event.rs` | `run_head` and `standing_line`, the page's run line with its clock time and reason, and the detail under it |
| `.skilled/skills/system-skilled-bots/app/src/state/tabs.rs` | The open bots' order, which no row draws and `Ctrl+Left`, `Ctrl+Right` and `Ctrl+W` walk and close |
| `.skilled/skills/system-skilled-bots/backend/lib/activity.ts` | The live row's `dispatchedAt`, `progress.lastOutputAt` and `leftover-child` reason and detail |
| `.skilled/skills/system-skilled-bots/backend/lib/status.ts` | `liveRunsFor` reads the lease side file's seed and progress |
| `.skilled/skills/system-skilled-bots/backend/lib/run-control.ts` | `readRunProgress` dates the log's last growth and `leftoverChildOf` finds the child of a dead run |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-192
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/working-run-age-and-quiet-reason.md`
