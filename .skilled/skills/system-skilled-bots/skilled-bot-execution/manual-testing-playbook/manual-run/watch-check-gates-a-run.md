---
title: "BOT-363 -- A watch check gates a run on a reading"
description: "A watch check gates a run on a reading, silent while quiet or cooling."
version: 1.0.4.0
---

# BOT-363 -- A watch check gates a run on a reading

This document records the command, expected output and pass rule for `BOT-363`.

---

## 1. OVERVIEW

One bot declares `bots watch check <rule file>` as its precheck. The rule reads a number from a file in the checkout. The scenario first runs the check on its own with `record` still set, so it stays silent and armed and stores the reading. It then runs the bot, and the quiet precheck refuses the run. It raises the reading past the threshold, starts the lasting period with one check and lets the next run fire, so the run starts and the stub executor answers. The check after that enters cooling and stays quiet, so one more run is refused.

Verify a watch check stays silent while it only records, refuses a run while quiet or cooling and lets a firing reading start one.

### Why This Matters

A watch rule is the gate between a reading and a paid run. If the quiet, firing and cooling paths do not behave, a bot either runs when it should not or never runs when it should.

---

## 2. SCENARIO CONTRACT

- Objective: Verify that a watch check stays silent in record mode, refuses a run while quiet, lets a firing precheck start the run and refuses the run again while the rule cools.
- Real user request: `Run my bot only when the reading crosses the threshold.`
- Prompt: `Run my bot only when the reading crosses the threshold.`
- Expected execution process: build a throwaway world with the stub executor first on PATH, run a record-only check, run the bot and see the quiet precheck refuse it, raise the reading, start the lasting period, sleep two seconds, run the bot and see it complete, then check once more and see cooling refuse the next run.
- Expected signals: the record-only check prints `[SILENT]` and exit 0 with an armed state that holds the reading. The first run prints a `precheck-silent` refusal and exit 4 with no stub receipt. The firing run prints a `completed` line and exit 0 with one stub receipt and a fired state. The cooling check prints `[SILENT]` with a cooling state, and the next run is refused with still one stub receipt.
Expected signals: the record-only check prints `[SILENT]` with exit 0 and an armed state, the quiet run is refused `precheck-silent` with exit 4 and no receipt, the firing run completes with exit 0 and one receipt, the run in cooling is refused with still one receipt, and the last line is `BOT-363 PASS`.
- Desired user-visible outcome: the bot runs exactly when the reading has crossed the threshold for long enough, and not before and not during cooling.
- Pass/fail: PASS if every signal appears. FAIL if a quiet check starts a run, a firing check refuses one, the cooling check starts one, or the state file misses a state.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Run my bot only when the reading crosses the threshold.`

> **Recursion guard.** The command line of `bots run` must never hold an executor binary name as its own word. The runner reads the command lines of every ancestor process and fails the run on a match. Keep those words out of bot ids, temp paths and arguments, and start the commands from a plain terminal, not from inside an AI runtime session.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH, so the runtime kind in the bot file resolves to a stub that never calls a model. The stub writes a receipt under `$HOME/stub-receipts`, and the scenario counts those receipts to see whether a run started. No paid run happens.

> **AI session.** The script unsets `AI_SESSION_CHILD` and `SKILLED_BOT_RUN_ID` at the top. Inside an AI session those markers make the CLI refuse operator verbs, and a plain terminal has neither.

### Commands

Run from the repository root in a POSIX shell. The script works on macOS and Linux.

```bash
# 0. Drop the run markers an AI session sets, then build a throwaway world:
# a checkout, a home, a state root and a run tree, all under one temp folder.
unset AI_SESSION_CHILD SKILLED_BOT_RUN_ID
REPO_ROOT="$(pwd -P)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-watch" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
# The precheck is the watch verb itself, with the paths this world resolved.
PRECHECK="$NODE $BOTS_CLI watch check bots/pb-watch/watch.json --repo $W/checkout --skilled-tree $W/skilled"
printf -- '---\nid: pb-watch\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\nprecheck: "%s"\n---\nReport the watch firing. Change no files.\n' "$PRECHECK" > "$W/checkout/bots/pb-watch/BOT.md"
# The rule starts in record mode. The reading command prints one JSON number.
cat > "$W/checkout/bots/pb-watch/watch.json" <<'JSON'
{
  "id": "pb-watch",
  "command": "cat reading.txt",
  "direction": "above",
  "fire_at": 10,
  "clear_at": 5,
  "lasting_seconds": 1,
  "cooling_seconds": 5,
  "record": true
}
JSON
printf '3\n' > "$W/checkout/reading.txt"
# 1. Commit the world (the run binds its result to HEAD) and define helpers.
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
state() { cat "$W"/state/*/watches/pb-watch.json; }
mode() { "$NODE" -e 'process.stdout.write((require("fs").statSync(process.argv[1]).mode & 511).toString(8) + "\n")' "$W"/state/*/watches/pb-watch.json; }
receipts() { ls "$W/acct/stub-receipts" 2>/dev/null | wc -l | tr -d ' '; }
fail() { echo "FAILED: $1" >&2; rm -rf "$W"; exit 1; }
# 2. Record-only check: silent, armed, and the reading is stored.
OUT="$(pbots watch check bots/pb-watch/watch.json)"; E=$?
echo "$OUT exit=$E"; state; mode
test "$OUT" = '[SILENT]' && test "$E" -eq 0 || fail "record-only check was not silent"
state | grep -q '"state": "armed"' || fail "record-only state is not armed"
state | grep -q '"lastReading": 3' || fail "record-only reading was not stored"
test "$(mode)" = 600 || fail "state file mode is not 600"
# 3. The same quiet check as a precheck refuses the run before dispatch.
OUT="$(pbots run pb-watch 2>&1)"; E=$?
echo "$OUT exit=$E"; echo "receipts: $(receipts)"
printf '%s' "$OUT" | grep -q 'refused before dispatch (precheck-silent)' || fail "quiet precheck did not refuse the run"
test "$E" -eq 4 || fail "quiet refusal did not exit 4"
test "$(receipts)" = 0 || fail "a quiet check started a run"
# 4. Drop record and raise the reading. One check starts the lasting period.
cat > "$W/checkout/bots/pb-watch/watch.json" <<'JSON'
{
  "id": "pb-watch",
  "command": "cat reading.txt",
  "direction": "above",
  "fire_at": 10,
  "clear_at": 5,
  "lasting_seconds": 1,
  "cooling_seconds": 5
}
JSON
printf '20\n' > "$W/checkout/reading.txt"
OUT="$(pbots watch check bots/pb-watch/watch.json)"; E=$?
echo "$OUT exit=$E"; state
test "$OUT" = '[SILENT]' && test "$E" -eq 0 || fail "lasting check was not silent"
state | grep -q '"state": "lasting"' || fail "check did not start the lasting period"
# 5. Let the one second lasting period pass, then run. The precheck fires and the run starts.
sleep 2
OUT="$(pbots run pb-watch 2>&1)"; E=$?
echo "$OUT exit=$E"; state; echo "receipts: $(receipts)"
printf '%s' "$OUT" | grep -q ' completed' || fail "firing precheck did not start the run"
test "$E" -eq 0 || fail "firing run did not exit 0"
state | grep -q '"state": "fired"' || fail "state did not fire"
test "$(receipts)" = 1 || fail "firing run left no stub receipt"
# 6. The next good check enters cooling and stays quiet, so one more run is refused.
OUT="$(pbots watch check bots/pb-watch/watch.json)"; E=$?
echo "$OUT exit=$E"; state
test "$OUT" = '[SILENT]' && test "$E" -eq 0 || fail "cooling check was not silent"
state | grep -q '"state": "cooling"' || fail "check did not enter cooling"
OUT="$(pbots run pb-watch 2>&1)"; E=$?
echo "$OUT exit=$E"; echo "receipts: $(receipts)"
printf '%s' "$OUT" | grep -q 'refused before dispatch (precheck-silent)' || fail "cooling precheck did not refuse the run"
test "$E" -eq 4 || fail "cooling refusal did not exit 4"
test "$(receipts)" = 1 || fail "cooling check started a run"
echo "BOT-363 PASS"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots state mode receipts fail
```

### Expected

- Step 2: `[SILENT]` and `exit=0`. `state` prints one JSON file with `"state": "armed"` and `"lastReading": 3`. `mode` prints `600`.
- Step 3: `bots: pb-watch refused before dispatch (precheck-silent): printed [SILENT]` and `exit=4`. `receipts` prints `0`.
- Step 4: `[SILENT]` and `exit=0`. `state` prints `"state": "lasting"`.
- Step 5: `bots: pb-watch run <run-id> completed` and `exit=0`. `state` prints `"state": "fired"` with `"lastReading": 20`. `receipts` prints `1`.
- Step 6: `[SILENT]` and `exit=0`. `state` prints `"state": "cooling"` with a `coolingUntil` instant. The run prints the `precheck-silent` refusal and `exit=4`. `receipts` still prints `1`.
- Last: `BOT-363 PASS`. Any failed assertion prints `FAILED: <reason>` and exits 1 instead.

### Evidence

Every command's output with its exit, the state file after each check, the mode line and the receipt count after each run.

### Pass / Fail

- **Pass**: the record-only check stays silent and armed, the quiet precheck refuses the run with no receipt, the firing precheck starts the run with one receipt and a fired state, and the cooling check refuses the next run with still one receipt. The script prints `BOT-363 PASS`.
- **Fail**: a quiet or cooling check starts a run, the firing run is refused, a receipt count is wrong, the mode is not 600, or a state is missing. The script prints `FAILED: <reason>` and exits 1.
- **Skip**: only when node or git is unavailable, or the repository path itself holds an executor binary name as its own word, naming that blocker.

### Failure Triage

1. `bots: child-write-refused` on any command: a run marker is still set. Check step 0 and run from a plain terminal.
2. `bots: watch-rule-missing` or `bots: watch-rule-invalid`: the rule path or its keys are wrong. Read `readWatchRule` in `backend/lib/watch.ts`.
3. The run is refused `precheck-failed` instead of `precheck-silent`: the reading command failed. Check `reading.txt` and the `command` key.
4. Step 5 refuses with `precheck-silent`: the lasting period had not passed. Check `lasting_seconds` and the `sleep 2` line.
5. The state file is missing after step 2: the state root resolved elsewhere. Check `$W/checkout/bots/config.json` and the `state` helper glob.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Scenario index |
| `manual-run/watch-check-gates-a-run.md` | Focused execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/watch.ts` | Rule validation, the pure transition and the one check |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | The precheck that runs the verb and its two state pins |
| `.skilled/bin/bots.cjs` | The `watch check` verb and its output lines |
| `.skilled/skills/system-skilled-bots/backend/tests/watch.vitest.ts` | Automated coverage of the rule, the transition, the state file and the secret exclusion |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-watch.vitest.ts` | Automated coverage of the exit codes 0, 2 and 4 and the runner precheck |
| [Watch check](../../references/feature-catalog/features--run-control-and-results.md#watch-check) | Watch check catalog entry |

---

## 5. SOURCE METADATA

- Group: Manual Run
- Playbook ID: BOT-363
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `manual-run/watch-check-gates-a-run.md`
