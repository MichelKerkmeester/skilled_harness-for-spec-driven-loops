---
title: "DLM-040 -- Stop a detached run by file"
description: "This scenario validates that detached.cjs stop ends a living run by STOP file, reads none when no run is recorded and refuses a start while STOP exists."
version: 1.0.5.0
---

# DLM-040 -- Stop a detached run by file

This document captures the realistic operator contract, current behavior, execution flow, source anchors and metadata for `DLM-040`.

---

## 1. OVERVIEW

This scenario validates the stop path of a detached run for `DLM-040`. It covers three reads: a stop with no run recorded, a stop of a living run and a start refused while the STOP file exists.

### Why This Matters

The stop is a file, not a signal. The operator writes `STOP` and the driver ends its child process group and exits at its next check. A stop that signalled by pid alone could hit a reused pid. The guard matters most when nothing is running: a stop with no record must still exit 0. A start while STOP exists must be refused so an old stop cannot be lost.

Scenario style: single prompt. The verdict is the printed JSON and the exit statuses. No model is called: a fake `claude` stands first in `PATH`.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-040` and confirm the expected signals without contradictory evidence.

- Objective: Confirm that `stop` with no run recorded prints `"state":"none"` and exits 0, that `stop` of a living run ends it within the grace and exits 0, that a later `status` reads `dead` and that `start` while STOP exists is refused with exit 1.
- Real user request: Stop my detached loop and show me how it ended, then try starting it again before you clear the stop.
- Prompt: `Stop the detached run for the packet at /tmp/dlm-040/packet and show how it ended, then try starting it again while STOP exists.`
- Expected execution process: Build one list packet under /tmp and pin it with `loop.cjs rebind`. Run `stop` before any start to read the no-run case. Put a fake `claude` first in `PATH` that sleeps before it answers, start the run and stop it with a short grace. Read the status after the stop. Try `start` again while STOP exists. Remove the fixture at the end.
- Expected signals: The first `stop` prints `"ok":true` with `"state":"none"` and exits 0. The stop of the living run prints `"state":"stopped"` and exits 0. The status after it prints `"state":"dead"` with the same pid. The second `start` exits 1 and names the existing STOP.
- Desired user-visible outcome: The operator can state that the run ended by file, that the record stays readable after the end and that an old STOP blocks a new start until it is removed.
- Pass/fail: PASS if every expected signal holds. FAIL if a stop exits nonzero, if the run still reads `alive` after the grace or if the second `start` succeeds while STOP exists.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Stop the detached run for the packet at /tmp/dlm-040/packet and show how it ended, then try starting it again while STOP exists.`

### Commands

```bash
DLM=/tmp/dlm-040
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

# Case one: stop with no run recorded.
node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs stop --packet "$DLM/packet"
echo "stop with no run exit=$?"

# A fake claude first in PATH. It sleeps so the run is alive when the stop lands.
cat > "$DLM/bin/claude" <<'EOF'
#!/bin/bash
sleep 30
echo '{"type":"system","subtype":"init","model":"test-model"}'
exit 0
EOF
chmod +x "$DLM/bin/claude"

# Case two: start a run and stop it by file.
PATH="$DLM/bin:$PATH" node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs start --packet "$DLM/packet" --model test-model --allow-unattended "yes run without prompts" > /dev/null
node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs stop --packet "$DLM/packet" --grace-seconds 10
echo "stop of a living run exit=$?"
node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs status --packet "$DLM/packet"

# Case three: start again while STOP exists.
PATH="$DLM/bin:$PATH" node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs start --packet "$DLM/packet" --model test-model --allow-unattended "yes run without prompts"
echo "start while STOP exists exit=$?"

rm -rf "$DLM"
```

### Expected

- The first `stop` prints one JSON line with `"ok":true` and `"state":"none"`, then `stop with no run exit=0`.
- The stop of the living run prints `"state":"stopped"` with a message that the driver saw STOP and ended, then `stop of a living run exit=0`.
- The status after the stop prints `"state":"dead"` with the same pid.
- The second `start` prints `"ok":false` with an error that names the existing STOP, then `start while STOP exists exit=1`.

### Evidence

Capture the full command transcript, the JSON line of each command and the exit statuses. The packet under `/tmp/dlm-040` is the fixture. Its `.detached/` directory holds `driver.json`, `status.json`, `driver.log` and `STOP` after the stop.

### Pass / Fail

- **Pass**: the no-run stop exits 0 with state `none`, the living run stops within the grace with exit 0, the status reads `dead` and the start while STOP exists exits 1.
- **Fail**: a stop exits nonzero, the run still reads `alive` after the grace, the status reads another state than `dead` or the second start exits 0.

### Failure Triage

1. If the no-run stop exits 1, read the error line. A stop reads the record when one exists and must not fail when none exists.
2. If the living run still reads `alive` after the grace, read `status.json` for the phase and the wake files under `wakes/` for the wake output. The driver checks STOP at each poll.
3. If the stop exits 0 but the state reads `reused` instead of `stopped`, the driver had already exited and the pid was taken by another process. Nothing was signalled. Read `status.json` and the wake files before starting again.
4. If the second start exits 0, the STOP file was removed or never written. Check `.detached/STOP` exists before the attempt.
5. If a start refuses for another reason, read the error line. The refusals name the loop status, the stop value, the missing `rebind` row or a living run.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page, review protocol and orchestration guide |
| [Detached stop guard](../../references/feature-catalog/features--safety-guards.md#detached-stop-guard) | Feature-catalog entry for the detached stop guard |
| [Detached run command](../../references/feature-catalog/features--runner-contract-and-recovery.md#detached-run-command) | Matching feature catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs` | CLI under test: `start`, `status`, `stop` and `note-line` |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs` | Driver that watches the STOP file |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-state.cjs` | Shared reads and the start token rule |
| `.skilled/skills/system-deep-loop/deep-loop/references/detached-runs.md` | Detached run contract |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/detached.test.cjs` | Automated coverage of the same surface |

---

## 5. SOURCE METADATA

- Group: Detached Runs
- Playbook ID: DLM-040
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `detached-runs/stop-detached-run.md`
- Scenario style: single prompt
