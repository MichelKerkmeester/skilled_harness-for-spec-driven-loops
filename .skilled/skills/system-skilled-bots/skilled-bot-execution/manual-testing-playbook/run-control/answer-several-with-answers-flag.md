---
title: BOT-352 -- Answering several questions with --answers takes one entry per question
description: This scenario validates run control for `BOT-352`. It focuses on `bots answer <item-id> --answers <json>` settling a batch item with one entry per question, and on the refusals of a text alone, a wrong count, both forms together and the list form on a single question.
version: 1.0.0.0
---

# BOT-352 -- Answering several questions with --answers takes one entry per question

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-352`.

---

## 1. OVERVIEW

A run can ask several questions at once and park them as one batch item. `bots answer <item-id> --answers <json>` settles it with one entry per question and no positional text. A text alone on a batch item is refused with `batch-needs-answers`, the list form on a single question item with `answers-need-batch`, both forms together in the CLI parser, and a list whose count does not match the questions with `answers-invalid`. The answered item stores one entry per question and a joined text, and one resume request is queued.

### Why This Matters

One text cannot hold one answer per question. Without the list form an operator would answer the first question and leave the rest hanging, and the bot would resume on half an answer.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-352` and confirm the expected signals without contradictory evidence.

- Objective: Prove `--answers` settles a batch item with one entry per question and that the four wrong forms are refused.
- Real user request: `My bot asked me two things at once. Answer both and let it continue.`
- Prompt: `My bot asked me two things at once. Answer both and let it continue.`
- Expected execution process: build the world with two bots, forge a batch item for the first, park a single question with the second, try a text alone, a short list, the full list twice, both forms together and the list form on the single item, reading the item after each step.
- Expected signals: the text alone exits 4 with `bots: batch-needs-answers: the item asks several questions. Send one answer entry for each question`, the short list exits 4 with `bots: answers-invalid: answers-count. Fix the answers and try again`, the full list exits 0 and queues one resume request, the repeat answers `duplicate: already queued` with the same request id, both forms together exit 2 with `bots: answer takes a text or --answers, not both`, and the list on the single item exits 4 with `bots: answers-need-batch: the item asks one question. Send a single text answer instead`.
- Desired user-visible outcome: the operator answers every question of a batch in one call and the bot resumes once.
- Pass/fail: PASS if every refusal names its reason with its exit and the full list stores both entries with one resume request. FAIL if a wrong form is accepted, the count is not checked or the repeat queues a second request.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `My bot asked me two things at once. Answer both and let it continue.`

> **Recursion guard.** The command line of `bots run` and `bots drain` must never contain an executor word: `claude`, `codex`, `opencode` or `vibe`. The runner's recursion guard reads the command lines of every ancestor process and fails the run on a match; `bots run` reports that with exit 3, while `bots drain` and `bots chat` report it as a failed run and never exit 3. Keep those words out of bot ids, temp paths and arguments, and start the commands from a plain terminal, not from inside an AI runtime session.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model. The shipped stub prints at most one decision block, so the batch item is forged into the world's needs-you folder in the shape the code validates, the way the automated tests build one. The single question item is parked by a real run of the second bot.

### Commands

Run from the repository root in a POSIX shell. One block.

```bash
# 1. Build a throwaway world with two bots.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-batch" "$W/checkout/bots/pb-one" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-batch\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nWrite the weekly notes.\n' > "$W/checkout/bots/pb-batch/BOT.md"
printf -- '---\nid: pb-one\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nDraft the single note.\nSTUB:decide=Which channel should hold the note?\nSTUB:option=email\nSTUB:option=chat\n' > "$W/checkout/bots/pb-one/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
item() { "$NODE" -e 'const fs=require("fs"),p=require("path");const d=process.argv[1];for(const f of fs.readdirSync(d)){if(!f.endsWith(".json"))continue;const i=JSON.parse(fs.readFileSync(p.join(d,f),"utf8"));const a=i.answer;console.log([i.id,i.botId,"questions="+(i.questions?i.questions.length:1),a?JSON.stringify(a.text):"null",a&&a.answers?JSON.stringify(a.answers):"null",String(i.resumeRequestId)].join(" | "))}' "$W"/state/*/needs-you; }
# 2. Approve both bots and forge the batch item the way a run that asked two questions would leave it.
pbots enable pb-batch; echo "exit=$?"
pbots enable pb-one; echo "exit=$?"
mkdir -p "$W/state/local%2Fbots-playbook/needs-you"
NOW="$("$NODE" -p 'new Date().toISOString().slice(0, 19) + "Z"')"
LATER="$("$NODE" -p 'new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 19) + "Z"')"
"$NODE" -e 'const fs=require("fs");const [file,now,later]=process.argv.slice(1);const item={id:"r-batch0001",runId:"r-batch0001",botId:"pb-batch",identity:"local/bots-playbook",question:"Which channel should hold the notes?",options:["email","chat"],questions:[{id:"q1",text:"Which channel should hold the notes?",required:true,options:[{label:"email",description:null},{label:"chat",description:null}],asks:"answer"},{id:"q2",text:"Which day should the notes go out?",required:true,options:null,asks:"answer"}],createdAt:now,expiresAt:later,evidence:[],prompt:"Write the weekly notes.",specFolder:null,answer:null,resumeRequestId:null};fs.writeFileSync(file,JSON.stringify(item,null,2)+"\n");console.log("forged:",file)' "$W/state/local%2Fbots-playbook/needs-you/r-batch0001.json" "$NOW" "$LATER"; echo "exit=$?"
pbots inbox; echo "exit=$?"
# 3. Park a single question item with a real run of the second bot.
OUT="$(pbots run pb-one)"; echo "$OUT exit=$?"
ONE="$(printf '%s\n' "$OUT" | sed -n 's/.*decision: item \([^ ]*\)\. See bots inbox\./\1/p')"; echo "single item: $ONE"
# 4. Try the four wrong forms, then the full list twice.
pbots answer r-batch0001 "email"; echo "exit=$?"
pbots answer r-batch0001 --answers '[{"questionId":"q1","text":"email","selected":["email"],"note":null}]'; echo "exit=$?"
pbots answer r-batch0001 --answers '[{"questionId":"q1","text":"email","selected":["email"],"note":null},{"questionId":"q2","text":"Friday","selected":[],"note":null}]'; echo "exit=$?"
item
pbots answer r-batch0001 --answers '[{"questionId":"q1","text":"email","selected":["email"],"note":null},{"questionId":"q2","text":"Friday","selected":[],"note":null}]'; echo "exit=$?"
pbots answer r-batch0001 "email" --answers '[{"questionId":"q1","text":"email","selected":["email"],"note":null},{"questionId":"q2","text":"Friday","selected":[],"note":null}]'; echo "exit=$?"
pbots answer "$ONE" --answers '[{"questionId":"q1","text":"email","selected":["email"],"note":null}]'; echo "exit=$?"
item
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots item
```

### Expected

- Each enable prints a warning line starting `bots: warning: no installed schedule found for pb-`, then `bots: pb-batch no longer disabled` or `bots: pb-one no longer disabled`, with `exit=0`.
- The forge line prints `forged: <path>` with `exit=0`. `pbots inbox` lists `open` then `r-batch0001` then `pb-batch` with `created <time>` and `expires <time>`, followed by both question texts and the two options, and prints the note `bots: 'inbox' is now 'bots list'; the old name keeps working`, `exit=0`.
- The run of the second bot prints `bots: pb-one run <run id> is waiting on a decision: item <run id>. See bots inbox.` with `exit=5`.
- The text alone prints `bots: batch-needs-answers: the item asks several questions. Send one answer entry for each question` with `exit=4`.
- The one-entry list prints `bots: answers-invalid: answers-count. Fix the answers and try again` with `exit=4`.
- The full list prints `bots: item r-batch0001 answered; resume request <request id> enqueued` with `exit=0`. The `item` helper then prints `r-batch0001 | pb-batch | questions=2 | "q1: email\nq2: Friday" |` followed by the two stored entries and the request id.
- The repeat prints `bots: item r-batch0001 answered; resume request <request id> duplicate: already queued` with the same request id, `exit=0`.
- Both forms together print `bots: answer takes a text or --answers, not both` and the usage text, with `exit=2`.
- The list on the single item prints `bots: answers-need-batch: the item asks one question. Send a single text answer instead` with `exit=4`, and the final `item` helper lines show the batch item answered and the single item still open.

### Evidence

The inbox listing with both questions, the single item id, all six answer attempts with their exits, and the `item` helper lines after the full list and at the end. The request id must be the same on the full list and its repeat.

### Pass / Fail

- **Pass**: every wrong form is refused with its own reason and exit, the full list stores both entries under one joined text and one request id, and the repeat is a duplicate of that same id.
- **Fail**: a wrong form is accepted, the count is not checked, the stored text differs from the entries, or the repeat queues a new request.
- **Skip**: only when node or git is unavailable, or the repository path itself contains an executor word, naming that blocker.

### Failure Triage

1. The forged item does not list: its shape failed validation. Read `validateNeedsYouItem` in `backend/lib/needs-you.ts`.
2. The full list is refused: an entry broke a rule, such as a selected label outside the options. Read `batchAnswerFault` in `backend/lib/needs-you.ts`.
3. The repeat queues a new request id: the seen marker was not kept. Read the enqueue in `backend/lib/answer.ts`.
4. Both forms together exit 0: the parser accepted them. Read the answer parser in `.skilled/bin/bots.cjs`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `run-control/answer-several-with-answers-flag.md` | Canonical per-feature execution contract |
| [../../feature-catalog/operator-loop/needs-you-answer.md](../../feature-catalog/operator-loop/needs-you-answer.md) | Feature-catalog source describing the answer verb |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/answer.ts` | The batch form, its scope rules and the four refusals |
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | `asksSeveral`, `batchAnswerFault`, `batchAnswerText` and the item validation |
| `.skilled/bin/bots.cjs` | The answer parser that refuses text beside `--answers` |
| `.skilled/skills/system-skilled-bots/backend/tests/answer.vitest.ts` | Automated batch item and answer coverage |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-questions.vitest.ts` | Automated coverage of the `--answers` flag on the CLI |

---

## 5. SOURCE METADATA

- Group: Run Control
- Playbook ID: BOT-352
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `run-control/answer-several-with-answers-flag.md`
