---
title: BOT-357 -- The retry timeout gives a timed-out request another pass
description: This scenario validates run control for `BOT-357`. It focuses on the `retry_timeout` key sending a request whose run hit its time budget back to the inbox for another pass, while the same timeout without the key quarantines the request, and both runs are recorded as `timeout` with class `environment`.
version: 1.0.0.0
---

# BOT-357 -- The retry timeout gives a timed-out request another pass

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-357`.

---

## 1. OVERVIEW

A request that waits in the inbox runs when a drain picks it up. When the run hits the bot's time budget, the drain ends it as a timeout. Without more, the drain moves that request to the quarantine folder and writes a reason sidecar next to it, so a slow payload never runs again on its own. A bot that declares `retry_timeout: true` asks for another pass instead. The drain puts the request back in the inbox with its attempt count raised and a not-before time one retry delay out, and the next drain runs it again once that time has passed. The delay doubles with each attempt and stops after a bound, so a payload that always times out is given up on.

### Why This Matters

A webhook that fires while a service is down should get one more chance when the service is back. The key gives that chance to the bot that asks for it and denies it to the bot that does not, and the quarantine folder keeps the denied payload for the operator to read.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-357` and confirm the expected signals without contradictory evidence.

- Objective: Prove a timed-out request is quarantined without the key and sent back to the inbox with the key, with both runs recorded as timeouts.
- Real user request: `My bot's payload timed out once. Give it another pass, but only for the bot that asks for retries.`
- Prompt: `My bot's payload timed out once. Give it another pass, but only for the bot that asks for retries.`
- Expected execution process: build the world with two bots that share a three second budget and a slow stub body, enqueue one request for each, drain once, read the records and both request folders, then drain again at once.
- Expected signals: the first drain prints one line `<request id> quarantined: timeout` for the plain bot and one line `<request id> retry` for the retrying bot, then `bots: 1 request(s) remain in the watched folder for the next pass` with `exit=1`. Both records read `timeout | environment`. The request folders show the retried request back in the inbox with `attempts=1` and a not-before time about thirty seconds out, and the quarantined request in the quarantine folder. The second drain prints the remain line again with `exit=1` and adds no record.
- Desired user-visible outcome: the operator sees the retrying payload wait for its delay and the plain payload rest in quarantine with its reason.
- Pass/fail: PASS if the plain request is quarantined, the retrying request returns to the inbox with a raised attempt count, and both runs record `timeout`. FAIL if either request runs to completion, the retried request loses its delay, or the second drain dispatches it early.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `My bot's payload timed out once. Give it another pass, but only for the bot that asks for retries.`

> **Free stand-ins.** The stub executor answers every `STUB:` word without a model, a server or a channel. The `sleep` word makes the child wait, here twenty seconds, while each bot's budget ends the run at three seconds. No real scheduler runs. The drain is called by hand.

> **Two drains, back to back.** The retried request gets a not-before time about thirty seconds out. A drain waits for a request only inside a short window at the start of its pass, so the second drain, called at once, leaves the retried request waiting and says so. This is the proof that the delay is real and not a formality.

### Commands

Run from the repository root in a POSIX shell. One block.

```bash
# 1. Build a throwaway world with two slow bots that share one budget.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-once" "$W/checkout/bots/pb-again" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-once\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\nbudget: {timeoutSeconds: 3}\n---\nRun the slow task.\nSTUB:sleep=20\n' > "$W/checkout/bots/pb-once/BOT.md"
printf -- '---\nid: pb-again\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\nbudget: {timeoutSeconds: 3}\nretry_timeout: true\n---\nRun the slow task.\nSTUB:sleep=20\n' > "$W/checkout/bots/pb-again/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
records() { "$NODE" -e 'const fs=require("fs"),p=require("path");const d=process.argv[1];for(const f of fs.readdirSync(d)){const r=JSON.parse(fs.readFileSync(p.join(d,f),"utf8"));console.log([r.identity.runId,r.identity.botId,r.exit.reason,String(r.exit.class)].join(" | "))}' "$W"/state/*/records; }
reqs() { "$NODE" -e 'const fs=require("fs"),p=require("path");for(const d of process.argv.slice(1)){let es=[];try{es=fs.readdirSync(d)}catch{};for(const f of es){if(f.endsWith(".reason.json")||f.endsWith(".owner.json"))continue;const r=JSON.parse(fs.readFileSync(p.join(d,f),"utf8"));console.log([d.split("/").pop(),f,r.workflowId,"attempts="+String(r.attempts??0),"notBefore="+String(r.notBefore??null)].join(" | "))}}' "$W"/state/*/requests/inbox "$W"/state/*/requests/quarantine; }
pbots enable pb-once >/dev/null 2>&1; echo "enable once exit=$?"
pbots enable pb-again >/dev/null 2>&1; echo "enable again exit=$?"
# 2. Enqueue one request for each bot.
pbots enqueue pb-once --source webhook --event-id evt-to-1 --prompt "first slow payload"; echo "exit=$?"
pbots enqueue pb-again --source webhook --event-id evt-to-2 --prompt "second slow payload"; echo "exit=$?"
# 3. Drain once. The plain bot is quarantined, the retrying bot is sent back.
pbots drain; echo "exit=$?"
records
reqs
# 4. Drain again at once. The retried request still waits for its delay.
pbots drain; echo "exit=$?"
records
reqs
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots records reqs
```

### Expected

- Both enables print `enable once exit=0` and `enable again exit=0`.
- The enqueues print `bots: enqueued <request id>` twice, each with `exit=0`.
- The first drain prints two request lines in the order the requests were queued: `<request id> quarantined: timeout` for the pb-once request, then `<request id> retry` for the pb-again request. It also prints, before or after them, `bots: 1 request(s) remain in the watched folder for the next pass` and `exit=1`.
- `records` then prints two rows, `<run id> | pb-once | timeout | environment` and `<run id> | pb-again | timeout | environment`.
- `reqs` then prints the retried request in the `inbox` folder as `inbox | <file> | pb-again | attempts=1 | notBefore=<time>`, with the not-before time about thirty seconds past the drain, and the quarantined request in the `quarantine` folder as `quarantine | <file> | pb-once | attempts=0 | notBefore=null`.
- The second drain prints `bots: 1 request(s) remain in the watched folder for the next pass` with `exit=1` and no request line.
- `records` prints the same two rows again, and `reqs` prints the same two requests again, unchanged.

### Evidence

The two drain request lines, the remain line with its exit, the two `timeout | environment` record rows, and the `reqs` rows that show the retried request back in the inbox with `attempts=1` and a future not-before time while the plain request rests in quarantine.

### Pass / Fail

- **Pass**: the plain request is quarantined with reason `timeout`, the retrying request returns to the inbox with `attempts=1` and a not-before time about thirty seconds out, both runs record `timeout | environment`, and the second drain dispatches nothing.
- **Fail**: either request completes, the plain request is retried, the retrying request is quarantined, the retried request loses its not-before time, or the second drain dispatches it early.
- **Skip**: only when node or git is unavailable, naming that blocker.

### Failure Triage

1. Both requests are quarantined: the `retry_timeout` key was not read. Read `botRetriesTimeout` in `backend/lib/request-drain.ts` and the key in `backend/lib/definition.ts`.
2. The retried request runs on the second drain: the not-before time was not set. Read `retryRequest` in `backend/lib/request-queue.ts`.
3. No record row appears: the run record was not written. Read `backend/lib/run-record.ts`.
4. The drain exits 0 with work left: the remain line is missing. Read the drain's exit path in `.skilled/bin/bots.cjs`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `run-control/retry-timeout-opt-in.md` | Canonical per-feature execution contract |
| [../../feature-catalog/runs/run-guards.md](../../feature-catalog/runs/run-guards.md) | Feature-catalog source describing the guards of a run |
| [../../feature-catalog/requests/queue-drain.md](../../feature-catalog/requests/queue-drain.md) | Feature-catalog source describing the drain and its retry delay |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | The timeout outcome, the quarantine and the retry decision |
| `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` | The retry delay, the attempt count and the quarantine sidecar |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | The `retry_timeout` key and the budget |
| `.skilled/skills/system-skilled-bots/backend/tests/request-queue.vitest.ts` | Automated coverage of the retry and the quarantine |
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | Automated coverage of the key |

---

## 5. SOURCE METADATA

- Group: Run Control
- Playbook ID: BOT-357
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `run-control/retry-timeout-opt-in.md`
