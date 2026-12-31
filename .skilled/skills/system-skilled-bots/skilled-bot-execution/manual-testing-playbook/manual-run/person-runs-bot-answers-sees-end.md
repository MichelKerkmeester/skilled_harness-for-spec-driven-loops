---
title: BOT-359 -- A person runs a bot, answers its question and sees the end
description: This scenario validates the manual run loop for `BOT-359`. It follows one conversation in which a person asks an agent to run a bot, answers the question the run parks on, and sees the resumed run finish, with one bash block that proves the end state.
version: 1.0.0.0
---

# BOT-359 -- A person runs a bot, answers its question and sees the end

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-359`.

---

## 1. OVERVIEW

A person asks an agent to run a bot. The agent runs it, and the run parks on a question with exit 5. The agent reads the inbox, tells the person the question and names the item. The person answers in plain words. The agent answers the item with those words, and one resume request is enqueued. The agent drains the queue, the resumed run completes, and the agent shows the person the end state: two run records, the answered item, the file the resumed run wrote, and an empty inbox.

### Why This Matters

This is the whole operator loop in one conversation. A person never touches a state file or a request id. The agent carries the item id from the run line to the answer and the resume, and the person sees the question, the answer and the end.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-359` and confirm the expected signals without contradictory evidence.

- Objective: Prove one conversation carries a person from asking for a run to seeing its end, through the parked question and the answer that resumes it.
- Real user request: `Run my loop bot, answer its question when it asks, and show me the end.`
- Prompt: `Run my loop bot, answer its question when it asks, and show me the end.`
- Expected execution process: build the world with a bot that parks an edit, run it, read the inbox, answer the item with the person's words, drain the resume, then read the records, the item, the resumed file and the inbox again.
- Expected signals: the run prints `bots: pb-loop run <run id> is waiting on a decision: item <item id>. See bots inbox.` with `exit=5`, the inbox lists the item as open with the question `Keep the parked edit?`, the answer prints `bots: item <item id> answered; resume request <request id> enqueued` with `exit=0`, the drain prints `<request id> ran` with `exit=0`, the records read `awaiting-decision` then `converged`, and the last inbox prints `bots: no open or expired needs-you items` with `exit=0`.
- Desired user-visible outcome: the person sees the question, gives the answer in their own words, and sees the bot finish.
- Pass/fail: PASS if the run parks, the answer enqueues one resume, the drain completes it and the end state shows two records, the answered item, the resumed file and an empty inbox. FAIL if the run completes without asking, the answer is refused, the resume never runs, or the inbox still lists the item.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Run my loop bot, answer its question when it asks, and show me the end.`

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model. `STUB:park-edit=loop-note.txt` writes that file and asks on the first run. On a run whose prompt carries the answer, it checks the file is still there and writes `loop-note.txt.resumed`.

### The conversation

The person and the agent speak in plain words. The agent carries every id and runs every command.

1. The person says: `Run my loop bot and tell me what it needs.` The agent runs `bots run pb-loop`. The run parks with exit 5 and names an item. The agent reads the inbox and tells the person: the bot asks `Keep the parked edit?`, and names the item id.
2. The person says: `Keep it.` The agent runs `bots answer <item id> "keep it"` with the person's own words. The answer is stored and one resume request is enqueued. The agent tells the person the bot will finish on the next drain.
3. The agent runs `bots drain`. The resumed run completes. The agent shows the end state and tells the person: the bot is done, the resumed file is written, and nothing waits for an answer.

The block below runs the same steps and proves the end state.

### Commands

Run from the repository root in a POSIX shell. One block.

```bash
# 1. Build a throwaway world with one bot that parks an edit.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-loop" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-loop\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nDraft the loop note.\nSTUB:park-edit=loop-note.txt\n' > "$W/checkout/bots/pb-loop/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
records() { "$NODE" -e 'const fs=require("fs"),p=require("path");const d=process.argv[1];for(const f of fs.readdirSync(d)){const r=JSON.parse(fs.readFileSync(p.join(d,f),"utf8"));console.log([r.identity.runId,r.identity.botId,r.exit.reason,String(r.exit.class)].join(" | "))}' "$W"/state/*/records; }
item() { "$NODE" -e 'const fs=require("fs"),p=require("path");const d=process.argv[1];for(const f of fs.readdirSync(d)){if(!f.endsWith(".json"))continue;const i=JSON.parse(fs.readFileSync(p.join(d,f),"utf8"));console.log([i.id,i.botId,i.answer===null?"null":JSON.stringify(i.answer.text),String(i.resumeRequestId??null)].join(" | "))}' "$W"/state/*/needs-you; }
pbots enable pb-loop >/dev/null 2>&1; echo "enable exit=$?"
# 2. Turn 1. The person asks for the run. The agent runs the bot, and it parks.
OUT="$(pbots run pb-loop)"; echo "$OUT exit=$?"
ITEM="$(printf '%s\n' "$OUT" | sed -n 's/.*decision: item \([^ ]*\)\. See bots inbox\./\1/p')"; echo "item: $ITEM"
pbots inbox; echo "exit=$?"
# 3. Turn 2. The person answers. The agent answers the item with those words.
pbots answer "$ITEM" "keep it"; echo "exit=$?"
# 4. Turn 3. The agent drains the resume and shows the end state.
pbots drain; echo "exit=$?"
records
item
ls "$W/checkout/loop-note.txt.resumed"; echo "exit=$?"
pbots inbox; echo "exit=$?"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots records item
```

### Expected

- The enable prints `enable exit=0`.
- The run prints `bots: pb-loop run <run id> is waiting on a decision: item <item id>. See bots inbox.` with `exit=5`, and the `item:` echo prints the same item id.
- The first `pbots inbox` prints the notice `bots: 'inbox' is now 'bots list'; the old name keeps working`, one open row naming the item id and `pb-loop`, and the question line `Keep the parked edit?`, with `exit=0`.
- The answer prints `bots: item <item id> answered; resume request <request id> enqueued` with `exit=0`.
- The drain prints `<request id> ran` with `exit=0`.
- `records` prints two rows: `<run id> | pb-loop | awaiting-decision | operator` for the parked run and `<run id> | pb-loop | converged | null` for the resumed run.
- `item` prints one row: `<item id> | pb-loop | "keep it" | <request id>`.
- `ls` prints the path of `loop-note.txt.resumed` with `exit=0`.
- The last `pbots inbox` prints the notice again and the lines `bots: no open or expired needs-you items` and `A bot that needs an answer appears here.`, with `exit=0`.

### Evidence

The parked run line with exit 5, the open inbox row with the question, the answer line with the enqueued resume request, the drain's `ran` line, the two record rows, the answered item row, the resumed file and the empty final inbox.

### Pass / Fail

- **Pass**: every expected signal above appears, in order, with its exit status.
- **Fail**: the run completes without parking, the answer is refused, the drain runs nothing, a record is missing, the resumed file is absent, or the final inbox still lists the item.
- **Skip**: only when node or git is unavailable, naming that blocker.

### Failure Triage

1. The run completes with exit 0: the stub never parked. Read the `park-edit` word in `backend/tests/fixtures/stub-executor` and the parking path in `backend/lib/needs-you.ts`.
2. The answer is refused: the item id was misread from the run line. Read the sed extraction in the block and `answerItem` in `backend/lib/answer.ts`.
3. The drain prints no `ran` line: the resume request was not enqueued. Read the answer line and `backend/lib/request-queue.ts`.
4. The final inbox still lists the item: the answer did not close it. Read the item row and `backend/lib/needs-you.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `manual-run/person-runs-bot-answers-sees-end.md` | Canonical per-feature execution contract |
| [../../feature-catalog/operator-loop/needs-you-answer.md](../../feature-catalog/operator-loop/needs-you-answer.md) | Feature-catalog source describing the answer and the resume |
| [../../feature-catalog/operator-loop/needs-you-items.md](../../feature-catalog/operator-loop/needs-you-items.md) | Feature-catalog source describing the parked item |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | The run, inbox, answer and drain verbs and their exit codes |
| `.skilled/skills/system-skilled-bots/backend/lib/answer.ts` | The answer, the resume request and the item update |
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | The parked item and its states |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | The drain that runs the resume request |
| `.skilled/skills/system-skilled-bots/backend/tests/answer.vitest.ts` | Automated coverage of the answer and the resume |
| `.skilled/skills/system-skilled-bots/backend/tests/needs-you.vitest.ts` | Automated coverage of parking and holds |

---

## 5. SOURCE METADATA

- Group: Manual Run
- Playbook ID: BOT-359
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `manual-run/person-runs-bot-answers-sees-end.md`
