---
title: "BOT-331 -- bots runs lists the history, newest first"
description: "This scenario validates the run history read for `BOT-331`. It focuses on `bots runs` listing every run record under the state root, newest first, in text and in JSON, and on the record that does not read."
version: 1.0.0.0
---

# BOT-331 -- bots runs lists the history, newest first

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-331`.

---

## 1. OVERVIEW

`bots runs` lists every run record under the state root, newest first. Each line carries the dispatch instant, the identity, the bot, the run id, the exit reason, a `duration <n>m` or `duration -` column and a `cost $<n>` or `cost -` column. `--json` prints the same runs as one document with `version`, `runs` and `skipped`. A record that does not read is named on stderr and left out. The verb writes nothing and stays open inside a bot run. With no run it prints `bots: no runs recorded` and one teaching line.

### Why This Matters

An operator who asks what the bots did needs the whole history in one read, newest first, so the run to open is on the top line. A record that cannot be read must be named, because a short list must never read as the whole history.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-331` and confirm the expected signals without contradictory evidence.

- Objective: Prove `bots runs` prints the empty read, then lists two runs newest first in text and in JSON, names a record that does not read, and stays open inside a bot run.
- Real user request: `Show me every run my bots have made, newest first.`
- Prompt: `Show me every run my bots have made, newest first.`
- Expected execution process: Build two bots. Read the history before any run. Run both bots one after the other. Read the history in text and in JSON. Break one record file and read again. Read once more with the bot-run marker set.
- Expected signals: The empty read prints `bots: no runs recorded` with `exit=0`. The list prints the second run above the first in text and in JSON. The broken record is named on stderr and left out. The marked read exits 0.
- Desired user-visible outcome: The operator reads the whole run history in one command, newest first, and sees any record that could not be read.
- Pass/fail: PASS if the order is newest first in both forms, the broken record is named and left out, and the marked read exits 0. FAIL if the order is oldest first or a broken record is silently dropped. SKIP only when node or git is unavailable, naming that blocker.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me every run my bots have made, newest first.`

> **Recursion guard.** The command line of `bots run` and `bots drain` and `bots chat` must never contain an executor word such as `claude`, `codex`, `opencode` or `vibe`. The runner guard reads the command lines of every ancestor process. It fails the run on a match. `bots run` reports that refusal with exit 3. Start the block in bash from a plain terminal with a clean environment. Never start it from inside an AI runtime session. Record a refusal as a SKIP with its blocker.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH. A bot with `runtime: {kind: cli-codex}` runs the stub and never calls a model. No step in this block needs a login or spends model credit.

### Commands

Run from the repository root in a POSIX shell. One block. The block builds a throwaway world and removes it in its last step.

```bash
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-one" "$W/checkout/bots/pb-two" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-one\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nTidy the notes.\n' > "$W/checkout/bots/pb-one/BOT.md"
printf -- '---\nid: pb-two\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nFile the notes.\n' > "$W/checkout/bots/pb-two/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
pbots runs; echo "exit=$?"
OUT1="$(pbots run pb-one 2>&1)"; RUNEXIT=$?; echo "$OUT1"; echo "exit=$RUNEXIT"
RUN1="$(printf '%s' "$OUT1" | grep -o '[0-9]\{8\}T[0-9]\{6\}Z-[0-9a-f]\{8\}' | head -1)"; echo "run1: $RUN1"
sleep 1
OUT2="$(pbots run pb-two 2>&1)"; RUNEXIT=$?; echo "$OUT2"; echo "exit=$RUNEXIT"
RUN2="$(printf '%s' "$OUT2" | grep -o '[0-9]\{8\}T[0-9]\{6\}Z-[0-9a-f]\{8\}' | head -1)"; echo "run2: $RUN2"
pbots runs > "$W/list.txt" 2> "$W/list.err"; echo "exit=$?"
cat "$W/list.txt"
head -1 "$W/list.txt" | grep -q "$RUN2" && echo "text newest first: true" || echo "text newest first: false"
pbots runs --json > "$W/runs.json" 2> "$W/runs.err"; echo "exit=$?"
echo "runs stderr bytes: $(wc -c < "$W/runs.err")"
"$NODE" -e '
const fs=require("fs");
const j=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));
console.log("version "+j.version+" runs "+j.runs.length+" skipped "+j.skipped.length);
for(const r of j.runs)console.log([r.dispatchedAt,r.identity,r.botId,r.runId,r.exitReason,"durationMinutes "+r.durationMinutes,"costUsd "+r.costUsd].join(" | "));
const ids=j.runs.map(r=>r.runId).join(",");
console.log("history order: "+ids);
console.log("newest first: "+(ids===process.argv[3]+","+process.argv[2]));
' "$W/runs.json" "$RUN1" "$RUN2"
REC="$(ls -d "$W"/state/*/records)"
echo "records dir: $REC"; ls "$REC"
printf 'not a record\n' > "$REC/zz-broken.json"
pbots runs > "$W/runs2.out" 2> "$W/runs2.err"; echo "exit=$?"
cat "$W/runs2.err"
cat "$W/runs2.out"
SKILLED_BOT_RUN_ID=r-child pbots runs > /dev/null 2>&1; echo "child exit=$?"
rm -rf "$W" && unset -f pbots
```

### Expected

- The first read prints `bots: no runs recorded` and `A run appears here once a bot has run.` with `exit=0`.
- The first run prints `bots: pb-one run <run id> completed` with `exit=0`, then `run1: <run id>`. The second run prints the same for `pb-two`, then `run2: <run id>`.
- The text list prints `exit=0` and two tab-separated lines. The top line carries `run2`, the second line carries `run1`. Each line reads `<dispatched at><TAB>local/bots-playbook<TAB><bot><TAB><run id><TAB>converged<TAB>duration <n>m<TAB>cost $<n>`.
- The order check prints `text newest first: true`.
- The JSON read prints `exit=0` and `runs stderr bytes: 0`. The summary prints `version 2 runs 2 skipped 0`, then one line per run with its dispatch instant, identity, bot, run id, exit reason and the measured `durationMinutes` and `costUsd` numbers.
- The JSON order check prints `history order: <run2>,<run1>` and `newest first: true`.
- The records folder holds one `<run id>.json` file per run.
- After the broken file is written, the read prints `exit=0`, stderr names it: `bots: <records dir>/zz-broken.json did not read and was left out`, and the list still prints the two run lines.
- The marked read prints `child exit=0`.

### Evidence

The empty read with its exit, both run lines with their exits and run ids, the text list, the order check, the JSON summary with its per-run lines, the records folder listing, the broken-record stderr line and the marked read's exit.

### Pass / Fail

- **Pass**: The empty read exits 0, both forms list the second run above the first, the broken record is named on stderr and left out, and the marked read exits 0.
- **Fail**: The order is oldest first, a broken record is silently dropped, or the marked read is refused.
- **Skip**: Only when node or git is unavailable or mktemp fails, naming that blocker.

### Failure Triage

1. The list is oldest first: the sort is inverted. Reread `newestFirst` in `backend/lib/run-history.ts`.
2. The broken record vanishes without a stderr line: the skip is silent. Reread the `skipped` loop in `runsVerb` in `.skilled/bin/bots.cjs`.
3. The JSON carries no `skipped` key: the payload shape changed. Reread the `--json` branch in `runsVerb`.
4. The marked read exits 2: a child refusal reached the list read. Reread the child checks in `main` in `.skilled/bin/bots.cjs`. Only `runs show` may be refused.
5. The empty read exits non-zero: the verb treats no records as an error. Reread the empty branch in `runsVerb`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `status-and-inbox/runs-lists-history.md` | Canonical per-feature execution contract |
| [../../feature-catalog/status/status-and-inbox-report.md](../../feature-catalog/status/status-and-inbox-report.md) | Feature-catalog source describing the implementation contract, in its Run History section |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | `runsVerb` lists the records, names the skipped ones and prints the empty read |
| `.skilled/skills/system-skilled-bots/backend/lib/run-history.ts` | `listRunHistory` sorts newest first and `formatRunLine` prints one line per run |
| `.skilled/skills/system-skilled-bots/backend/tests/run-history.vitest.ts` | Automated coverage for the listing, the line format and the skipped record names |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor` | The stand-in executor, so no model is called |

---

## 5. SOURCE METADATA

- Group: Status And Inbox
- Playbook ID: BOT-331
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `status-and-inbox/runs-lists-history.md`
