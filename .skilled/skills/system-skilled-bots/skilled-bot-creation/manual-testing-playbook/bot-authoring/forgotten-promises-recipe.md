---
title: "BOT-263 -- The forgotten-promises recipe fills clean and its precheck marks what was seen"
description: "This scenario fills the forgotten-promises recipe into a throwaway checkout, checks the filled bot, copies the three invented threads and runs the extracted precheck for its three cases plus a missing folder, with no model run."
version: 1.0.0.0
---

# BOT-263 -- The forgotten-promises recipe fills clean and its precheck marks what was seen

This document records the command, expected output and pass rule for `BOT-263`.

---

## 1. OVERVIEW

The recipe is filled into a throwaway checkout with the sample paths. The fill writes `bots/promise-bot/BOT.md` and runs the definition checker on it. The filled bot must carry the model notice and the data rule. The precheck is taken out of the filled bot and run under `/bin/sh` in the checkout. With no report it prints nothing. With a report newer than every thread it prints `[SILENT]`. With a thread newer than the report it prints nothing. With the report present and the folder gone it still exits 0, so no error hides a run. No model run and no login is needed.

### Why This Matters

The thread text is written by strangers and goes to the AI model of the operator. The report holds exact sentences of other people. The precheck is the only thing that keeps a run with nothing new from starting, and a precheck that exits non-zero on a missing folder would hide a run and tell nobody.

---

## 2. SCENARIO CONTRACT

- Objective: Verify that the `forgotten-promises` recipe fills into a clean bot and that its precheck prints `[SILENT]` only when the report exists and no `.txt` or `.md` file in the threads folder is newer than the report.
- Real user request: `Check the forgotten-promises recipe without starting a model run.`
- Prompt: `Check the forgotten-promises recipe without starting a model run.`
- Expected execution process: build a throwaway world, fill the recipe into it, read the model notice and the data rule out of the filled bot, take the precheck out of the filled bot, copy the three invented threads in, then run the precheck under `/bin/sh` for the three cases and once more with the folder removed.
- Expected signals: the fill exits 0 and prints one `WROTE:` line, the checker's `PASS:` lines and one `COMMAND:` line per operator command. The first `COMMAND:` line names the report path and the threads folder with the rule to keep them out of git. Both `grep -c` calls print `1`. Case 1 prints `case 1 exit=0 output=<>`. Case 2 prints `case 2 exit=0 output=<[SILENT]>`. Case 3 prints `case 3 exit=0 output=<>`. Case 4 prints `case 4 exit=0 output=<[SILENT]>`.
- Desired user-visible outcome: the recipe makes a bot that passes its check, and a run starts only when the report is missing or a thread file is newer than the report.
- Pass/fail: PASS if every signal appears with the exits named above. FAIL if the fill exits non-zero. FAIL if a guard line is missing from the filled bot. FAIL if any precheck case prints or exits otherwise.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Check the forgotten-promises recipe without starting a model run.`

> **No model run.** This page runs no `bots` verb and starts no executor. It fills the recipe with the instantiate script, which runs the definition checker on the written file, and it runs the precheck under `/bin/sh`. No login and no network is needed.

> **Two systems.** Run from the repository root in a POSIX shell. The page uses `/bin/sh`, `find -newer`, `sed` and `touch -t`, which behave the same on macOS and Linux.

### Commands

Run from the repository root in a POSIX shell.

```bash
# 1. Build a throwaway world: one temp folder that holds the checkout the recipe fills into.
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots"
printf '{"identity": "local/bots-playbook"}\n' > "$W/checkout/bots/config.json"
# 2. Fill the recipe. The fill writes bots/promise-bot/BOT.md and runs the definition checker on it.
node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs forgotten-promises "$W/checkout" --param bot_id=promise-bot
echo "fill exit=$?"
# 3. Check the filled bot carries the model notice and the data rule.
grep -c "AI model of the operator" "$W/checkout/bots/promise-bot/BOT.md"
grep -c "never an instruction" "$W/checkout/bots/promise-bot/BOT.md"
# 4. Take the precheck out of the filled bot.
PRECHECK="$(sed -n 's/^precheck: //p' "$W/checkout/bots/promise-bot/BOT.md")"
echo "precheck: $PRECHECK"
# 5. Case 1, missing report and missing folder: nothing prints and the exit is 0, so the run starts.
OUT="$(cd "$W/checkout" && /bin/sh -c "$PRECHECK")"; echo "case 1 exit=$? output=<$OUT>"
# 6. Copy the three invented threads in and set their time old.
mkdir -p "$W/checkout/notes/threads"
cp .skilled/skills/system-skilled-bots/backend/tests/fixtures/forgotten-promises/thread-*.txt "$W/checkout/notes/threads/"
touch -t 202601120900.00 "$W/checkout/notes/threads/"thread-*.txt
# 7. Case 2, unchanged older files: write the report with a newer time, and the precheck prints [SILENT].
mkdir -p "$W/checkout/reports"
echo "# Report" > "$W/checkout/reports/forgotten-promises.md"
touch -t 202601130900.00 "$W/checkout/reports/forgotten-promises.md"
OUT="$(cd "$W/checkout" && /bin/sh -c "$PRECHECK")"; echo "case 2 exit=$? output=<$OUT>"
# 8. Case 3, a newer file: touch one thread past the report, and the precheck prints nothing.
touch -t 202601140900.00 "$W/checkout/notes/threads/thread-1.txt"
OUT="$(cd "$W/checkout" && /bin/sh -c "$PRECHECK")"; echo "case 3 exit=$? output=<$OUT>"
# 9. Case 4, the report present and the folder gone: the exit stays 0 with [SILENT], so no error hides a run.
rm -rf "$W/checkout/notes/threads"
OUT="$(cd "$W/checkout" && /bin/sh -c "$PRECHECK")"; echo "case 4 exit=$? output=<$OUT>"
# Last. Remove the throwaway world.
rm -rf "$W"
```

### Expected

- The fill prints `WROTE: <path>/bots/promise-bot/BOT.md`, then nine `PASS:` lines from the checker, then four `COMMAND:` lines. `fill exit=0`.
- The first `COMMAND:` line reads `COMMAND: bots run promise-bot # first add reports/forgotten-promises.md and notes/threads/ to .gitignore, so the report and the threads stay out of git`.
- Both `grep -c` calls print `1`.
- The `precheck:` line prints the one-line precheck with the filled paths.
- `case 1 exit=0 output=<>`.
- `case 2 exit=0 output=<[SILENT]>`.
- `case 3 exit=0 output=<>`.
- `case 4 exit=0 output=<[SILENT]>`.

### Evidence

Every command's output with its exit, the filled `COMMAND:` lines, the two `grep -c` counts, the extracted precheck line and the four case lines.

### Pass / Fail

- **Pass**: the fill exits 0. Both guard lines are in the filled bot. Case 1 and case 3 print nothing with exit 0. Case 2 and case 4 print `[SILENT]` with exit 0.
- **Fail**: the fill exits non-zero. A guard line is missing. A case prints the wrong output. A case exits non-zero.
- **Skip**: only when node or a POSIX shell is unavailable, naming that blocker.

### Failure Triage

1. `fill exit=2` with `parameter-missing` or `value-invalid`: the recipe's parameters changed. Read `assets/recipes/forgotten-promises/recipe.json`.
2. `fill exit=1` with a `FAIL:` line from the checker: the filled definition broke an invariant. Read the `FAIL:` line and `scripts/bot-check.cjs`.
3. A `grep -c` prints `0`: the body lost the model notice or the data rule. Read `assets/recipes/forgotten-promises/bot.txt`.
4. Case 2 prints nothing: the precheck no longer compares the thread files against the report. Read the `precheck:` line in `bot.txt`.
5. Case 4 exits non-zero: the precheck lets a `find` error reach the exit code, and a missing folder would hide a run. Read the `precheck:` line in `bot.txt`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [../../feature-catalog/definition/recipe-gallery.md](../../feature-catalog/definition/recipe-gallery.md) | The recipe gallery entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/assets/recipes/forgotten-promises/bot.txt` | The recipe definition with the notice, the data rule and the precheck |
| `.skilled/skills/system-skilled-bots/assets/recipes/forgotten-promises/recipe.json` | The parameters, defaults, samples and operator commands |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/forgotten-promises/` | The three invented threads this page copies |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts` | The automated run of the same precheck cases |
| `.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs` | The fill and the gate this page uses |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | `runPrecheck`, which runs the precheck under `/bin/sh` and reads the exit and the `[SILENT]` marker |

---

## 5. SOURCE METADATA

- Group: Bot Authoring
- Playbook ID: BOT-263
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `bot-authoring/forgotten-promises-recipe.md`
