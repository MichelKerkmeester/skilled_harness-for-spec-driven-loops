---
title: BOT-353 -- A run started inside a bot run is refused and reads stay open
description: "This scenario validates run control for `BOT-353`. It focuses on the child bar that refuses the writing verbs inside a bot run with `bots: child-write-refused` and exit 2, while the reading verbs keep working."
version: 1.0.3.0
---

# BOT-353 -- A run started inside a bot run is refused and reads stay open

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-353`.

---

## 1. OVERVIEW

A bot must not start runs of its own. When the command runs inside a bot run, marked by the `SKILLED_BOT_RUN_ID` run marker or by the `AI_SESSION_CHILD` session flag, the CLI refuses every writing verb with `bots: child-write-refused` and exit 2. The refused verbs include `run`, `answer`, `enable`, `drain` and the other writing verbs. The reading verbs stay open: `bots list` and `bots show` answer inside a bot run exactly as outside it.

### Why This Matters

Without the bar a bot could fork itself, answer its own questions or drain its own queue, and one run could multiply without an operator ever asking. The bar stops the loop at the CLI door while still letting a bot read the state it works with.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-353` and confirm the expected signals without contradictory evidence.

- Objective: Prove the writing verbs are refused inside a bot run under both markers, and that the reading verbs and a normal run outside a bot run still work.
- Real user request: `Show me that my bot cannot start another run from inside its own run.`
- Prompt: `Show me that my bot cannot start another run from inside its own run.`
- Expected execution process: build the world with one bot, approve it, try `run` under the run marker, try `run` under the session flag, try `enable`, `drain` and `answer` under the run marker, read `list` and `show` under the run marker, then run the bot normally.
- Expected signals: each writing verb prints `bots: child-write-refused` with `exit=2`, `bots list` prints the bot's row with `exit=0`, `bots show` prints `bots: nothing yet for pb-child` with `exit=0`, and the normal run prints `bots: pb-child run <run id> completed` with `exit=0`.
- Desired user-visible outcome: the operator sees the loop refused at the door and the reads still open.
- Pass/fail: PASS if every writing verb exits 2 with the refusal line and every read exits 0. FAIL if a writing verb succeeds inside a bot run or a read is refused.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me that my bot cannot start another run from inside its own run.`

> **Recursion guard.** The command line of `bots run` and `bots drain` must never contain an executor word: `claude`, `codex`, `opencode` or `vibe`. The runner's recursion guard reads the command lines of every ancestor process and fails the run on a match; `bots run` reports that with exit 3, while `bots drain` and `bots chat` report it as a failed run and never exit 3. Keep those words out of bot ids, temp paths and arguments, and start the commands from a plain terminal, not from inside an AI runtime session. The child bar in this scenario is a different guard: it reads the run marker and the session flag, not the process ancestry.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model. The markers are set on single commands only, so the world build and the final normal run stay outside a bot run.

### Commands

Run from the repository root in a POSIX shell. One block.

```bash
# 1. Build a throwaway world with one bot.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-child" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-child\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nDo a plain task.\n' > "$W/checkout/bots/pb-child/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
pbots enable pb-child >/dev/null 2>&1; echo "enable exit=$?"
# 2. Try the writing verbs inside a bot run, under both markers.
SKILLED_BOT_RUN_ID=r-child pbots run pb-child; echo "exit=$?"
AI_SESSION_CHILD=1 pbots run pb-child; echo "exit=$?"
SKILLED_BOT_RUN_ID=r-child pbots enable pb-child; echo "exit=$?"
SKILLED_BOT_RUN_ID=r-child pbots drain; echo "exit=$?"
SKILLED_BOT_RUN_ID=r-child pbots answer r-fake "yes"; echo "exit=$?"
# 3. The reading verbs stay open inside a bot run.
SKILLED_BOT_RUN_ID=r-child pbots list; echo "exit=$?"
SKILLED_BOT_RUN_ID=r-child pbots show pb-child; echo "exit=$?"
# 4. A normal run outside a bot run still works.
pbots run pb-child; echo "exit=$?"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots
```

### Expected

- The enable prints `enable exit=0`.
- Each of the five writing verb calls prints `bots: child-write-refused` with `exit=2`: the run under the run marker, the run under the session flag, the enable, the drain and the answer under the run marker.
- `pbots list` under the run marker prints one row `idle` then `pb-child` then `open 0`, with `exit=0`.
- `pbots show pb-child` under the run marker prints `bots: nothing yet for pb-child` with `exit=0`.
- The normal run prints `bots: pb-child run <run id> completed` with `exit=0`.

### Evidence

The five refusal lines with their exits, the list row, the show line and the completed run line. The refusal line is the same for every writing verb.

### Pass / Fail

- **Pass**: all five writing verbs exit 2 with `bots: child-write-refused`, both reads exit 0 inside the bot run, and the normal run completes.
- **Fail**: any writing verb exits 0 or runs inside a bot run, a read is refused, or the normal run fails.
- **Skip**: only when node or git is unavailable, or the repository path itself contains an executor word, naming that blocker.

### Failure Triage

1. A writing verb exits 0: the verb is missing from the bar. Read `CHILD_REFUSED_VERBS` in `.skilled/bin/bots.cjs`.
2. The session flag run succeeds: the flag name changed. Read `isBotChild` in `.skilled/bin/bots.cjs`.
3. A read is refused: the bar caught a reading verb. Read the child check in `.skilled/bin/bots.cjs`.
4. The normal run fails: the world or the executor stand-in broke, not the bar. Read the run line and the stub receipt.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `run-control/run-inside-bot-run-refused.md` | Canonical per-feature execution contract |
| [Run guards](../../references/feature-catalog/features--running-a-bot.md#run-guards) | Feature-catalog source describing the guards of a run |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | `CHILD_REFUSED_VERBS`, `isBotChild` and the refusal with exit 2 |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | Automated coverage of the child bar on the run verb |
| `.skilled/skills/system-skilled-bots/backend/tests/take-back.vitest.ts` | Automated coverage of the child bar on the answer verb |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-steer.vitest.ts` | Automated coverage of the child bar on the steer verb |

---

## 5. SOURCE METADATA

- Group: Run Control
- Playbook ID: BOT-353
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `run-control/run-inside-bot-run-refused.md`
