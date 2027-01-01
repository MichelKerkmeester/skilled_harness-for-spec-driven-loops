---
title: BOT-218 -- bots steer sends a message to a run in flight
description: This scenario validates run control and recovery for `BOT-218`. It focuses on `bots steer` landing one message beside a live run and on the refusals that write nothing.
version: 1.0.4.0
---

# BOT-218 -- bots steer sends a message to a run in flight

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-218`.

---

## 1. OVERVIEW

`bots steer <bot> --message <text>` picks the one live run of a bot in this checkout and appends the message to its conversation. It then writes one steer line beside that run lease. A Pi run that shows its steps in a read-only sandbox on the host can take the message live over stdin. The stub bot in this scenario uses `cli-codex`. That tool takes no live message. Its steer lines wait unacknowledged and the run queues each text once for its next run when it ends. A bot with no live run is refused before anything is written.

### Why This Matters

An operator who sees a run go wrong needs a way to correct it without ending it or starting a second run that collides with the first. The refusal cases matter as much as the accepted one. A steer that writes a conversation line and then fails would leave a message that looks sent and never arrives.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-218` and confirm the expected signals without contradictory evidence.

- Objective: Prove one steer reaches the live run steer file and a bot with no run exits 4 and a tool that takes no live message queues the text for the next run.
- Real user request: `My bot is going the wrong way. Tell it to use the blue folder instead.`
- Prompt: `My bot is going the wrong way. Tell it to use the blue folder instead.`
- Expected execution process: Build one long stub run and one idle bot. Start the long run in the background. Refuse a steer to the idle bot. Steer the long run twice. Confirm the steer file and the stub receipt. Wait for the run to end and read the queued requests.
- Expected signals: `bots: pb-long run <run id> steered: <message id>` with exit 0 and `no-live-run` with exit 4 for the idle bot and one queued chat request per accepted steer after the run ends.
- Desired user-visible outcome: The operator corrects a run in flight with one command and sees a clear refusal when no run can take the message.
- Pass/fail: PASS if both accepted steers land beside the lease and both texts queue once after the run ends. FAIL if a steer is lost or the idle bot steer exits 0. SKIP only when node or git is missing or the recursion guard refuses a command with exit 3, naming that blocker.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `My bot is going the wrong way. Tell it to use the blue folder instead.`

> **Recursion guard.** The command line of `bots run` and `bots drain` and `bots chat` must never contain an executor word such as `claude`, `codex`, `opencode` or `vibe`. The runner guard reads the command lines of every ancestor process. It fails the run on a match. `bots run` reports that refusal with exit 3. `bots drain` and `bots chat` report it as a failed run and never exit 3. Start the block in bash from a plain terminal with a clean environment. Never start it from inside an AI runtime session. Record a refusal as a SKIP with its blocker.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH. A bot with `runtime: {kind: cli-codex}` runs the stub and never calls a model. No step in this block needs a login or spends model credit.

### Commands

Run from the repository root in a POSIX shell. One block. The steers change state only inside the throwaway world.

```bash
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-long" "$W/checkout/bots/pb-idle" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-long\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nWork through the backlog.\nSTUB:sleep=30\n' > "$W/checkout/bots/pb-long/BOT.md"
printf -- '---\nid: pb-idle\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nTidy the notes.\n' > "$W/checkout/bots/pb-idle/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
records() { $NODE -e "const fs=require('fs'),p=require('path');for(const d of process.argv.slice(1))for(const f of fs.readdirSync(d).sort()){const r=JSON.parse(fs.readFileSync(p.join(d,f),'utf8'));console.log([r.identity.runId,r.identity.botId,r.exit.reason,String(r.exit.class)].join(' | '))}" "$W"/state/*/records; }
steers() { $NODE -e "const fs=require('fs'),p=require('path');for(const d of process.argv.slice(1))for(const f of fs.readdirSync(d)){if(!f.endsWith('.steer.jsonl'))continue;for(const line of fs.readFileSync(p.join(d,f),'utf8').trim().split('\n')){if(line==='')continue;const r=JSON.parse(line);console.log([r.runId,r.mode,r.text,r.conversationId].join(' | '))}}" "$W"/state/*/leases; }
queued() { $NODE -e "const fs=require('fs'),p=require('path');for(const d of process.argv.slice(1))for(const f of fs.readdirSync(d).sort()){const r=JSON.parse(fs.readFileSync(p.join(d,f),'utf8'));console.log([r.idempotencyKey,r.prompt].join(' | '))}" "$W"/state/*/requests/inbox; }
pbots enable pb-long >/dev/null 2>&1
pbots run pb-long > "$W/run.log" 2>&1 &
RUNPID=$!
for _ in $(seq 1 60); do ls "$W"/state/*/leases/*.lock.run.json >/dev/null 2>&1 && break; sleep 0.5; done
pbots steer pb-idle --message 'anyone there'; echo "exit=$?"
OUT="$(pbots steer pb-long --message 'Use the blue folder instead')"; echo "$OUT exit=$?"
MSG="$(printf '%s\n' "$OUT" | sed -n 's/.*steered: //p')"; echo "message: $MSG"
pbots steer pb-long --message 'Tick the boxes after that' --follow-up --json; echo "exit=$?"
SKILLED_BOT_RUN_ID=r-child pbots steer pb-long --message 'from inside'; echo "exit=$?"
steers
wait "$RUNPID"; echo "run exit=$?"
cat "$W/run.log"
records
RUN="$(records | cut -d' ' -f1)"; echo "run: $RUN"
$NODE -e "const r=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));console.log('receipt holds steer text:', r.prompt.includes('blue folder'))" "$W/acct/stub-receipts/$RUN.json"
queued
rm -rf "$W" && unset -f pbots records steers queued
```

### Expected

- The idle bot steer prints `bots: no-live-run: pb-idle has no run in flight; use bots chat pb-idle --message <text> instead` on stderr with `exit=4`.
- The first steer prints `bots: pb-long run <run id> steered: <message id>` with `exit=0` and `message: <same message id>`.
- The follow-up steer prints one JSON line with `"ok":true` and `"mode":"followUp"` and `"queuedForNextRun":false` with `exit=0`.
- The child steer prints `bots: child-write-refused` with `exit=2` and writes no third steer row.
- The `steers` dump prints two rows for the same run id. The first row carries mode `steer` and the text `Use the blue folder instead`. The second row carries mode `followUp` and the text `Tick the boxes after that`.
- The background run exits 0 and `$W/run.log` holds `bots: pb-long run <run id> completed`. The `records` row names pb-long with reason `converged`.
- The receipt line reads `receipt holds steer text: false`. The codex stub never took the message live.
- The `queued` dump prints two rows with the keys `chat:<message id>` for the two steers and the two steer texts as prompts.

### Evidence

The idle refusal with its exit and the two steer outputs with their exits and the child refusal and the `steers` dump and the run log and the record row and the receipt line and the `queued` dump.

### Pass / Fail

- **Pass**: Both accepted steers land beside the lease while the run sleeps and both texts queue once as chat requests after it ends and the idle bot steer exits 4 with nothing written for pb-idle.
- **Fail**: A steer text is lost or doubled in the queue or the idle bot steer exits 0 or the stub receipt holds a steer text.
- **Skip**: Only when node or git is unavailable or mktemp fails or the recursion guard refused a command with exit 3, naming that blocker.

### Failure Triage

1. `no-live-run` for pb-long while it sleeps: the lease side file was not found. List `$W/state/*/leases` and reread `selectSteerRun` in run-control.ts.
2. The `steers` dump stays empty: the append failed after the conversation line. Reread the append order in `steerVerb` in bots.cjs.
3. The receipt holds the steer text: a live channel opened for a tool that should take none. Reread `steerOffered` in runner.ts.
4. No `queued` rows after the run: the sweep did not queue the unacknowledged lines. Reread `sweepSteerFallback` in runner.ts.
5. The child steer exits 0: the child refusal is missing. Reread `CHILD_REFUSED_VERBS` in bots.cjs.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `run-control/steer-a-running-bot.md` | Canonical per-feature execution contract |
| [Steer a running bot](../../references/feature-catalog/features--run-control-and-results.md#steer-a-running-bot) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | `steerVerb` picks the run and appends the line and prints the refusal or the steered line |
| `.skilled/skills/system-skilled-bots/backend/lib/run-control.ts` | `selectSteerRun` and `appendSteerRequest` and `STEER_PENDING_CAP` |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | `steerOffered` gates live delivery and `sweepSteerFallback` queues undelivered lines |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | The Pi RPC steer holder and the delivered steer credit |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-steer.vitest.ts` | Automated CLI coverage for accepted and refused steers |
| `.skilled/skills/system-skilled-bots/backend/tests/steer.vitest.ts` | Automated coverage for live Pi delivery and the fallback queue |

---

## 5. SOURCE METADATA

- Group: Run Control
- Playbook ID: BOT-218
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `run-control/steer-a-running-bot.md`
