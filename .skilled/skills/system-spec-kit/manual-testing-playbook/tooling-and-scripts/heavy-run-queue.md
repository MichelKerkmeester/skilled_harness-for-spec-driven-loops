---
title: "498 -- Heavy-run makes two runs take turns"
description: "This scenario validates that heavy-run starts the second command only after the first one ended, stops a run at its limit, shows a pause and returns each command's own exit code."
version: 1.0.1.0
id: tooling-and-scripts-heavy-run-queue
---

# 498 -- Heavy-run makes two runs take turns

## 1. OVERVIEW

This scenario validates `.skilled/bin/heavy-run`. Two commands start one second apart. The second must wait until the first has ended. A third run hits its time limit, a pause is set and ended, and a last run returns its own exit code.

### Why This Matters

Test suites that run side by side overload the machine, and time-limited tests then fail on good code. The queue only helps when it holds for commands that do not know about each other.

---

## 2. SCENARIO CONTRACT

Operators run the block in one shell session with a private state folder, so it never touches the queue other sessions use.

- Objective: Prove that two runs take turns, a limit stops a run with exit 124, `status` shows a pause and the command's own exit code comes back.
- Playbook ID: 498.
- Real user request: `Start two test runs at the same time and show me that they take turns, that a time limit stops a run and that a pause holds the queue.`
- Prompt: `Start two test runs at the same time and show me that they take turns, that a time limit stops a run and that a pause holds the queue.`
- Preconditions: macOS or Linux with Python 3 on PATH. The scenario needs no network.
- Expected execution process: Point `HEAVY_RUN_STATE` at a new temp folder, start two runs in the background, read `status`, then run the limit, pause and exit-code checks.
- Expected signals: `first-end` comes before `second`. `status` shows the first command as `running` and the second as `waiting`. The limited run exits 124. `status` shows `paused` between `pause` and `resume`. The last run exits 3.
- Desired user-visible outcome: The operator sees which command runs, which one waits and why a run ended.
- Pass/fail: PASS if every signal appears in that order. FAIL if `second` prints before `first-end`, an exit code differs or the pause is not shown.

---

## 3. TEST EXECUTION

### Prompt

```
Start two test runs at the same time and show me that they take turns, that a time limit stops a run and that a pause holds the queue.
```

### Commands

Run the block with `bash` from the checkout root.

```bash
export HEAVY_RUN_STATE="$(mktemp -d)/heavy-run"
unset HEAVY_RUN_ACTIVE GITHUB_ACTIONS
.skilled/bin/heavy-run run -- sh -c 'echo first-start; sleep 4; echo first-end' &
FIRST=$!
sleep 1
.skilled/bin/heavy-run run -- echo second &
SECOND=$!
sleep 1
.skilled/bin/heavy-run status
wait $FIRST; echo "first exit=$?"
wait $SECOND; echo "second exit=$?"
.skilled/bin/heavy-run run --limit 0.03 -- sleep 30; echo "limit exit=$?"
.skilled/bin/heavy-run pause 1
.skilled/bin/heavy-run status
.skilled/bin/heavy-run resume
.skilled/bin/heavy-run run -- sh -c 'exit 3'; echo "own exit=$?"
```

### Expected

`first-start` prints first. The second run reports `heavy-run: waiting, 0 ahead in the queue.` and names the first command. `status` prints one `running:` line and one `waiting:` line. Then come `first-end`, `first exit=0`, `second` and `second exit=0`. The limited run prints `stopped after the 0.03 minute limit: sleep 30` and `limit exit=124`. The pause prints `paused for 1 min. A running command continues.`, `status` then shows `running: nothing` and `paused: 1 min left`, and `resume` prints `resumed`. The last line is `own exit=3`.

### Evidence

- The full output of the block, with both `status` calls and all four `exit=` lines.

### Pass / Fail

- **Pass**: `second` prints after `first-end`, the exits are 0, 0, 124 and 3, and the pause shows in `status`.
- **Fail**: The two runs overlap, an exit code differs or the pause is missing.

### Failure Triage

If both commands overlap, confirm that `HEAVY_RUN_ACTIVE` and `GITHUB_ACTIONS` are unset, because each one makes a run start directly. If the second run never starts, read `status` for a pause or a holder. If the script stops on `import fcntl`, the system is not a Unix system, so record `SKIP` and name the missing `fcntl` module as the blocker.

---

## 4. SOURCE FILES

- Root playbook: [manual-testing-playbook.md](../manual-testing-playbook.md)
- Feature catalog: [Heavy-run queue](../../references/feature-catalog-tooling-and-scripts-runtime-services.md#heavy-run-queue)
- Implementation: [heavy-run](../../../../bin/heavy-run)

Provenance: manual only - .skilled/bin/heavy-run run|status|pause|resume

---

## 5. SOURCE METADATA

- Group: Tooling and Scripts
- Playbook ID: 498
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `tooling-and-scripts/heavy-run-queue.md`
