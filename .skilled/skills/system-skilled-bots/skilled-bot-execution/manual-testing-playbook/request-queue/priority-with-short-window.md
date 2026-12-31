---
title: "BOT-370 -- A bot with a short spend window runs its high priority requests first"
description: "This scenario validates the priority order rule: a bot with a spend window that cannot cover all its waiting requests runs a later high request before an earlier low one, while a bot without a window keeps its send order."
version: 1.0.0.0
---

# BOT-370 -- A bot with a short spend window runs its high priority requests first

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-370`.

---

## 1. OVERVIEW

A bot with `maxWindowCostUsd` set runs its waiting requests in arrival order. When the window cannot pay for all of them and at least one carries a priority of `high` or `low`, the drain reorders that bot's own slots: `high` first, then `normal`, then `low`. A `low` request older than 6 hours counts as `normal`. Another bot without a window keeps its send order.

### Why This Matters

A bot with little budget left should spend it on the most important requests. Without the priority order a low-value request that arrived first can take the last money and a more important request waits.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-370` and confirm the expected signals without contradictory evidence.

- Objective: Prove a bot with a short spend window runs a later `high` request before an earlier `low` one, and a bot without a window keeps its send order.
- Real user request: `Queue two runs for my capped bot, mark the second one high, and make sure it runs first when the budget is short.`
- Prompt: `Queue two runs for my capped bot, mark the second one high, and make sure it runs first when the budget is short.`
- Expected execution process: build the world, write a bot with a four dollar window, approve the bots, enqueue a `low` request then a `high` request for the capped bot and a request for an uncapped bot, write a past run record that cost three dollars inside the window, drain, read the drain lines, then remove the world.
- Expected signals: the drain runs the `high` request before the `low` request for the capped bot. The uncapped bot runs in its own send order. The enqueues print `bots: enqueued <request id>` with `exit=0`.
- Desired user-visible outcome: the operator sees the important request run first when the budget is short.
- Pass/fail: PASS if the `high` request runs before the `low` request for the capped bot and the uncapped bot keeps its order. FAIL if the `low` request runs first for the capped bot or the uncapped bot is reordered.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Queue two runs for my capped bot, mark the second one high, and make sure it runs first when the budget is short.`

> **Recursion guard.** The command line of `bots run` and `bots drain` must never contain an executor word: `claude`, `codex`, `opencode` or `vibe`. The runner's recursion guard reads the command lines of every ancestor process and fails the run on a match. `bots run` reports that with exit 3, while `bots drain` and `bots chat` report it as a failed run and never exit 3. The drain dispatches the queued run, so this applies to it. Keep those words out of bot ids, temp paths, sources, event ids and prompts, and start the commands from a plain terminal, not from inside an AI runtime session.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model.

### Commands

Run from the repository root in a POSIX shell.

```bash
# 1. Build a throwaway world: a checkout, a home, a state root and a run tree, all under one temp folder.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-capped" "$W/checkout/bots/pb-open" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-capped\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\nbudget: {maxWindowCostUsd: 4, windowHours: 24}\n---\nSummarize the event named in the request.\n' > "$W/checkout/bots/pb-capped/BOT.md"
printf -- '---\nid: pb-open\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\n---\nSummarize the event named in the request.\n' > "$W/checkout/bots/pb-open/BOT.md"
# 2. Commit the world (the run binds its result to HEAD) and define the helper.
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
# 3. Approve the bots.
pbots enable pb-capped; echo "exit=$?"
pbots enable pb-open; echo "exit=$?"
# 4. Enqueue a low request then a high request for the capped bot, and one request for the open bot.
pbots enqueue pb-capped --source webhook --event-id evt-low --priority low --prompt "low value work"; echo "exit=$?"
pbots enqueue pb-capped --source webhook --event-id evt-high --priority high --prompt "important work"; echo "exit=$?"
pbots enqueue pb-open --source webhook --event-id evt-open --priority high --prompt "open bot work"; echo "exit=$?"
ls "$W"/state/*/requests/inbox
# 5. Write a past run record that cost $3 inside the window, so the cost guess is $3 per waiting request. The records folder sits beside the requests folder, and the stamp is relative to the run of this page.
INBOX_DIR="$(ls -d "$W"/state/*/requests/inbox)"
RECORDS_DIR="$(dirname "$(dirname "$INBOX_DIR")")/records"
mkdir -p "$RECORDS_DIR"
STAMP="$(date -u +%Y-%m-%dT%H:%M:%S.000Z)"
RUN_ID="$(date -u +%Y%m%dT%H%M%SZ)-past01"
cat > "$RECORDS_DIR/$RUN_ID.json" <<EOF
{"schemaVersion":1,"identity":{"repository":"local/bots-playbook","repositoryPath":"/repo","botId":"pb-capped","runId":"$RUN_ID","definitionDigest":"sha256:abc"},"request":{"requestId":null,"leaseNonce":null,"resultEventId":null,"firedSlot":null},"dispatch":{"source":"manual","scheduledAt":null,"dispatchedAt":"$STAMP","latenessSeconds":null,"latenessClass":null,"skippedSlots":null},"budget":{"declared":{"maxIterations":1,"maxDurationMinutes":5,"timeoutSeconds":60},"measured":{"iterations":1,"elapsedMinutes":0.1,"costUsd":3,"costSource":"executor@metered"}},"posture":{"isolation":"shared","sandbox":"read-only","executorKind":"cli-codex","model":null,"apps":[]},"exit":{"reason":"converged","class":null,"needsYouItemId":null},"evidence":{"runFolder":"/nonexistent","ledgerDir":null,"receiptDir":null,"observabilityStream":null,"worktreePath":null,"branch":null},"delivery":[{"channel":"desktop","target":"https://hooks.example.invalid/T0KEN","state":"delivered","evidence":null}]}
EOF
ls "$RECORDS_DIR"
# 6. Drain once. The capped bot has $1 left of its $4 window and cannot cover 2 requests at $3 each, so high runs before low.
pbots drain; echo "exit=$?"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots
```

### Expected

- Both enqueues for `pb-capped` print `bots: enqueued <request id>` with `exit=0`. The request files hold `"priority": "low"` and `"priority": "high"`.
- The records listing shows one past run record for `pb-capped` with `"costUsd": 3` and a dispatch stamp inside the last 24 hours.
- The drain prints one `ran` line per request. For `pb-capped` the `high` request id appears before the `low` request id, because the window holds $1 of its $4 and the guess is $3 per request.
- The `pb-open` request runs in its own place. It has no `maxWindowCostUsd`, so its `high` priority changes nothing.
- The drain exits 0.

### Evidence

The three enqueue lines, the inbox listing, the records listing, the drain lines in order and the drain exit code.

### Pass / Fail

- **Pass**: the `high` request of `pb-capped` runs before the `low` request, the `pb-open` request runs, and the drain exits 0.
- **Fail**: the `low` request runs before the `high` request for `pb-capped`, the drain exits non-zero, or a request is quarantined.
- **Skip**: only when node or git is unavailable, or the repository path itself contains an executor word, naming that blocker.

### Failure Triage

1. The `low` request runs first: the window was read as covering all requests. Check that the past run record is inside the window and names `pb-capped` with a metered cost.
2. Drain exit 4: the drain could not resolve identity or the state root. Check `$W/checkout/bots/config.json`.
3. A `quarantined` line: its reason names the cause. `definition-unapproved` means the enable step did not run or resolved another state root.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [../../feature-catalog/requests/queue-drain.md](../../feature-catalog/requests/queue-drain.md) | Feature-catalog source describing the drain order rule |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/request-record.ts` | The priority field and its validation |
| `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` | The slot-preserving order helper |
| `.skilled/skills/system-skilled-bots/backend/lib/spend-window.ts` | The cost guess from past run records |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | The drain pass that applies the order |
| `.skilled/skills/system-skilled-bots/backend/tests/queue-priority.vitest.ts` | Automated priority coverage |

---

## 5. SOURCE METADATA

- Group: Request Queue
- Playbook ID: BOT-370
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `request-queue/priority-with-short-window.md`
