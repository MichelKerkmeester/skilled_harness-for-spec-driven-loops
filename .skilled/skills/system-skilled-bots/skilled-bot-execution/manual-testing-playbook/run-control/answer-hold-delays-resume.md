---
title: BOT-351 -- Holding an answer delays its resume and an over-long hold is refused
description: This scenario validates run control for `BOT-351`. It focuses on `bots answer <item-id> <text> --hold <seconds>` delaying the resume request, the drain waiting for a request due soon and leaving a later one for the next pass, and the refusal of a hold over 60 seconds.
version: 1.0.0.0
---

# BOT-351 -- Holding an answer delays its resume and an over-long hold is refused

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-351`.

---

## 1. OVERVIEW

An answer can be held back so the operator has time to take it back. `bots answer <item-id> <text> --hold <seconds>` writes the answer at once and queues the resume request with a not-before time that many seconds out, from 0 to 60. A hold over 60 is refused with `hold-invalid` and the item stays open. The drain waits for a held request whose time comes within fifteen seconds and runs it in the same pass. A request due later stays in the watched folder, and the drain says so and exits 1.

### Why This Matters

The terminal screen answers with a hold so a wrong yes can be taken back before the bot runs on it. A hold that queued the resume at once would give the operator no time, and a drain that ignored the not-before time would run the bot early.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-351` and confirm the expected signals without contradictory evidence.

- Objective: Prove `--hold` delays the resume request, a hold over 60 is refused, the drain runs a request due soon in the same pass and leaves a later one for the next pass.
- Real user request: `Answer my bot but hold it for a bit so I can change my mind.`
- Prompt: `Answer my bot but hold it for a bit so I can change my mind.`
- Expected execution process: build the world with two bots that ask, park the first, try a hold of 61, answer with a hold of 45, read the request, drain at once, park the second bot, answer with a hold of 5, drain again, then read both resumed files.
- Expected signals: the hold of 61 prints `bots: hold-invalid: --hold takes a whole number of seconds from 0 to 60` with `exit=4` and the item stays open, the hold of 45 queues a request whose `notBefore` lies about 45 seconds out with `attempts` 0, the first drain prints `bots: 1 request(s) remain in the watched folder for the next pass` with `exit=1` and leaves the request in the inbox, the second drain runs the hold of 5 request in the same pass and still leaves the held one waiting, and only the quick note's resumed file exists.
- Desired user-visible outcome: the operator answers, gets time to reconsider, and the bot runs only when the hold has passed.
- Pass/fail: PASS if every signal appears and the held request is still in the inbox after the first drain. FAIL if the hold of 61 is accepted, the request carries no not-before time, the first drain runs the held request or the second drain does not run the quick one.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Answer my bot but hold it for a bit so I can change my mind.`

> **Recursion guard.** The command line of `bots run` and `bots drain` must never contain an executor word: `claude`, `codex`, `opencode` or `vibe`. The runner's recursion guard reads the command lines of every ancestor process and fails the run on a match; `bots run` reports that with exit 3, while `bots drain` and `bots chat` report it as a failed run and never exit 3. Keep those words out of bot ids, temp paths and arguments, and start the commands from a plain terminal, not from inside an AI runtime session.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model. `STUB:park-edit=<file>` writes that file and asks on the first run. On a run whose prompt carries the answer, it writes `<file>.resumed`.

> **Hold margins.** The drain waits only for a request due within fifteen seconds of its pass. The block uses a hold of 45 for the request that must stay and a hold of 5 for the one that must run, so the startup time of the command line cannot move either request across that window.

### Commands

Run from the repository root in a POSIX shell. One block.

```bash
# 1. Build a throwaway world with two bots that ask a question.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-park" "$W/checkout/bots/pb-quick" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-park\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nDraft the parked note.\nSTUB:park-edit=parked-note.txt\n' > "$W/checkout/bots/pb-park/BOT.md"
printf -- '---\nid: pb-quick\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nDraft the quick note.\nSTUB:park-edit=quick-note.txt\n' > "$W/checkout/bots/pb-quick/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
item() { "$NODE" -e 'const fs=require("fs"),p=require("path");const d=process.argv[1];for(const f of fs.readdirSync(d)){if(!f.endsWith(".json"))continue;const i=JSON.parse(fs.readFileSync(p.join(d,f),"utf8"));console.log([i.id,i.botId,JSON.stringify(i.answer),String(i.resumeRequestId)].join(" | "))}' "$W"/state/*/needs-you; }
reqs() { "$NODE" -e 'const fs=require("fs"),p=require("path");const d=process.argv[1];for(const f of fs.readdirSync(d)){const r=JSON.parse(fs.readFileSync(p.join(d,f),"utf8"));console.log([f,r.workflowId,"attempts="+String(r.attempts??0),"notBefore="+String(r.notBefore??null)].join(" | "))}' "$W"/state/*/requests/inbox; }
# 2. Park the first bot, refuse a hold of 61, then answer with a hold of 45.
OUT="$(pbots run pb-park)"; echo "$OUT exit=$?"
ITEM="$(printf '%s\n' "$OUT" | sed -n 's/.*decision: item \([^ ]*\)\. See bots inbox\./\1/p')"; echo "item: $ITEM"
pbots answer "$ITEM" "keep it" --hold 61; echo "exit=$?"
item
pbots answer "$ITEM" "keep it" --hold 45; echo "exit=$?"
reqs
# 3. Drain at once: the held request stays for the next pass.
pbots drain; echo "exit=$?"
reqs
# 4. Park the second bot and answer with a hold of 5.
OUT="$(pbots run pb-quick)"; echo "$OUT exit=$?"
ITEM2="$(printf '%s\n' "$OUT" | sed -n 's/.*decision: item \([^ ]*\)\. See bots inbox\./\1/p')"; echo "item2: $ITEM2"
pbots answer "$ITEM2" "keep it" --hold 5; echo "exit=$?"
# 5. Drain again: the quick request runs in this pass, the held one still waits.
pbots drain; echo "exit=$?"
reqs
ls "$W/checkout/quick-note.txt.resumed"; echo "exit=$?"
ls "$W/checkout/parked-note.txt.resumed"; echo "exit=$?"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots item reqs
```

### Expected

- The first run prints `bots: pb-park run <run id> is waiting on a decision: item <item id>. See bots inbox.` with `exit=5`.
- The hold of 61 prints `bots: hold-invalid: --hold takes a whole number of seconds from 0 to 60` with `exit=4`, and the `item` helper still prints `null | null` for the answer and the resume request id.
- The hold of 45 prints `bots: item <item id> answered; resume request <request id> enqueued` with `exit=0`. The `reqs` helper prints the request file with `attempts=0` and a `notBefore` about 45 seconds after the answer.
- The first drain prints `bots: 1 request(s) remain in the watched folder for the next pass` with `exit=1`, and `reqs` still lists the same request file, unchanged.
- The second run prints `bots: pb-quick run <run id> is waiting on a decision: item <item id>. See bots inbox.` with `exit=5`, and the hold of 5 answer prints `bots: item <item id> answered; resume request <request id> enqueued` with `exit=0`.
- The second drain prints `<request id> ran` for the quick request and then `bots: 1 request(s) remain in the watched folder for the next pass` with `exit=1`. The `reqs` helper still lists only the held request.
- `quick-note.txt.resumed` exists with `exit=0`. `parked-note.txt.resumed` is missing and `ls` exits with a status other than 0.

### Evidence

The hold-invalid line with its exit, the open item line after it, both answer lines, the `reqs` lines before and after each drain, both drain outputs with their exits and the two resumed file listings.

### Pass / Fail

- **Pass**: the hold of 61 is refused with the item open, the hold of 45 request carries a not-before time and survives the first drain, the second drain runs the hold of 5 request in the same pass and leaves the held one waiting, and only the quick resumed file exists.
- **Fail**: the hold of 61 is accepted, the request has no not-before time, the first drain runs the held request, the second drain leaves the quick request waiting or both resumed files exist.
- **Skip**: only when node or git is unavailable, or the repository path itself contains an executor word, naming that blocker.

### Failure Triage

1. The hold of 61 exits 0: the bound moved. Read `HOLD_MAX_SECONDS` in `backend/lib/answer.ts`.
2. The first drain runs the held request: the wait window grew past the hold. Read `HOLD_WAIT_MS` in `backend/lib/request-drain.ts`.
3. The second drain leaves the quick request waiting: the not-before time was not written. Read the enqueue in `backend/lib/answer.ts`.
4. Both resumed files exist: the held request ran early. Read `notDueYet` in `backend/lib/request-queue.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `run-control/answer-hold-delays-resume.md` | Canonical per-feature execution contract |
| [../../feature-catalog/operator-loop/needs-you-answer.md](../../feature-catalog/operator-loop/needs-you-answer.md) | Feature-catalog source describing the answer verb |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/answer.ts` | The hold bound, `hold-invalid` and the not-before time on the resume request |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | `HOLD_WAIT_MS`, the wait for a request due soon and the remain line |
| `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` | `notDueYet` and the request shape |
| `.skilled/skills/system-skilled-bots/backend/tests/drain-hold.vitest.ts` | Automated coverage of the wait window and the next-pass case |
| `.skilled/skills/system-skilled-bots/backend/tests/take-back.vitest.ts` | Automated coverage of `hold-invalid` beside the take-back |

---

## 5. SOURCE METADATA

- Group: Run Control
- Playbook ID: BOT-351
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `run-control/answer-hold-delays-resume.md`
