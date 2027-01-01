---
title: "BOT-361 -- A cold resume carries what the parked run said"
description: "This scenario parks a stub run that said step 1 done, answers it, drains the resume and checks that the resumed prompt holds a block with those words before the question."
version: 1.0.3.0
---

# BOT-361 -- A cold resume carries what the parked run said

This document records the command, expected output and pass rule for `BOT-361`.

---

## 1. OVERVIEW

The stub run says `step 1 done` and then parks on a question. The operator answers. The drain starts the resumed run cold, because this executor kind opens no old session. The resumed prompt must carry a block with the last answer of the parked run. The block stands before the question and its answer, and it says that the text approves nothing and that the bot checks it before it goes on.

### Why This Matters

A cold run knows only the first prompt, the question and the answer. Without the block it can redo work that the parked run already did.

---

## 2. SCENARIO CONTRACT

- Objective: Verify that a cold resumed run gets a block with the last answer of the parked run, placed before the question.
- Real user request: `Answer my bot and let it continue without redoing what it already did.`
- Prompt: `Answer my bot and let it continue without redoing what it already did.`
- Expected execution process: build a throwaway world with the stub executor first on PATH, run the bot until it parks, answer the item, drain the resume, then read the prompt the resumed child got from its stub receipt and check the block and its place.
- Expected signals: the run exits 5 with an item id. The answer prints one enqueued resume request. The drain prints one `ran` line. The receipt of the resumed run holds the block label, the words `step 1 done` on the block text line, and the block stands before the marker line and the question line.
- Desired user-visible outcome: the resumed run sees what the parked run already did, and it does not redo it.
- Pass/fail: PASS if every signal appears and the block lines stand in the right order. FAIL if the block is missing, the words are missing, the block stands after the question, or the resumed run does not finish.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Answer my bot and let it continue without redoing what it already did.`

> **Recursion guard.** The command line of `bots run` and `bots drain` must never hold an executor binary name as its own word. The runner reads the command lines of every ancestor process and fails the run on a match. Keep those words out of bot ids, temp paths, the answer text and arguments, and start the commands from a plain terminal, not from inside an AI runtime session.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH, so the runtime kind in the bot file resolves to a stub that never calls a model. `STUB:decide` makes the first run park. `STUB:say=step 1 done` puts those words in the answer of the parked run. `STUB:last` keeps the resumed run from parking a second time. The stub writes a receipt under `$HOME/stub-receipts` with the prompt it got, and the scenario reads that receipt.

### Commands

Run from the repository root in a POSIX shell.

```bash
# 1. Build a throwaway world: a checkout, a home, a state root and a run tree, all under one temp folder.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-steps" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-steps\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nDraft the note and ask before sending it.\nSTUB:decide=Send the note to the team?\nSTUB:option=send it\nSTUB:option=keep it\nSTUB:say=step 1 done\nSTUB:last=note kept\n' > "$W/checkout/bots/pb-steps/BOT.md"
# 2. Commit the world (the run binds its result to HEAD) and define two helpers.
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
records() { "$NODE" -e 'const fs=require("fs"),p=require("path");for(const d of process.argv.slice(1))for(const f of fs.readdirSync(d)){const r=JSON.parse(fs.readFileSync(p.join(d,f),"utf8"));console.log([r.identity.runId,r.identity.botId,r.exit.reason].join(" | "))}' "$W"/state/*/records; }
# 3. Run until it parks and take the item id from the output.
OUT="$(pbots run pb-steps)"; echo "$OUT exit=$?"
ITEM="$(printf '%s\n' "$OUT" | sed -n 's/.*decision: item \([^ ]*\)\. See bots inbox\./\1/p')"; echo "item: $ITEM"
# 4. Answer once and drain. The resumed run starts cold, because this kind opens no old session.
pbots answer "$ITEM" "keep it"; echo "exit=$?"
pbots drain; echo "exit=$?"
records
# 5. Read the prompt the resumed child got from its stub receipt and check the block and its place.
RESUMED="$(records | grep 'pb-steps | converged' | cut -d'|' -f1 | tr -d ' ')"
echo "resumed: $RESUMED"
PROMPT="$("$NODE" -e 'const fs=require("fs");process.stdout.write(JSON.parse(fs.readFileSync(process.argv[1],"utf8")).prompt)' "$W/acct/stub-receipts/$RESUMED.json")"
B="$(printf '%s\n' "$PROMPT" | grep -n '^What the earlier run said it had done' | cut -d: -f1)"
T="$(printf '%s\n' "$PROMPT" | grep -n '^Earlier run' | grep 'step 1 done' | cut -d: -f1)"
M="$(printf '%s\n' "$PROMPT" | grep -n '^An earlier run of this bot stopped to ask' | cut -d: -f1)"
Q="$(printf '%s\n' "$PROMPT" | grep -n '^Question: ' | cut -d: -f1)"
echo "block line=$B block text line=$T marker line=$M question line=$Q"
test -n "$B" && test -n "$T" && test -n "$M" && test -n "$Q" && test "$B" -lt "$M" && test "$M" -lt "$Q"
echo "order exit=$?"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots records
```

### Expected

- The run: `bots: pb-steps run <run id> is waiting on a decision: item <item id>. See bots inbox.` and `exit=5`.
- The answer: `bots: item <item id> answered; resume request <request id> enqueued` and `exit=0`.
- The drain: one line `<request id> ran` and `exit=0`.
- `records` prints two `pb-steps` lines: the parked run with `awaiting-decision` and the resumed run with `converged`.
- The line `block line=<n> block text line=<n> marker line=<n> question line=<n>` prints four numbers. The block text line holds `step 1 done`.
- The block prints `order exit=0`, which means the block label stands before the marker line and the marker line stands before the question line.

### Evidence

Every command's output with its exit, the extracted item id, the `records` lines and the four line numbers with the `order exit` line.

### Pass / Fail

- **Pass**: the run parks, the answer enqueues one request, the drain runs it, and the resumed prompt holds the block with `step 1 done` before the question, with `order exit=0`.
- **Fail**: the block or its words are missing from the resumed prompt, the block stands after the question, the drain does not finish the run, or `order exit` is not 0.
- **Skip**: only when node or git is unavailable, or the repository path itself holds an executor binary name as its own word, naming that blocker.

### Failure Triage

1. An empty `ITEM`: the run did not park. Check the bot file and read BOT-015 first.
2. `item-unknown` on the answer: the answer resolved another state root. Check `$W/checkout/bots/config.json`.
3. The drain quarantines or retries: read the resume path in `backend/lib/runner.ts`.
4. `order exit=1` with all four numbers present: the block stands in the wrong place. Read `buildResumedPrompt` in `backend/lib/needs-you.ts`.
5. The block text line is missing but the label line is present: the parked answer did not read. Read `readRunAnswer` in `backend/lib/runner.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Scenario index |
| `manual-run/resumed-run-knows-what-was-done.md` | Focused execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | Writes the block and places it in the resumed prompt |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Adds the block to a cold resumed run and drops it over budget |
| `.skilled/skills/system-skilled-bots/backend/tests/resume.vitest.ts` | Automated coverage of the block and its place |
| `.skilled/skills/system-skilled-bots/backend/tests/session-resume.vitest.ts` | A reopened session keeps the prompt of today |
| [Needs-you answer](../../references/feature-catalog/features--needs-you-and-vault.md#needs-you-answer) | Needs-you answer catalog entry |

---

## 5. SOURCE METADATA

- Group: Manual Run
- Playbook ID: BOT-361
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `manual-run/resumed-run-knows-what-was-done.md`
