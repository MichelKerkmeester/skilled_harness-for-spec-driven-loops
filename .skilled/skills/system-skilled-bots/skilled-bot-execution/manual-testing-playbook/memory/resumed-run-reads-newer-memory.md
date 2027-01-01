---
title: "BOT-368 -- A resumed run reads the facts of now"
description: "This scenario stores a fact, parks a stub run on a question, changes the facts while the bot waits, answers and drains the resume, then checks that the resumed prompt carries the facts of the answer moment and not the facts of the park moment, with the question and the answer word for word."
version: 1.0.3.0
---

# BOT-368 -- A resumed run reads the facts of now

This document records the command, expected output and pass rule for `BOT-368`.

---

## 1. OVERVIEW

The operator stores one shared fact and runs a bot that parks on a question. While the bot waits, the operator forgets that fact and stores a new one. The operator answers, and the drain starts the resumed run. The resumed prompt must carry the block the memory files hold at the answer moment, must not carry the block of the park moment, and must keep the question and the answer word for word. The memory block stands before the decision line, where a composed prompt puts it.

### Why This Matters

A fact the operator stores while a bot waits on an answer is a fact the operator expects the bot to read when it goes on. A resumed run that kept the facts of the park moment would work from notes the operator already corrected, and a swap that touched the question or the answer would change what the operator approved.

---

## 2. SCENARIO CONTRACT

- Objective: Verify that a resumed run swaps the memory blocks of its parked prompt for the blocks the files hold when the answer arrives, and that nothing after the decision line moves.
- Real user request: `Correct my notes while my bot waits, then let it go on with the corrected notes.`
- Prompt: `Correct my notes while my bot waits, then let it go on with the corrected notes.`
- Expected execution process: build a throwaway world with the stub executor first on PATH, store one shared fact, run the bot until it parks, forget that fact and store a new one, answer the item, drain the resume, then read the prompt the resumed child got from its stub receipt and check the facts and their place.
- Expected signals: the run exits 5 with an item id. The forget and the new append each exit 0. The answer prints one enqueued resume request. The drain prints one `ran` line. The receipt of the resumed run holds the new fact once, the old fact zero times, the question line and the answer line, and the memory block stands before the decision line.
- Desired user-visible outcome: the resumed run works from the facts of the answer moment, and the operator sees the corrected fact in the prompt the child received.
- Pass/fail: PASS if every signal appears and the checks print `facts exit=0` and `place exit=0`. FAIL if the old fact is still in the prompt, the new fact is missing, the question or the answer changed, the block stands after the decision line, or the resumed run does not finish.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Correct my notes while my bot waits, then let it go on with the corrected notes.`

> **Recursion guard.** The command line of `bots run` and `bots drain` must never hold an executor binary name as its own word. The runner reads the command lines of every ancestor process and fails the run on a match. Keep those words out of bot ids, temp paths, the answer text and arguments, and start the commands from a plain terminal, not from inside an AI runtime session.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH, so the runtime kind in the bot file resolves to a stub that never calls a model. `STUB:decide` makes the first run park. `STUB:last` keeps the resumed run from parking a second time, because a prompt that carries an answer and a `STUB:last` line asks no second question. The stub writes a receipt under `$HOME/stub-receipts` with the prompt it got, and the scenario reads that receipt. No network is used.

### Commands

Run from the repository root in a POSIX shell.

```bash
# 1. Build a throwaway world: a checkout, a home, a state root and a run tree, all under one temp folder.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-mem" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-mem\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nDraft the note and ask before sending it.\nSTUB:decide=Send the note to the team?\nSTUB:option=send it\nSTUB:option=keep it\nSTUB:last=note kept\n' > "$W/checkout/bots/pb-mem/BOT.md"
# 2. Commit the world (the run binds its result to HEAD) and define two helpers.
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
records() { "$NODE" -e 'const fs=require("fs"),p=require("path");for(const d of process.argv.slice(1))for(const f of fs.readdirSync(d)){const r=JSON.parse(fs.readFileSync(p.join(d,f),"utf8"));console.log([r.identity.runId,r.identity.botId,r.exit.reason].join(" | "))}' "$W"/state/*/records; }
# 3. Store the fact of the park moment, then run until it parks and take the item id from the output.
pbots remember "the sales sheet is Q3"; echo "exit=$?"
OUT="$(pbots run pb-mem)"; echo "$OUT exit=$?"
ITEM="$(printf '%s\n' "$OUT" | sed -n 's/.*decision: item \([^ ]*\)\. See bots inbox\./\1/p')"; echo "item: $ITEM"
# 4. Change the facts while the bot waits: forget the old fact by its id, then store the new one.
ID="$(pbots remember --list --json | "$NODE" -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{console.log(JSON.parse(s).entries[0].id)})')" && echo "entry: $ID"
pbots remember --forget "$ID"; echo "exit=$?"
pbots remember "the sales sheet is Q4"; echo "exit=$?"
# 5. Answer once and drain. The resumed run starts cold, because this kind opens no old session.
pbots answer "$ITEM" "keep it"; echo "exit=$?"
pbots drain; echo "exit=$?"
records
# 6. Read the prompt the resumed child got from its stub receipt and check the facts of now.
RESUMED="$(records | grep 'pb-mem | converged' | cut -d'|' -f1 | tr -d ' ')"
echo "resumed: $RESUMED"
PROMPT="$("$NODE" -e 'const fs=require("fs");process.stdout.write(JSON.parse(fs.readFileSync(process.argv[1],"utf8")).prompt)' "$W/acct/stub-receipts/$RESUMED.json")"
Q4="$(printf '%s\n' "$PROMPT" | grep -c 'the sales sheet is Q4' || true)"
Q3="$(printf '%s\n' "$PROMPT" | grep -c 'the sales sheet is Q3' || true)"
QUE="$(printf '%s\n' "$PROMPT" | grep -c '^Question: Send the note to the team?$' || true)"
ANS="$(printf '%s\n' "$PROMPT" | grep -c '^Answer: keep it$' || true)"
echo "new fact=$Q4 old fact=$Q3 question=$QUE answer=$ANS"
test "$Q4" -eq 1 && test "$Q3" -eq 0 && test "$QUE" -eq 1 && test "$ANS" -eq 1
echo "facts exit=$?"
# 7. The memory block stands before the decision line, where a composed prompt puts it.
M="$(printf '%s\n' "$PROMPT" | grep -n '^<memory file=' | head -1 | cut -d: -f1)"
D="$(printf '%s\n' "$PROMPT" | grep -n '^If you reach a decision' | head -1 | cut -d: -f1)"
echo "memory line=$M decision line=$D"
test -n "$M" && test -n "$D" && test "$M" -lt "$D"
echo "place exit=$?"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots records
```

### Expected

- The first remember: `bots: entry 1 in <state root>/memory/shared.md (1 of 60 entries, ... of 3600 bytes)` and `exit=0`.
- The run: `bots: pb-mem run <run id> is waiting on a decision: item <item id>. See bots inbox.` and `exit=5`.
- The forget: `bots: entry <id> forgotten from <state root>/memory/shared.md (...)` and `exit=0`.
- The second remember: `bots: entry 1 in <state root>/memory/shared.md (1 of 60 entries, ... of 3600 bytes)` and `exit=0`.
- The answer: `bots: item <item id> answered; resume request <request id> enqueued` and `exit=0`.
- The drain: one line `<request id> ran` and `exit=0`.
- `records` prints two `pb-mem` lines: the parked run with `awaiting-decision` and the resumed run with `converged`.
- The line `new fact=1 old fact=0 question=1 answer=1` prints those four numbers, and `facts exit=0`.
- The line `memory line=<n> decision line=<n>` prints two numbers with the memory line the smaller one, and `place exit=0`.

### Evidence

Every command's output with its exit, the extracted item id and entry id, the `records` lines, the four fact counts with `facts exit`, and the two line numbers with `place exit`.

### Pass / Fail

- **Pass**: the run parks, the facts change while it waits, the answer enqueues one request, the drain runs it, and the resumed prompt holds the new fact once, the old fact zero times, the question and the answer word for word, with the memory block before the decision line. Both checks print exit 0.
- **Fail**: the old fact still stands in the resumed prompt, the new fact is missing, the question or the answer line changed, the block stands after the decision line, the drain does not finish the run, or either check prints a non-zero exit.
- **Skip**: only when node or git is unavailable, or the repository path itself holds an executor binary name as its own word, naming that blocker.

### Failure Triage

1. An empty `ITEM`: the run did not park. Check the bot file and read BOT-015 first.
2. An empty `ID`: the list named no entry. Check that the first remember printed `exit=0` and read `bots remember --list` by hand.
3. `item-unknown` on the answer: the answer resolved another state root. Check `$W/checkout/bots/config.json`.
4. The drain quarantines or retries: read the resume path in `backend/lib/runner.ts`.
5. `facts exit=1` with `old fact=1`: the resumed run kept the facts of the park moment. Read `swapMemoryBlocks` in `backend/lib/memory.ts` and its call in `backend/lib/runner.ts`.
6. `place exit=1` with both numbers present: the block stands after the decision line. Read `swapMemoryBlocks` in `backend/lib/memory.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `skilled-bot-execution/manual-testing-playbook/manual-testing-playbook.md` | Scenario index |
| `skilled-bot-execution/manual-testing-playbook/memory/memory-block-injected.md` | The block and its place in a fresh prompt (BOT-049) |
| `skilled-bot-execution/manual-testing-playbook/manual-run/resumed-run-knows-what-was-done.md` | The block a cold resume carries (BOT-361) |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/memory.ts` | Writes the blocks and swaps them by position |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Reads both files for a resumed run and swaps the blocks after the working-place and run-end lines are placed |
| `.skilled/skills/system-skilled-bots/backend/tests/memory.vitest.ts` | Direct coverage of the swap and its decoys |
| `.skilled/skills/system-skilled-bots/backend/tests/resume.vitest.ts` | Automated coverage of the resumed prompt, the secret guard and the budget note |
| `skilled-bot-execution/references/feature-catalog/features--conversations-and-memory.md` | Memory catalog entry |

---

## 5. SOURCE METADATA

- Group: Memory
- Playbook ID: BOT-368
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `memory/resumed-run-reads-newer-memory.md`
