---
title: "BOT-261 -- A workflow file passes the checker and a cycle is refused"
description: "This scenario validates bot authoring for `BOT-261`. It focuses on the checker passing a workflow file whose steps name parsed bots, and refusing one whose needs form a cycle."
version: 1.0.0.0
---

# BOT-261 -- A workflow file passes the checker and a cycle is refused

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-261`.

---

## 1. OVERVIEW

An operator writes two bots and one workflow file beside them, then runs the definition checker twice. The first file names both bots in order and passes. The second file makes each step need the other, and the checker must refuse the cycle by name. The checker only reads the file. It starts no chain and runs no bot.

### Why This Matters

A cycle in `needs` would leave every step waiting for another, so no chain could ever start. The checker names the loop before anything installs, and the pass lines tell the operator how the drain would follow the file once it is approved.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-261` and confirm the expected signals without contradictory evidence.

- Objective: Prove the checker passes a workflow file that reads and refuses a needs cycle by name.
- Real user request: `I wrote a workflow file that runs two bots in order. Check it and tell me whether the drain can follow it.`
- Prompt: `I wrote a workflow file that runs two bots in order. Check it and tell me whether the drain can follow it.`
- Expected execution process: build the throwaway checkout, write two bots and a two-step workflow file, run the checker, rewrite the file with a cycle, run the checker again, then remove the world.
- Expected signals: the first check exits 0 with the `workflow`, `workflow-steps` and `workflow-chain` pass lines. The second exits 1 with `FAIL: workflow.needs-cycle: bots/pb-pair.workflow.yaml: needs-cycle (one -> two -> one)`.
- Desired user-visible outcome: the operator sees the file pass with the steps the drain would follow, and sees the exact loop when the file cannot work.
- Pass/fail: PASS if both exits and all named lines appear. FAIL if the cycle passes, or the good file fails.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `I wrote a workflow file that runs two bots in order. Check it and tell me whether the drain can follow it.`

The checker only reads, so this scenario runs no bot, calls no executor and installs nothing.

### Commands

Run from the repository root in a POSIX shell.

```bash
# 1. Build a throwaway world: a checkout and a state root, all under one temp folder.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
CHECK="$REPO_ROOT/.skilled/skills/system-skilled-bots/scripts/bot-check.cjs"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-one" "$W/checkout/bots/pb-two" "$W/state"
git -C "$W/checkout" init -q
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
# 2. Write two bots and a workflow file that runs them in order.
printf -- '---\nid: pb-one\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\n---\nTidy the notes.\n' > "$W/checkout/bots/pb-one/BOT.md"
printf -- '---\nid: pb-two\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\n---\nTidy the notes again.\n' > "$W/checkout/bots/pb-two/BOT.md"
printf -- 'what: tidy the notes twice\nsteps:\n  - id: one\n    bot: pb-one\n  - id: two\n    bot: pb-two\n    needs: [one]\n' > "$W/checkout/bots/pb-pair.workflow.yaml"
# 3. Check the file that reads.
"$NODE" "$CHECK" "$W/checkout"; echo "exit=$?"
# 4. Make each step need the other and check again.
printf -- 'what: tidy the notes twice\nsteps:\n  - id: one\n    bot: pb-one\n    needs: [two]\n  - id: two\n    bot: pb-two\n    needs: [one]\n' > "$W/checkout/bots/pb-pair.workflow.yaml"
"$NODE" "$CHECK" "$W/checkout"; echo "exit=$?"
# Last. Remove the throwaway world.
rm -rf "$W"
```

### Expected

- First check: `PASS: workflow: bots/pb-pair.workflow.yaml parses as pb-pair with 2 step(s)`, `PASS: workflow-steps: bots/pb-pair.workflow.yaml: every step names a parsed bot and the precheck it declares`, `PASS: workflow-chain: bots/pb-pair.workflow.yaml: the drain follows 2 step(s) from one under the step cap of 8, once an operator approves the file's sha256`, no `FAIL:` line and `exit=0`.
- Second check: `FAIL: workflow.needs-cycle: bots/pb-pair.workflow.yaml: needs-cycle (one -> two -> one)` and `exit=1`.

### Evidence

The full output of both checker runs with their `exit=` lines, and the two workflow file texts.

### Pass / Fail

- **Pass**: the first check exits 0 with all three workflow pass lines, and the second exits 1 with the `workflow.needs-cycle` line naming the loop.
- **Fail**: the cycle exits 0, the good file prints any `FAIL:` line, or the refusal names no loop.
- **Skip**: only when node is unavailable, naming that missing piece as the blocker.

### Failure Triage

1. A missing `workflow` line on the first run: the file did not land directly in `bots/`. Check the `printf` step that writes it.
2. A `workflow.step-bot-unknown` line: a step names a bot with no parsed `BOT.md`. Check the two bot files and their ids.
3. A different refusal on the second run: read `parseWorkflow` in `backend/lib/workflow.ts` and compare the file with the keys and the needs rule it holds.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `bot-authoring/workflow-file-check.md` | Canonical per-feature execution contract |
| [../../feature-catalog/definition/workflow-file.md](../../feature-catalog/definition/workflow-file.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/workflow.ts` | The workflow file reader and the cycle refusal |
| `.skilled/skills/system-skilled-bots/backend/lib/chain.ts` | The chain planner and the step cap of 8 |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | The checker that prints the workflow lines |
| `.skilled/skills/system-skilled-bots/backend/tests/workflow.vitest.ts` | Automated workflow coverage |
| `.skilled/skills/system-skilled-bots/backend/tests/bot-check.vitest.ts` | Automated checker coverage for the workflow lines |

---

## 5. SOURCE METADATA

- Group: Bot Authoring
- Playbook ID: BOT-261
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `bot-authoring/workflow-file-check.md`
