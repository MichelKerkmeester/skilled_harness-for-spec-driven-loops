---
title: "DLM-038 -- Start a detached run and hand the parent over"
description: "This scenario validates that detached.cjs start spawns a driver that leads the loop beside the chat and goes on when the starting shell ends."
version: 1.0.4.0
---

# DLM-038 -- Start a detached run and hand the parent over

This document captures the realistic operator contract, current behavior, execution flow, source anchors and metadata for `DLM-038`.

---

## 1. OVERVIEW

This scenario validates the start path of a detached run for `DLM-038`. It focuses on the handover: the run outlives the shell that started it.

### Why This Matters

A detached run is led by a process of its own. If that process died with the starting shell, the feature would be an attached run with extra steps. The start command returns at once and writes a provisional record right after the spawn, which the driver then completes. A new shell finds the run still alive under the same pid.

Scenario style: single prompt. The verdict is the printed JSON, the exit statuses and the state a new shell reads. No model is called: a fake `claude` stands first in `PATH`.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-038` and confirm the expected signals without contradictory evidence.

- Objective: Confirm that `detached.cjs start` returns at once with a pid and a start token, that the run reads alive from a new shell after the starting shell ends and that `stop` ends it.
- Real user request: Start my loop on its own beside this chat and show me it keeps running after you hang up.
- Prompt: `Start a detached run for the packet at /tmp/dlm-038/packet with a fake claude first in PATH, hand the parent over and show that the run goes on without it.`
- Expected execution process: Build one list packet under /tmp, pin it with `loop.cjs rebind` and put a fake `claude` first in `PATH` that sleeps before it answers. Run `detached.cjs start` from the repository root. The starting shell then ends. A new shell reads the state, prints the note line and runs the collect command the note line carries. The run is stopped at the end so nothing is left running.
- Expected signals: `start` prints `"ok":true` with `pid`, `startToken` and `noteLine` and exits 0 without waiting for the run. `status` reads `"state":"alive"` with the same pid. `note-line` prints one line that begins `pid <pid> log ` and carries `(start <token>)`. The collect command from that line, run from a new shell, prints the same pid and `"state":"alive"`. `stop` exits 0 and a later `status` reads `"state":"dead"`.
- Desired user-visible outcome: The operator can state that the run is led by a process of its own and goes on after the chat that started it ends.
- Pass/fail: PASS if every expected signal holds. FAIL if `start` waits for the run, a state read disagrees on the pid, the note line is missing or the run is still alive after `stop`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Start a detached run for the packet at /tmp/dlm-038/packet with a fake claude first in PATH, hand the parent over and show that the run goes on without it.`

### Commands

```bash
DLM=/tmp/dlm-038
rm -rf "$DLM"
mkdir -p "$DLM/packet" "$DLM/bin"

cat > "$DLM/packet/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report the open items. |
EOF

cat > "$DLM/packet/loop.md" <<'EOF'
---
title: "Loop: inspect one input"
description: "One read-only item with a declared verify."
trigger_phrases:
  - "inspect one input"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | the input passes the check | test -e .git |
EOF

git -C "$DLM/packet" init -q
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs rebind --packet "$DLM/packet" > /dev/null

# A fake claude first in PATH. It sleeps so the first wake is still running
# while the reads happen, then prints one init line. No model is called.
cat > "$DLM/bin/claude" <<'EOF'
#!/bin/bash
sleep 30
echo '{"type":"system","subtype":"init","model":"test-model"}'
exit 0
EOF
chmod +x "$DLM/bin/claude"

# The starting shell. start returns at once.
PATH="$DLM/bin:$PATH" node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs start --packet "$DLM/packet" --model test-model --allow-unattended "yes run without prompts"
echo "start exit=$?"

# The starting shell ends here. A new shell reads the run.
node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs status --packet "$DLM/packet"
node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs note-line --packet "$DLM/packet"

# Stop the run so nothing is left running.
node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs stop --packet "$DLM/packet" --grace-seconds 10
echo "stop exit=$?"
node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs status --packet "$DLM/packet"
```

### Expected

- `start` prints one JSON line with `"ok":true`, a `pid`, a `startToken`, a `statusFile` and a `noteLine`. It prints `start exit=0` and returns while the first wake is still running.
- `status` prints `"state":"alive"` with the same `pid` and a `phase` of `starting` or `working`.
- `note-line` prints one line that begins `pid <pid> log `, names the absolute path of `driver.log`, carries `collect node <absolute path of detached.cjs> status --packet /tmp/dlm-038/packet` and ends with `(start <token>). Alive: go on and read it at each check. Reused or dead: read status.json and the end of the log, start it again only when phase names no end`. The script is named by its absolute path, not a repo-relative one.
- `stop` prints `"state":"stopped"` and `stop exit=0`. The final `status` prints `"state":"dead"` with the same pid.

### Evidence

Capture the full command transcript, the JSON line of each command, the note line and the exit statuses. The packet under `/tmp/dlm-038` is the fixture. The `.detached/` directory under it holds `driver.json`, `status.json`, `driver.log` and `STOP` after the stop.

### Pass / Fail

- **Pass**: `start` exits 0 at once with a pid and a token. Every state read names the same pid. The new shell reads `alive`. The note line carries the collect command and the start token. `stop` ends the run with exit 0.
- **Fail**: `start` waits for the run or exits nonzero, a state read names another pid or `reused`, the note line is absent or malformed or the run still reads `alive` after `stop`.

### Failure Triage

1. If `start` exits 1, read the error line. A refusal names the loop status, the stop value, the missing `rebind` row, a living run or an existing `STOP`.
2. If `start` exits 2, a required flag is missing. `--model` and `--allow-unattended` are required.
3. If `status` reads `dead` right after `start`, read `status.json` for the phase and the wake files under `wakes/` for the wake output. `driver.log` holds the driver's own output only.
4. If the run ends as `stuck` before the reads happen, the fake `claude` answered too fast. Raise its sleep so the first wake is still running during the reads.
5. If `stop` does not end the run within the grace, read `status.json` and the wake files under `wakes/`. The waits can be shortened for a rerun with the environment variables that start with `DEEP_LOOP_DETACHED_TEST_`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page, review protocol and orchestration guide |
| [Detached run command](../../references/feature-catalog/features--runner-contract-and-recovery.md#detached-run-command) | Feature-catalog entry for the detached run command |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs` | CLI under test: `start`, `status`, `stop` and `note-line` |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs` | Driver the start spawns |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-state.cjs` | Shared reads and the start token rule |
| `.skilled/skills/system-deep-loop/deep-loop/references/detached-runs.md` | Detached run contract |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/detached.test.cjs` | Automated coverage of the same surface |

---

## 5. SOURCE METADATA

- Group: Detached Runs
- Playbook ID: DLM-038
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `detached-runs/start-detached-and-hand-over.md`
- Scenario style: single prompt
