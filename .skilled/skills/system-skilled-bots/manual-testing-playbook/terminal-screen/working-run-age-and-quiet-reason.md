---
title: "BOT-192 -- A working run's age stands on its panel line and a held bot says it needs a look"
description: "This scenario proves that the bots panel dates a working bot on the right edge of its name line over the group's own word, that a run that died while its executor child still holds the bot reads `Working · needs a look` in the warning ink, and that the working mark is `◐` in the panel, the tab row and the run's own line on the page."
version: 1.0.1.0
---

# BOT-192 -- A working run's age stands on its panel line and a held bot says it needs a look

This document is the execution contract for `BOT-192`. It names the world, the keys and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with two bots that each run once, so the status read knows them. The world then seeds the runtime's own live-run record: `pb-work` is a run still at work, dispatched 43 minutes ago, whose stdout log last grew six minutes ago. `pb-held` is a run that died while its executor child still works in a process group of its own. The screen reads both through the same `bots activity --json` a live dispatch feeds.

With the screen open at 140 columns by 40 rows the bots panel stands beside the page in 35 columns and lists both bots under its open `Working 2` heading, which draws no title above it because the column draws none: `pb-work` carries its glyph, its name on one line and the age `43m` at the right edge, with the group's own word `Working` under it, and `pb-held` carries the same glyph, its name and the age `43m`, with `Working · needs a look` under it, the detail in the stale-warning's ink because a dead run's leftover child is the panel's one warning. The bot page under the tab row draws the run's own line, `◐ run working`, with its age at the right edge. Two `Ctrl+D` presses leave the screen.

The quiet word has no surface on this one screen: `components/activity_row.rs` still builds `quiet <span>` for the removed Activity list, and nothing in `screens/` calls it, so neither the panel nor the page prints one. This scenario therefore asserts no quiet word and would fail if one appeared.

### Why This Matters

A working run's age used to read `now`, and a bot at work read `Working` with no span at all. A run whose output had stopped, and a run whose child outlived it, looked like work that had just begun. The panel's first line now counts the span from the dispatch, and the second line says `needs a look` where a dead run's child still holds the bot.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the bots panel dates a working bot on its first line, says `needs a look` on the second line of a bot whose dead run still holds it, draws the working mark `◐`, and leaves the quiet word off the screen because nothing draws it.
- Real user request: `Tell me how long each run has worked and which one still holds its bot after it died.`
- Prompt: `Tell me how long each run has worked and which one still holds its bot after it died.`
- Expected execution process: build the binary, make the world, run both bots once, seed one working run and one dead run whose child still works, open the screen at 140x40, read the panel's two bots, press `Alt+J` to read the held bot's page, read its tab row and its run line, then leave with `Ctrl+D` twice.
- Expected signals: the panel opens with the heading `Working 2` and no title above it, `pb-work` on one line ending `43m` with `Working` under it, and `pb-held` on one line ending `43m` with `Working · needs a look` under it in the warning ink. `Alt+J` moves the shown bot, whose tab then draws in reverse video as ` ◐ pb-held × `, and the page draws `◐ run working` with its age at the right edge. Neither line carries a `quiet` word. Two `Ctrl+D` presses leave the screen.
- Desired user-visible outcome: the operator reads at a glance how long each run has worked and which bot a dead run's child still holds.
- Pass/fail: PASS if every line above is drawn in its turn. FAIL if a working bot's first line carries no age, the held bot's second line names no look, the working mark draws as anything but `◐`, a `quiet` word appears on the panel or the page, or the tab row names another glyph.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Tell me how long each run has worked and which one still holds its bot after it died.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **A seeded record, not a model.** The last step before the screen writes the runtime's own live-run record: one lease side file and stdout log for the working run, and one for a run that died while its child still works. No model is called. `bots activity --json` reads the record exactly as it reads a live dispatch, so the screen draws the same fields it draws from a real run.

> **The spans move with the clock.** The seed stands 43 minutes 5 seconds of work behind the screen's first read, so the first minute reads `43m`. A read a minute later draws the next minute in both places, and the row and the tab always state the same span.

> **The size keeps the panel beside the page.** Open at 140 columns by 40 rows: over 60 columns the panel takes a column of its own, a quarter of the terminal's width clamped to the 25-to-40 range, so at 140 columns it takes 35 and no title stands above its groups. The panel is narrower than the pane once held a detail dock, so a long `needs a look` line is cut with `…` at its column. The visible prefix is what the turn checks.

### Commands

Run from the repository root in a POSIX shell. The first block builds the binary, makes the world and opens the screen, the second removes the world.

```bash
# 1. Build the binary once, then a throwaway world.
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui"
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

### Turn 1 -- the panel dates both working bots

- Action: wait for the first reads to land, with the screen on the page and no key pressed.
- Expected: the panel draws no title, because the column beside the page draws none, and its first row is the heading `Working 2`, open because a bot at work asks for a look.
- Expected: the `pb-work` entry stands on its first line as `◐`, its name and `43m` at the panel's right edge, and its second line reads `Working` alone, because a run still working has nothing else to say.
- Expected: the `pb-held` entry stands on its first line as `◐`, its name and `43m` at the panel's right edge, and its second line reads `Working · needs a look`, the detail in the stale-warning's ink.

### Turn 2 -- the held bot's page names the working mark and the span

- Action: press `Alt+J` until the page's tab row names `pb-held`.
- Expected: the open-bot tab row reads ` ◐ pb-held × ` for the shown bot in reverse video, with ` ◐ pb-work × ` beside it, each tab carrying only its state glyph, its shown name and a `×` close mark.
- Expected: the page's run line reads `◐ run working` with the run's age at the right edge of the row, and the page's own lines carry no `quiet` word.
- Expected: the panel keeps `◐ pb-held` and `43m` on one line over `Working · needs a look`.

### Turn 3 -- leave the screen

- Action: press `Ctrl+D` twice.
- Expected: the first press leaves the screen open and puts `Second Ctrl+D quits` at the status bar's right end. The second press closes the screen and the shell comes back.

### Expected

- The panel draws no title and opens on the heading `Working 2`.
- `◐ pb-work` with `43m` at the right edge over `Working`.
- `◐ pb-held` with `43m` at the right edge over `Working · needs a look` in the warning ink.
- The tab row reads ` ◐ pb-held × ` with ` ◐ pb-work × ` beside it, and the page draws `◐ run working` with its age.
- No `quiet` word stands on the panel or the page.

### Evidence

Copy the panel at Turn 1, the whole frame at Turn 2 with the tab row, the run line and the two panel entries, and the shell after the second `Ctrl+D`. Keep the two `run` lines and their `exit=0`, and the seed line with the owner and child pids.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: a working bot's first line carries no age, the held bot's second line names no look, the working mark draws as anything but `◐`, a `quiet` word appears on the panel or the page, or the screen stays open after the second `Ctrl+D`.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, or the CLI refusing with `child-write-refused` or exit 3 because the world was built inside an AI session, naming the blocker.

### Failure Triage

1. No working row: the seeded lease's owner is no longer alive, so the runtime drops the run. Rerun the seed block and open the screen again.
2. The span reads `?` or `0s`: the seeded `dispatchedAt` did not parse or stands ahead of the screen's clock. Rerun the seed block.
3. No `needs a look` on the held bot's second line: the leftover child's group has ended, so the runtime no longer reports the run's reason. Rerun the seed block and read the screen again.
4. The panel draws a `Bots N` title: the frame stacked the panel above the page, which only happens under 60 columns. Confirm the window is 140 columns wide.
5. The page's tab row is missing: the tab row stands on the page's first row and costs the transcript no row, so a page with no bot shows no row. Read the status line for a failed read before reading the tab row.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/working-run-age-and-quiet-reason.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs` | `news` chooses `Working <span>` or `NeedsLook`, `panel_age` puts the span on the first line, `panel_name_line` draws that line and `panel_news_line` the group's word with its detail |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/activity_row.rs` | `working_age`, `reason` and `quiet`, read by the panel for the age and the look; `quiet` is drawn nowhere on the one screen |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/attention.rs` | `QUIET_MS`, `quiet_for` and `working_row` judge the silence and the fresh live run, and `Group::title` names `Working` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_panel.rs` | `lines` groups every bot once and keeps the shown bot on one line |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/timeline_event.rs` | `event_line` at 91 and `run_words` at 66, the page's `◐ run working` line with its age |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs` | `line` at 188, the open-bot tab row |
| `.skilled/skills/system-skilled-bots/runtime/lib/activity.ts` | The live row's `dispatchedAt`, `progress.lastOutputAt` and `leftover-child` reason and detail |
| `.skilled/skills/system-skilled-bots/runtime/lib/status.ts` | `liveRunsFor` reads the lease side file's seed and progress |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-control.ts` | `readRunProgress` dates the log's last growth and `leftoverChildOf` finds the child of a dead run |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-192
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/working-run-age-and-quiet-reason.md`
