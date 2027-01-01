---
title: BOT-354 -- The cursor of a bot moves on only when a completed run prints one
description: "This scenario validates run control for `BOT-354`. It focuses on the `cursor: true` key handing `SKILLED_BOT_CURSOR` to the next run, only a completed run moving the stored cursor, a failed run leaving it, and an unreadable cursor file refusing the run."
version: 1.0.3.0
---

# BOT-354 -- The cursor of a bot moves on only when a completed run prints one

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-354`.

---

## 1. OVERVIEW

A bot that declares `cursor: true` on a cron start is handed the cursor its last completed run stored, in the `SKILLED_BOT_CURSOR` variable. The runner stores the value of the last `[CURSOR] <value>` line of a completed run's answer. A failed run moves nothing, a bot without the key is handed nothing, and a cursor file that does not read refuses the run with `cursor-unreadable` before dispatch.

### Why This Matters

A paging bot resumes where its last finished run stopped. If a failed run moved the cursor, the bot would skip work it never did. If the cursor reached a bot that never asked for it, a value could leak into a prompt that never expected one.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-354` and confirm the expected signals without contradictory evidence.

- Objective: Prove the cursor is handed only to a bot that declares it, only a completed run moves it, and an unreadable cursor file refuses the run.
- Real user request: `My paging bot should pick up where it stopped, and only when the last run really finished.`
- Prompt: `My paging bot should pick up where it stopped, and only when the last run really finished.`
- Expected execution process: build the world with a cron bot that declares the cursor and a plain bot, run the cursor bot twice, read the cursor file and the second run's receipt, run the plain bot and search its receipt, make the cursor bot fail, read the cursor file again, then damage the cursor file and run once more.
- Expected signals: the first run completes and writes the cursor file with `page-1`, the second run's receipt carries `"SKILLED_BOT_CURSOR":"page-1"`, the plain bot's receipt carries no cursor variable, the failed run leaves the cursor file unchanged, and the damaged file refuses the run with `bots: pb-cursor refused before dispatch (cursor-unreadable): not json` and `exit=4`.
- Desired user-visible outcome: the operator sees the bot resume from its last finished page and no further.
- Pass/fail: PASS if every signal appears and the failed run leaves the stored cursor untouched. FAIL if a failed run moves the cursor, the plain bot is handed one or the damaged file is overwritten.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `My paging bot should pick up where it stopped, and only when the last run really finished.`

> **Recursion guard.** The command line of `bots run` and `bots drain` must never contain an executor word: `claude`, `codex`, `opencode` or `vibe`. The runner's recursion guard reads the command lines of every ancestor process and fails the run on a match; `bots run` reports that with exit 3, while `bots drain` and `bots chat` report it as a failed run and never exit 3. Keep those words out of bot ids, temp paths and arguments, and start the commands from a plain terminal, not from inside an AI runtime session.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model. `STUB:say=[CURSOR] page-1` prints that line into the run's answer, and `STUB:exit=1` ends the run failed. The stub writes a receipt under `$HOME/stub-receipts` holding the whole environment it saw, which is how the block reads the variable the run was handed.

> **A cron start, run by hand.** The cursor key is refused on any trigger but a cron start, so the bot declares a routine with a cron expression. A manual `bots run` still starts it, which is what this block does; no scheduler is installed and nothing fires on its own.

### Commands

Run from the repository root in a POSIX shell. One block.

```bash
# 1. Build a throwaway world with a cursor bot on a cron start and a plain bot.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-cursor" "$W/checkout/bots/pb-plain" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-cursor\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\ncursor: true\nroutine:\n  what: Page through the digest.\n  starts:\n    - kind: cron\n      expression: "*/20 * * * *"\n  does: act\n---\nPage through the digest.\nSTUB:say=[CURSOR] page-1\n' > "$W/checkout/bots/pb-cursor/BOT.md"
printf -- '---\nid: pb-plain\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nDo a plain task.\n' > "$W/checkout/bots/pb-plain/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
cursor() { cat "$W/state/local%2Fbots-playbook/cursors/pb-cursor.json" 2>&1; echo "exit=$?"; }
pbots enable pb-cursor >/dev/null 2>&1; echo "enable cursor exit=$?"
pbots enable pb-plain >/dev/null 2>&1; echo "enable plain exit=$?"
# 2. Run the cursor bot twice and read the stored cursor and the second receipt.
OUT="$(pbots run pb-cursor)"; echo "$OUT exit=$?"
R1="$(printf '%s\n' "$OUT" | sed -n 's/^bots: pb-cursor run \([^ ]*\) completed.*/\1/p')"; echo "run1: $R1"
cursor
OUT="$(pbots run pb-cursor)"; echo "$OUT exit=$?"
R2="$(printf '%s\n' "$OUT" | sed -n 's/^bots: pb-cursor run \([^ ]*\) completed.*/\1/p')"; echo "run2: $R2"
grep -o '"SKILLED_BOT_CURSOR":"[^"]*"' "$W/acct/stub-receipts/$R2.json"; echo "grep exit=$?"
cursor
# 3. A bot without the key is handed no cursor.
OUT="$(pbots run pb-plain)"; echo "$OUT exit=$?"
R3="$(printf '%s\n' "$OUT" | sed -n 's/^bots: pb-plain run \([^ ]*\) completed.*/\1/p')"; echo "run3: $R3"
grep -c 'SKILLED_BOT_CURSOR' "$W/acct/stub-receipts/$R3.json"; echo "grep exit=$?"
# 4. A failed run prints a new cursor line but moves nothing.
printf -- '---\nid: pb-cursor\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\ncursor: true\nroutine:\n  what: Page through the digest.\n  starts:\n    - kind: cron\n      expression: "*/20 * * * *"\n  does: act\n---\nPage through the digest.\nSTUB:say=[CURSOR] page-9\nSTUB:exit=1\n' > "$W/checkout/bots/pb-cursor/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "failing cursor bot"
pbots enable pb-cursor >/dev/null 2>&1; echo "re-enable exit=$?"
OUT="$(pbots run pb-cursor)"; echo "$OUT exit=$?"
cursor
# 5. A cursor file that does not read refuses the run.
printf 'not a cursor file\n' > "$W/state/local%2Fbots-playbook/cursors/pb-cursor.json"
OUT="$(pbots run pb-cursor)"; echo "$OUT exit=$?"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots cursor
```

### Expected

- Both enables print `enable cursor exit=0` and `enable plain exit=0`.
- The first run prints `bots: pb-cursor run <run id> completed` with `exit=0`. The `cursor` helper prints the file holding `"schemaVersion": 1`, `"cursor": "page-1"`, the first run id and `"storedAt": <time>`, with `exit=0`.
- The second run prints `bots: pb-cursor run <run id> completed` with `exit=0`. The grep prints `"SKILLED_BOT_CURSOR":"page-1"` with `grep exit=0`, and the `cursor` helper prints the same file with the second run id.
- The plain run prints `bots: pb-plain run <run id> completed` with `exit=0`. The grep prints `0` with `grep exit=1`, so its receipt holds no cursor variable.
- The re-enable prints `re-enable exit=0`. The failing run prints `bots: pb-cursor run <run id> failed: crash (class environment)` with `exit=1`, and the `cursor` helper still prints the file with the second run id and `page-1`.
- The damaged file run prints `bots: pb-cursor refused before dispatch (cursor-unreadable): not json` with `exit=4`.

### Evidence

Both completed run lines, the cursor file after each run, the two grep results with their exits, the failed run line, the unchanged cursor file after it and the refusal line with its exit.

### Pass / Fail

- **Pass**: the second receipt carries the cursor, the plain receipt carries none, the failed run leaves the file untouched and the damaged file refuses the run with exit 4.
- **Fail**: the plain bot is handed a cursor, the failed run moves the file, the damaged file is overwritten or the run dispatches anyway.
- **Skip**: only when node or git is unavailable, or the repository path itself contains an executor word, naming that blocker.

### Failure Triage

1. The second receipt holds no cursor variable: the handoff did not fire. Read the cursor read in `backend/lib/runner.ts`.
2. The failed run moved the file: the completed-only rule broke. Read the cursor write in `backend/lib/runner.ts`.
3. The plain bot was handed a cursor: the key check broke. Read `definition.cursor` in `backend/lib/definition.ts`.
4. The damaged file did not refuse: the read fell back to none. Read `readBotCursor` in `backend/lib/state-root.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `run-control/cursor-moves-on-completed-runs.md` | Canonical per-feature execution contract |
| [Run guards](../../references/feature-catalog/features--running-a-bot.md#run-guards) | Feature-catalog source describing the guards of a run |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | The cursor handoff, the completed-only write and the refusal before dispatch |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | `readBotCursor`, `writeBotCursor` and `lastCursorLine` |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | The `cursor` key and its cron-only refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/state-root.vitest.ts` | Automated coverage of the cursor file and the last tagged line |
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Automated coverage of the cursor reaching the child environment |

---

## 5. SOURCE METADATA

- Group: Run Control
- Playbook ID: BOT-354
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `run-control/cursor-moves-on-completed-runs.md`
