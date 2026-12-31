---
title: BOT-350 -- Taking back an answer reopens the item and drops its resume
description: This scenario validates run control for `BOT-350`. It focuses on `bots answer <item-id> --take-back` reopening an answered item, dropping the waiting resume request, and refusing once the resumed run has started or inside a bot run.
version: 1.0.0.0
---

# BOT-350 -- Taking back an answer reopens the item and drops its resume

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-350`.

---

## 1. OVERVIEW

An answer can be taken back while its resume request still waits. `bots answer <item-id> --take-back` removes the answer and the permission given with it, drops the queued resume request and prints one JSON document whose `result` is `reopened`. The item is open again and a new answer queues a resume under the same request id. Once the resumed run has started, the take-back prints `already-started` and changes nothing. The verb runs from the terminal only and never inside a bot run.

### Why This Matters

A wrong yes would otherwise run the bot on words the operator regrets. The take-back is the undo for an answer, and it must leave no resume behind that would run the bot anyway.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-350` and confirm the expected signals without contradictory evidence.

- Objective: Prove a take-back reopens the item, drops the waiting resume request, refuses after the run started and refuses inside a bot run.
- Real user request: `I answered my bot too fast. Take the answer back before it runs.`
- Prompt: `I answered my bot too fast. Take the answer back before it runs.`
- Expected execution process: build the world, run the bot until it parks, answer the item, take the answer back, read the item and the request folder, answer again, drain the resume, try the take-back again, then try it inside a bot run.
- Expected signals: the take-back prints `{"version":1,"id":"<item id>","result":"reopened"}` with `exit=0`, the item then shows no answer and no resume request, the request folder is empty, a second answer reuses the same request id, the drain runs it, a later take-back prints `already-started`, and a take-back inside a bot run prints `bots: child-write-refused` with `exit=2`.
- Desired user-visible outcome: the operator takes a wrong answer back and the bot does not run on it.
- Pass/fail: PASS if every signal appears and the request id is the same before and after the take-back. FAIL if the item stays answered, a resume request survives the take-back, the re-answer queues a new id or the take-back inside a bot run succeeds.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `I answered my bot too fast. Take the answer back before it runs.`

> **Recursion guard.** The command line of `bots run` and `bots drain` must never contain an executor word: `claude`, `codex`, `opencode` or `vibe`. The runner's recursion guard reads the command lines of every ancestor process and fails the run on a match; `bots run` reports that with exit 3, while `bots drain` and `bots chat` report it as a failed run and never exit 3. Keep those words out of bot ids, temp paths and arguments, and start the commands from a plain terminal, not from inside an AI runtime session.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model. `STUB:park-edit=parked-note.txt` writes that file and asks on the first run. On a run whose prompt carries the answer, it checks the file is still there and writes `parked-note.txt.resumed`.

### Commands

Run from the repository root in a POSIX shell. One block.

```bash
# 1. Build a throwaway world with one bot that asks a question.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-park" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-park\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nDraft the parked note.\nSTUB:park-edit=parked-note.txt\n' > "$W/checkout/bots/pb-park/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
item() { "$NODE" -e 'const fs=require("fs"),p=require("path");const d=process.argv[1];for(const f of fs.readdirSync(d)){if(!f.endsWith(".json"))continue;const i=JSON.parse(fs.readFileSync(p.join(d,f),"utf8"));console.log([i.id,i.botId,String(i.kind??"decision"),JSON.stringify(i.answer),String(i.resumeRequestId)].join(" | "))}' "$W"/state/*/needs-you; }
# 2. Run the bot until it parks, then answer the item.
OUT="$(pbots run pb-park)"; echo "$OUT exit=$?"
ITEM="$(printf '%s\n' "$OUT" | sed -n 's/.*decision: item \([^ ]*\)\. See bots inbox\./\1/p')"; echo "item: $ITEM"
pbots answer "$ITEM" "keep it"; echo "exit=$?"
item
# 3. Take the answer back and read the item and the request folder.
pbots answer "$ITEM" --take-back; echo "exit=$?"
item
Q="$(echo "$W"/state/*/requests)"; ls "$Q/inbox"; echo "inbox listed: exit=$?"
pbots inbox; echo "exit=$?"
# 4. A take-back on an open item changes nothing, and a new answer reuses the request id.
pbots answer "$ITEM" --take-back; echo "exit=$?"
pbots answer "$ITEM" "keep it"; echo "exit=$?"
# 5. Drain the resume, then try the take-back once the run has started.
pbots drain; echo "exit=$?"
ls "$W/checkout/parked-note.txt.resumed"; echo "exit=$?"
pbots answer "$ITEM" --take-back; echo "exit=$?"
# 6. A take-back inside a bot run is refused.
SKILLED_BOT_RUN_ID=r-child pbots answer "$ITEM" --take-back; echo "exit=$?"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots item
```

### Expected

- The run prints `bots: pb-park run <run id> is waiting on a decision: item <item id>. See bots inbox.` with `exit=5`.
- The answer prints `bots: item <item id> answered; resume request <request id> enqueued` with `exit=0`, and the `item` helper shows the answer object with `"scope":"once"` and the resume request id.
- The take-back prints `{"version":1,"id":"<item id>","result":"reopened"}` with `exit=0`. The `item` helper then prints `null | null` for the answer and the resume request id.
- The request inbox lists no file and `ls` exits 0. `pbots inbox` lists the item as `open` with the question `Keep the parked edit?`.
- A second take-back on the open item prints `{"version":1,"id":"<item id>","result":"reopened"}` with `exit=0` and changes nothing.
- The new answer prints `bots: item <item id> answered; resume request <request id> enqueued` with the same request id as before, `exit=0`.
- The drain prints `<request id> ran` with `exit=0`, and `parked-note.txt.resumed` exists with `exit=0`.
- The take-back after the run prints `{"version":1,"id":"<item id>","result":"already-started"}` with `exit=0`.
- The take-back inside a bot run prints `bots: child-write-refused` with `exit=2`.

### Evidence

The run line with its exit, both answer lines with the request id, both take-back documents, the `item` helper lines before and after, the empty request inbox listing, the open inbox line, the drain line, the resumed file listing and the child refusal line.

### Pass / Fail

- **Pass**: the take-back reopens the item, the request folder is empty afterwards, the re-answer reuses the request id, the drain runs the resume, the later take-back reads `already-started` and the child take-back exits 2.
- **Fail**: the item keeps its answer, a resume request survives, the re-answer names a new request id, the drain does not run or the child take-back exits 0.
- **Skip**: only when node or git is unavailable, or the repository path itself contains an executor word, naming that blocker.

### Failure Triage

1. The take-back prints `item-unknown`: the item id was captured wrong. Read the run line again.
2. The request folder still holds a file: the take-back did not drop the resume. Read `takeBackAnswer` in `backend/lib/answer.ts`.
3. The re-answer names a new request id: the seen marker was not cleared. Read the enqueue path in `backend/lib/answer.ts`.
4. The child take-back exits 0: the child bar did not fire. Read `CHILD_REFUSED_VERBS` in `.skilled/bin/bots.cjs`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `run-control/answer-take-back.md` | Canonical per-feature execution contract |
| [../../feature-catalog/operator-loop/needs-you-answer.md](../../feature-catalog/operator-loop/needs-you-answer.md) | Feature-catalog source describing the answer verb |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/answer.ts` | `takeBackAnswer`, its three results and the resume drop |
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | The item write that reopens the question |
| `.skilled/bin/bots.cjs` | `takeBackVerb`, the JSON document and the child bar |
| `.skilled/skills/system-skilled-bots/backend/tests/take-back.vitest.ts` | Automated take-back, hold and child refusal coverage |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | Automated coverage of the child bar on the run verb |

---

## 5. SOURCE METADATA

- Group: Run Control
- Playbook ID: BOT-350
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `run-control/answer-take-back.md`
