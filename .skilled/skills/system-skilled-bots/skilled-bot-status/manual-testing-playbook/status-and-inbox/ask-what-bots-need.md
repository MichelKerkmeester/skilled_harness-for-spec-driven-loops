---
title: "BOT-333 -- A person asks what the bots need and gets an answer without a write"
description: "This scenario validates the read-only answer for `BOT-333`. It focuses on a person asking what the bots need, the status mode answering from its read verbs turn by turn, and a block that proves the reads write nothing."
version: 1.0.0.0
---

# BOT-333 -- A person asks what the bots need and gets an answer without a write

This document captures the realistic conversation contract, current behavior, execution flow, source anchors and metadata for `BOT-333`.

---

## 1. OVERVIEW

A person asks what the bots need. The status mode answers from its read verbs and writes nothing. `bots list` folds the reads into one row per bot. `bots inbox` lists the open items. `bots show <bot>` prints one bot's timeline. None of them writes in the consumer checkout, and none of them writes to the state root on a read. The mode names the run mode for any answer, because answering is a write.

### Why This Matters

The person asks a question, not for a change. An answer that quietly wrote a file, answered an item or rebuilt state would take an action nobody asked for. The block proves the end state: the same files, byte for byte, before and after the reads.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-333` and confirm the expected signals without contradictory evidence.

- Objective: Prove a person gets an answer about what the bots need from the read verbs alone, and that the reads leave the state root and the checkout byte for byte unchanged.
- Real user request: `What do my bots need from me right now?`
- Prompt: `What do my bots need from me right now?`
- Expected execution process: Build one bot and park one question as world setup. Snapshot the state root, the checkout and the account folder. Run the reads the agent runs. Snapshot again and compare. Check the checkout is clean.
- Expected signals: The reads print the parked item and its question with `exit=0`. The comparison prints `state unchanged: true` and `checkout changes: 0`.
- Desired user-visible outcome: The person reads what the bots need and nothing has changed anywhere.
- Pass/fail: PASS if the reads print the item and the block prints `state unchanged: true` and `checkout changes: 0`. FAIL if a read writes a file or the item is missing from the rows. SKIP only when node or git is unavailable, naming that blocker.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `What do my bots need from me right now?`

### Conversation

Turn 1, the person says: `What do my bots need from me right now?`

The agent runs `bots list` and `bots inbox`. Both are reads. It answers from the rows: one bot, `pb-ask`, waits on the question `Publish the notes today?` under item `<item id>`, with the options `publish now` and `wait for review`. It names the run mode for the answer, because answering is a write: `bots answer <item id> <text>` through the run mode. It writes nothing.

Turn 2, the person says: `Did anything change since you looked?`

The agent re-runs the same reads. It answers that nothing changed. It still writes nothing.

The turns stand as prose, because a replayed conversation needs a live model and this scenario is free. The block below proves the end state. It parks the question as world setup, snapshots the state root, the checkout and the account folder, runs the reads the agent runs, snapshots again and compares.

> **Recursion guard.** The command line of `bots run` and `bots drain` and `bots chat` must never contain an executor word such as `claude`, `codex`, `opencode` or `vibe`. The runner guard reads the command lines of every ancestor process. It fails the run on a match. `bots run` reports that refusal with exit 3. Start the block in bash from a plain terminal with a clean environment. Never start it from inside an AI runtime session. Record a refusal as a SKIP with its blocker.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH. A bot with `runtime: {kind: cli-codex}` runs the stub and never calls a model. `STUB:decide=` parks a question. The parking run is world setup. The reads under test call no model.

### Commands

Run from the repository root in a POSIX shell. One block. The block builds a throwaway world and removes it in its last step.

```bash
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-ask" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-ask\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nPrepare the release notes.\nSTUB:decide=Publish the notes today?\nSTUB:option=publish now\nSTUB:option=wait for review\n' > "$W/checkout/bots/pb-ask/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
pbots run pb-ask; echo "exit=$?"
ITEM="$(ls -tr "$W"/state/*/needs-you | tail -1 | sed 's/\.json$//')"; echo "item: $ITEM"
(cd "$W" && find state checkout acct -type f | sort | xargs cksum) > "$W/before.txt"
echo "files before: $(wc -l < "$W/before.txt")"
pbots list; echo "exit=$?"
pbots inbox; echo "exit=$?"
pbots show pb-ask; echo "exit=$?"
(cd "$W" && find state checkout acct -type f | sort | xargs cksum) > "$W/after.txt"
echo "files after: $(wc -l < "$W/after.txt")"
test -s "$W/before.txt" && diff "$W/before.txt" "$W/after.txt" > /dev/null && echo "state unchanged: true" || echo "state unchanged: false"
git -C "$W/checkout" status --porcelain | wc -l | sed 's/^/checkout changes: /'
rm -rf "$W" && unset -f pbots
```

### Expected

- The setup run parks the question: `bots: pb-ask run <run id> is waiting on a decision: item <item id>. See bots inbox.` with `exit=5`, then `item: <same item id>`.
- `files before:` and `files after:` print the same number, and it is not 0.
- `bots list` prints one row `needs_you<TAB>pb-ask<TAB>open 1` with `exit=0`.
- `bots inbox` prints one open row `open<TAB><item id><TAB>pb-ask<TAB>-<TAB>-<TAB>-<TAB>created <time><TAB>expires <time>`, then the question `Publish the notes today?` and the two options, with `exit=0`.
- `bots show pb-ask` prints one timeline line `<time><TAB>item open<TAB><item id><TAB>Publish the notes today?` with `exit=0`.
- The comparison prints `state unchanged: true`.
- The checkout check prints `checkout changes: 0`.

### Evidence

The park line with its exit, the three reads with their rows and exits, the file counts before and after, the comparison line and the checkout check.

### Pass / Fail

- **Pass**: The reads print the parked item and its question, and the block prints `state unchanged: true` and `checkout changes: 0`.
- **Fail**: A read writes a file, the counts differ, the diff finds a change, or the item is missing from the rows.
- **Skip**: Only when node or git is unavailable or mktemp fails, naming that blocker.

### Failure Triage

1. The diff finds a changed file: a read wrote state. Name the file from the diff and reread that verb in `.skilled/bin/bots.cjs`.
2. `bots list` built an index file: the fold ran a writing read. Reread `readOnlyPart` and the `known` parts in `boardVerb`.
3. The item is missing from the inbox row: the parking run did not park. Read the run output first.
4. `checkout changes:` is not 0: a read wrote in the checkout. Name the file from `git status` and reread that verb.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `status-and-inbox/ask-what-bots-need.md` | Canonical per-feature execution contract |
| [../../feature-catalog/status/status-and-inbox-report.md](../../feature-catalog/status/status-and-inbox-report.md) | Feature-catalog source describing the reads, in its status and inbox sections |
| [../../feature-catalog/status/bot-list-and-timeline.md](../../feature-catalog/status/bot-list-and-timeline.md) | Feature-catalog source for the list and show reads |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | `boardVerb`, `inboxVerb` and `timelineVerb` run the reads. The rules of the mode forbid every write verb |
| `.skilled/skills/system-skilled-bots/backend/lib/board.ts` | `buildBoard` folds the reads into one row per bot |
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | `listNeedsYouItems` reads the items without writing |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor` | The stand-in executor, so no model is called |

---

## 5. SOURCE METADATA

- Group: Status And Inbox
- Playbook ID: BOT-333
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `status-and-inbox/ask-what-bots-need.md`
