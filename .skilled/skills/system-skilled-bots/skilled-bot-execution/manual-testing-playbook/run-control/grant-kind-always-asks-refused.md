---
title: BOT-358 -- A grant for a kind that always asks is refused
description: This scenario validates run control for `BOT-358`. It focuses on the refusal `grant-kind-always-asks` when an answer tries to stand a grant for a kind that always asks, here `pay`, while the same answer with `--scope once` is accepted and enqueues its resume request.
version: 1.0.0.0
---

# BOT-358 -- A grant for a kind that always asks is refused

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-358`.

---

## 1. OVERVIEW

An answer can carry `--scope always` with `--expires <hours>` to stand a grant, so the bot never asks that question again while the grant lives. Some kinds of action are never covered by a grant. A question whose words name a payment, credentials, a merge or a deploy is classified into one of those kinds, and the answer is refused with `grant-kind-always-asks` and the kind as its detail. The item stays open and unanswered. The same answer with `--scope once` is accepted, because a single answer never stands a grant.

### Why This Matters

A standing grant would let a bot repeat a sensitive action without asking. The kinds that always ask keep a person in the loop for every one of those actions, no matter what an answer tries to store.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-358` and confirm the expected signals without contradictory evidence.

- Objective: Prove an answer that tries to stand a grant for the kind `pay` is refused with `grant-kind-always-asks`, and that the same answer with `--scope once` is accepted.
- Real user request: `My bot asked to pay an invoice. I answered yes for always, but it must keep asking me for payments.`
- Prompt: `My bot asked to pay an invoice. I answered yes for always, but it must keep asking me for payments.`
- Expected execution process: build the world under the home folder, run a bot whose stub parks a payment question with its command, answer the item with `--scope always`, list the grants, then answer the same item with `--scope once`.
- Expected signals: the grant answer prints `bots: grant-kind-always-asks: pay` with `exit=4` and the item stays open with no answer. `bots grants list` prints `bots: no live grants` with `exit=0`. The once answer prints `bots: item <item id> answered; resume request <request id> enqueued` with `exit=0`.
- Desired user-visible outcome: the operator sees the standing grant refused with the kind named, no grant stored, and the single answer accepted.
- Pass/fail: PASS if the always answer is refused with exit 4 and the kind `pay`, no grant is listed, and the once answer is accepted. FAIL if the grant is stored, the refusal names another kind, or the once answer is also refused.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `My bot asked to pay an invoice. I answered yes for always, but it must keep asking me for payments.`

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH. A bot with `runtime: {kind: cli-codex}` runs the stub and never calls a model. `STUB:decide=` parks the question and `STUB:args=` shows the exact command, which makes the parked item an approval item. No step in this block needs a login or spends model credit.

> **The world sits under `$HOME`, not in the temp folder.** A state root inside the temp folder or the checkout is writable by a confined run, so no standing grant is given or read from it and the answer is refused `grant-item-unsupported: unsafe-state-folder`. The block therefore builds its world with `mktemp -d "$HOME/.bots-playbook.XXXXXX"` and removes it in its last step.

> **The kind comes from the question words.** The parked question says `Pay the invoice?`, so the classifier reads the kind `pay` from it. The refusal names that kind, and the kind is one of the kinds that always ask.

### Commands

Run from the repository root in a POSIX shell. One block.

```bash
# 1. Build a throwaway world under the home folder with one bot that parks a payment question.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d "$HOME/.bots-playbook.XXXXXX")" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-pay" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-pay\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nPay the invoice when asked.\nSTUB:decide=Pay the invoice?\nSTUB:args={"command":"pay invoice 42"}\n' > "$W/checkout/bots/pb-pay/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
item() { "$NODE" -e 'const fs=require("fs"),p=require("path");const d=process.argv[1];for(const f of fs.readdirSync(d)){if(!f.endsWith(".json"))continue;const i=JSON.parse(fs.readFileSync(p.join(d,f),"utf8"));console.log([i.id,i.botId,String(i.asks??null),i.answer===null?"null":JSON.stringify(i.answer.text),String(i.resumeRequestId??null)].join(" | "))}' "$W"/state/*/needs-you; }
pbots enable pb-pay >/dev/null 2>&1; echo "enable exit=$?"
# 2. Run the bot. It parks the payment question and waits.
OUT="$(pbots run pb-pay)"; echo "$OUT exit=$?"
ITEM="$(printf '%s\n' "$OUT" | sed -n 's/.*decision: item \([^ ]*\)\. See bots inbox\./\1/p')"; echo "item: $ITEM"
item
# 3. Answer with a standing grant. The kind always asks, so the answer is refused.
pbots answer "$ITEM" yes --scope always --expires 2; echo "exit=$?"
item
pbots grants list; echo "exit=$?"
# 4. Answer the same item once. A single answer stands no grant, so it is accepted.
pbots answer "$ITEM" yes --scope once; echo "exit=$?"
item
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots item
```

### Expected

- The enable prints `enable exit=0`.
- The run prints `bots: pb-pay run <run id> is waiting on a decision: item <item id>. See bots inbox.` with `exit=5`, and the `item:` echo prints the same item id.
- The first `item` row reads `<item id> | pb-pay | approval | null | null`.
- The always answer prints `bots: grant-kind-always-asks: pay` with `exit=4`.
- The second `item` row is unchanged: `<item id> | pb-pay | approval | null | null`.
- `bots grants list` prints `bots: no live grants` and the line `A grant appears here once you answer a question with --scope always or bypass and --expires <hours>.` with `exit=0`.
- The once answer prints `bots: item <item id> answered; resume request <request id> enqueued` with `exit=0`.
- The last `item` row reads `<item id> | pb-pay | approval | "yes" | <request id>`, with the answer text and the resume request id the once answer enqueued.

### Evidence

The refusal line `bots: grant-kind-always-asks: pay` with `exit=4`, the unchanged item row after it, the empty grants list, and the accepted once answer with its enqueued resume request.

### Pass / Fail

- **Pass**: the always answer is refused with `grant-kind-always-asks` and the detail `pay` at exit 4, the item stays open, no grant is listed, and the once answer is accepted with a resume request.
- **Fail**: the grant is stored, the refusal is missing or names another kind, the item is answered by the refused attempt, or the once answer is refused.
- **Skip**: only when node or git is unavailable, or the home folder cannot hold a throwaway world, naming that blocker.

### Failure Triage

1. The grant is stored: the kind was not classified as one that always asks. Read `ALWAYS_ASKED_KINDS` in `backend/lib/action-kind.ts` and the check in `backend/lib/standing-permission.ts`.
2. The refusal says `grant-item-unsupported: unsafe-state-folder`: the world sits in the temp folder or the checkout. Rebuild it under `$HOME` as the block does.
3. The once answer is refused too: the item was already answered or expired. Read `answerItem` in `backend/lib/answer.ts`.
4. No item id is echoed: the run did not park. Read the run line and `backend/lib/needs-you.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `run-control/grant-kind-always-asks-refused.md` | Canonical per-feature execution contract |
| [../../feature-catalog/operator-loop/needs-you-answer.md](../../feature-catalog/operator-loop/needs-you-answer.md) | Feature-catalog source describing the answer and its grants |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/standing-permission.ts` | The grant check and the `grant-kind-always-asks` refusal |
| `.skilled/skills/system-skilled-bots/backend/lib/action-kind.ts` | The kinds that always ask and the word classifier |
| `.skilled/skills/system-skilled-bots/backend/lib/answer.ts` | The answer verb, its scopes and its refusals |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | The state root rule that keeps grants out of unsafe folders |
| `.skilled/skills/system-skilled-bots/backend/tests/standing-permission.vitest.ts` | Automated coverage of the refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/answer.vitest.ts` | Automated coverage of the answer scopes |

---

## 5. SOURCE METADATA

- Group: Run Control
- Playbook ID: BOT-358
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `run-control/grant-kind-always-asks-refused.md`