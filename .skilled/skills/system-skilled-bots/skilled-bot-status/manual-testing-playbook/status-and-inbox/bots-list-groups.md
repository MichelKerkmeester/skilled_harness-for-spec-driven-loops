---
title: BOT-219 -- bots list shows every bot once in its most urgent group
description: This scenario validates status and the inbox for `BOT-219`. It focuses on `bots list` placing every bot once in its most urgent group and on its `--json` and `--state` reads.
version: 1.0.2.0
---

# BOT-219 -- bots list shows every bot once in its most urgent group

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-219`.

---

## 1. OVERVIEW

`bots list` folds the inbox read and the status read and the activity read and the routines read into one row per bot of this checkout. Each bot lands in the first group that applies in the order `needs_you`, `failed`, `working`, `scheduled`, `done`, `idle`. An open item wins over every other fact. The newest finished run alone decides between `failed` and `done`. A stopped run reads as `done`. The read writes nothing and stays open inside a bot run.

### Why This Matters

Activity draws one row per run and per item and per fire. An operator who wants the state of each bot once needs the fold that picks the most urgent group and drops the rest.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-219` and confirm the expected signals without contradictory evidence.

- Objective: Prove `bots list` shows five bots once each in the urgent group for their state.
- Real user request: `Show me every bot once in its most urgent group.`
- Prompt: `Show me every bot once in its most urgent group.`
- Expected execution process: Build five bots. Park one question, fail one run, dismiss the failure notice the failed run parks, complete one run and start one long run. Read the board in text and in JSON. Filter the board by state. Stop the long run.
- Expected signals: JSON rows in group order with each bot id once and `unique true` and `--state needs_you` with only the parked bot and `--state urgent` with exit 2.
- Desired user-visible outcome: The operator sees every bot once in the group that needs attention first.
- Pass/fail: PASS if the five rows land in the five expected groups with no id repeated. FAIL if a bot is missing or doubled or lands in a weaker group. SKIP only when node or git or the SQLite binding is unavailable, naming that blocker.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me every bot once in its most urgent group.`

> **Recursion guard.** The command line of `bots run` and `bots drain` and `bots chat` must never contain an executor word such as `claude`, `codex`, `opencode` or `vibe`. The runner guard reads the command lines of every ancestor process. It fails the run on a match. `bots run` reports that refusal with exit 3. `bots drain` and `bots chat` report it as a failed run and never exit 3. Start the block in bash from a plain terminal with a clean environment. Never start it from inside an AI runtime session. Record a refusal as a SKIP with its blocker.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH. A bot with `runtime: {kind: cli-codex}` runs the stub and never calls a model. `STUB:decide=` parks a question and `STUB:exit=` ends the child with that code. No step in this block needs a login or spends model credit.

### Commands

Run from the repository root in a POSIX shell. One block. The stop step ends the long run inside the throwaway world before the world is removed.

```bash
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-ask" "$W/checkout/bots/pb-fail" "$W/checkout/bots/pb-done" "$W/checkout/bots/pb-idle" "$W/checkout/bots/pb-long" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-ask\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nPrepare the release notes.\nSTUB:decide=Publish the notes today?\nSTUB:option=publish now\nSTUB:option=wait for review\n' > "$W/checkout/bots/pb-ask/BOT.md"
printf -- '---\nid: pb-fail\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nTidy the notes.\nSTUB:exit=7\n' > "$W/checkout/bots/pb-fail/BOT.md"
printf -- '---\nid: pb-done\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nTidy the notes.\n' > "$W/checkout/bots/pb-done/BOT.md"
printf -- '---\nid: pb-idle\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nFile the notes.\n' > "$W/checkout/bots/pb-idle/BOT.md"
printf -- '---\nid: pb-long\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nWork through the backlog.\nSTUB:sleep=30\n' > "$W/checkout/bots/pb-long/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
pbots run pb-done; echo "exit=$?"
pbots run pb-fail; echo "exit=$?"
NOTICE="$(ls -tr "$W"/state/*/needs-you | tail -1 | sed 's/\.json$//')"; echo "notice: $NOTICE"
pbots answer "$NOTICE" dismiss; echo "exit=$?"
pbots run pb-ask; echo "exit=$?"
pbots run pb-long > "$W/run.log" 2>&1 &
RUNPID=$!
for _ in $(seq 1 60); do ls "$W"/state/*/leases/*.lock.run.json >/dev/null 2>&1 && break; sleep 0.5; done
pbots list; echo "exit=$?"
pbots list --json > "$W/list.json"; echo "exit=$?"
$NODE -e "const j=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));for(const r of j.rows)console.log([r.group,r.id,'open '+r.openItems,r.lastRun?r.lastRun.state:'none'].join(' | '));const ids=j.rows.map(r=>r.id);console.log('rows '+ids.length+' unique '+(new Set(ids).size===ids.length))" "$W/list.json"
pbots list --state needs_you; echo "exit=$?"
pbots list --state working; echo "exit=$?"
pbots list --state urgent; echo "exit=$?"
pbots stop pb-long; echo "exit=$?"
wait "$RUNPID"; echo "run exit=$?"
rm -rf "$W" && unset -f pbots
```

### Expected

- The done run prints `completed` with `exit=0`. The fail run exits 1. The fail run parks a failure notice, because a local-only bot has no channel to tell, and the block prints `notice: <item id>` and dismisses it with `exit=0`. The parked run exits 5 and names an item id.
- The text list prints five lines in group order. They read `needs_you<TAB>pb-ask<TAB>open 1` and `failed<TAB>pb-fail<TAB>open 0<TAB>last failed <at>` and `working<TAB>pb-long<TAB>open 0` and `done<TAB>pb-done<TAB>open 0<TAB>last done <at>` and `idle<TAB>pb-idle<TAB>open 0` with `exit=0`.
- The JSON summary prints the same five groups in the same order with the same open counts and last states. Its last line reads `rows 5 unique true`.
- `--state needs_you` prints only the `needs_you` line for pb-ask with `exit=0`. `--state working` prints only the `working` line for pb-long with `exit=0`.
- `--state urgent` prints `bots: --state takes needs_you, failed, working, scheduled, done, idle` as its first stderr line with `exit=2`.
- The stop prints `bots: pb-long run <run id> stopped` with `exit=0`. The background run then exits 1.

### Evidence

The three run exits and the parked item id and the text list and the JSON summary and both state filters and the refusal line and the stop line.

### Pass / Fail

- **Pass**: Five rows with five distinct ids in the expected groups and the two filters return one row each and the bad state exits 2.
- **Fail**: A bot id repeats or is missing or the parked bot lands below `needs_you` or the JSON does not parse.
- **Skip**: Only when node or git is unavailable or mktemp fails or the status modules do not load for want of the SQLite binding or the recursion guard refused a command with exit 3, naming that blocker.

### Failure Triage

1. A bot appears twice: the fold kept one row per fact. Reread `buildBoard` in board.ts.
2. pb-ask lands in `done`: its open item was not counted. Reread the inbox fold in `boardVerb` in bots.cjs.
3. pb-fail lands in `done`: an older finished run won over the newest failed one. Reread `noteRow` in board.ts.
4. pb-long is missing from `working`: its lease was not live when the read ran. Wait for the lease file and read again.
5. The list prints `bots: the status modules did not load`: the SQLite binding is unavailable. Record the run as a SKIP naming it.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `status-and-inbox/bots-list-groups.md` | Canonical per-feature execution contract |
| [../../feature-catalog/status/bot-list-and-timeline.md](../../feature-catalog/status/bot-list-and-timeline.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | `boardVerb` folds the four reads and `--state` validation exits 2 on a bad group |
| `.skilled/skills/system-skilled-bots/backend/lib/board.ts` | `buildBoard` picks the most urgent group and `formatBoard` prints one line per bot |
| `.skilled/skills/system-skilled-bots/backend/tests/board.vitest.ts` | Automated coverage for group precedence and each bot once through the CLI |

---

## 5. SOURCE METADATA

- Group: Status And Inbox
- Playbook ID: BOT-219
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `status-and-inbox/bots-list-groups.md`
