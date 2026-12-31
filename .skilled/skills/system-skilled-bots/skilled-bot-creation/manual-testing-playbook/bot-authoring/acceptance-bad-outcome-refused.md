---
title: "BOT-260 -- An acceptance.json with a bad outcome is refused"
description: "This scenario validates bot authoring for `BOT-260`. It focuses on the checker passing a stub that reads and failing a stub whose outcome is outside the three."
version: 1.0.0.0
---

# BOT-260 -- An acceptance.json with a bad outcome is refused

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-260`.

---

## 1. OVERVIEW

An operator writes one bot and an `acceptance.json` beside it, then runs the definition checker twice. The first stub asks for a completed run and reads cleanly. The second stub names an outcome outside the three the stub allows, and the checker must refuse it by name. The checker only reads the stub. It runs nothing.

### Why This Matters

A stub that does not read would fail only when an operator asked for an acceptance run. The checker catches it first, so a broken stub never reaches a run that could bill.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-260` and confirm the expected signals without contradictory evidence.

- Objective: Prove the checker passes a stub that reads and refuses a bad outcome by name.
- Real user request: `I wrote an acceptance.json for my bot. Check it and tell me whether it reads.`
- Prompt: `I wrote an acceptance.json for my bot. Check it and tell me whether it reads.`
- Expected execution process: build the throwaway checkout, write one bot and a stub that reads, run the checker, give the stub a bad outcome, run the checker again, then remove the world.
- Expected signals: the first check exits 0 with `PASS: acceptance: bots/pb-acc/acceptance.json states what one run of pb-acc should produce`. The second exits 1 with `FAIL: acceptance-invalid: bots/pb-acc/acceptance.json: expect.outcome must be completed, awaiting-decision or refused`.
- Desired user-visible outcome: the operator learns the stub reads, and sees the exact cause when it does not.
- Pass/fail: PASS if both exits and both named lines appear. FAIL if the bad outcome passes, or the good stub fails.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `I wrote an acceptance.json for my bot. Check it and tell me whether it reads.`

The checker only reads, so this scenario runs no bot, calls no executor and installs nothing.

### Commands

Run from the repository root in a POSIX shell.

```bash
# 1. Build a throwaway world: a checkout and a state root, all under one temp folder.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
CHECK="$REPO_ROOT/.skilled/skills/system-skilled-bots/scripts/bot-check.cjs"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-acc" "$W/state"
git -C "$W/checkout" init -q
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
# 2. Write one bot and a stub that asks for a completed run.
printf -- '---\nid: pb-acc\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\n---\nSummarize the notes folder.\n' > "$W/checkout/bots/pb-acc/BOT.md"
printf '{"expect": {"outcome": "completed", "answerContains": ["done"]}}\n' > "$W/checkout/bots/pb-acc/acceptance.json"
# 3. Check the stub that reads.
"$NODE" "$CHECK" "$W/checkout"; echo "exit=$?"
# 4. Give the stub an outcome outside the three and check again.
printf '{"expect": {"outcome": "maybe"}}\n' > "$W/checkout/bots/pb-acc/acceptance.json"
"$NODE" "$CHECK" "$W/checkout"; echo "exit=$?"
# Last. Remove the throwaway world.
rm -rf "$W"
```

### Expected

- First check: `PASS: acceptance: bots/pb-acc/acceptance.json states what one run of pb-acc should produce`, no `FAIL:` line and `exit=0`.
- Second check: `FAIL: acceptance-invalid: bots/pb-acc/acceptance.json: expect.outcome must be completed, awaiting-decision or refused` and `exit=1`.

### Evidence

The full output of both checker runs with their `exit=` lines, and the two stub texts.

### Pass / Fail

- **Pass**: the first check exits 0 with the `acceptance` pass line, and the second exits 1 with the `acceptance-invalid` line naming the outcome cause.
- **Fail**: the bad outcome exits 0, the good stub prints any `FAIL:` line, or the refusal names no cause.
- **Skip**: only when node is unavailable, naming that missing piece as the blocker.

### Failure Triage

1. A missing `acceptance` line on the first run: the stub did not land beside the `BOT.md`. Check the `printf` step that writes it.
2. A different cause on the second run: read `readAcceptance` in `backend/lib/acceptance.ts` and compare the stub text with the keys it allows.
3. An exit other than 0 or 1: the audit could not finish. Read the `FAIL:` line it printed.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `bot-authoring/acceptance-bad-outcome-refused.md` | Canonical per-feature execution contract |
| [../../feature-catalog/definition/acceptance-stub.md](../../feature-catalog/definition/acceptance-stub.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/acceptance.ts` | The stub reader and its refusals |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | The checker that reads each stub |
| `.skilled/skills/system-skilled-bots/backend/tests/acceptance.vitest.ts` | Automated stub coverage |
| `.skilled/skills/system-skilled-bots/backend/tests/bot-check.vitest.ts` | Automated checker coverage for the stub lines |

---

## 5. SOURCE METADATA

- Group: Bot Authoring
- Playbook ID: BOT-260
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `bot-authoring/acceptance-bad-outcome-refused.md`
