---
title: "DLM-041 -- A reused pid reads reused and is never signalled"
description: "This scenario validates that a detached run record whose pid now belongs to another process reads reused and that stop signals nothing."
version: 1.0.4.0
---

# DLM-041 -- A reused pid reads reused and is never signalled

This document captures the realistic operator contract, current behavior, execution flow, source anchors and metadata for `DLM-041`.

---

## 1. OVERVIEW

This scenario validates the pid reuse guard of a detached run for `DLM-041`. It focuses on the danger case: the recorded pid is alive but now belongs to a different process.

### Why This Matters

A pid is borrowed from the system and can be handed to another process after the original one exits. A stop that signalled by pid alone could kill an unrelated process. The guard compares the start time of the process under the recorded pid with the start time recorded at start. When they differ, the state reads `reused` and nothing is signalled.

Scenario style: single prompt. The record is written by hand so the reuse is deterministic. The only process started is a `sleep` the operator starts and stops themselves. No model is called.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-041` and confirm the expected signals without contradictory evidence.

- Objective: Confirm that a record whose pid is alive under a different start time reads `"state":"reused"`. Confirm that `stop` prints the reused state, exits 0 and signals nothing. Confirm that the unrelated process is still alive afterwards.
- Real user request: Show me the run record cannot make you kill a process that merely took over the same pid.
- Prompt: `Show that a detached run record whose pid now belongs to another process reads reused and is never signalled, using the packet at /tmp/dlm-041/packet.`
- Expected execution process: Build one packet directory under /tmp with a hand-written `<packet>/.detached/driver.json`. Start a `sleep` in the background and record its pid with a start token that does not match its real start time. Run `status` and `stop`. Show the real start time of the process next to the recorded token. Confirm the `sleep` is still alive. Kill only the `sleep` the operator started and remove the fixture.
- Expected signals: `status` prints `"state":"reused"` with the recorded pid and exits 0. `stop` prints `"ok":true` with `"state":"reused"` and exits 0. The real `ps` start time differs from the recorded token. `kill -0` on the pid succeeds after the stop, so the process was never signalled.
- Desired user-visible outcome: The operator can state that a reused pid is named as reused and is never signalled, so an unrelated process is safe.
- Pass/fail: PASS if every expected signal holds. FAIL if the state reads `alive`, the stop signals the process, the `sleep` is gone afterwards or any command exits nonzero.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show that a detached run record whose pid now belongs to another process reads reused and is never signalled, using the packet at /tmp/dlm-041/packet.`

### Commands

```bash
DLM=/tmp/dlm-041
rm -rf "$DLM"
mkdir -p "$DLM/packet/.detached"

# The only process this scenario starts. It stands in for an unrelated
# process that took over the recorded pid.
sleep 120 &
SLEEP_PID=$!
echo "sleep pid=$SLEEP_PID"

# A hand-written record. The pid is real and alive. The start token is
# deliberately wrong, the way a record looks after the pid was reused.
cat > "$DLM/packet/.detached/driver.json" <<EOF
{
  "pid": $SLEEP_PID,
  "pgid": $SLEEP_PID,
  "packet": "$DLM/packet",
  "startedAt": "2026-01-01T00:00:00.000Z",
  "lead": "one",
  "model": "test-model",
  "startToken": "Thu Jan  1 00:00:00 1970",
  "logFile": "$DLM/packet/.detached/driver.log",
  "statusFile": "$DLM/packet/.detached/status.json"
}
EOF

# The state read.
node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs status --packet "$DLM/packet"
echo "status exit=$?"

# The stop read. It must signal nothing.
node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs stop --packet "$DLM/packet"
echo "stop exit=$?"

# The real start time of the process under the recorded pid.
ps -o lstart= -p "$SLEEP_PID"

# The unrelated process must still be alive after the stop.
kill -0 "$SLEEP_PID" && echo "still alive: nothing was signalled"

# Clean up only what this scenario started.
kill "$SLEEP_PID"
rm -rf "$DLM"
```

### Expected

- `status` prints one JSON line with `"state":"reused"` and the recorded `pid`, then `status exit=0`. The `phase` and `wake` fields are null because no status file exists.
- `stop` prints `"ok":true`, `"state":"reused"` and the message `the run is not alive`, then `stop exit=0`. No `STOP` file is written and no signal is sent.
- `ps -o lstart= -p <pid>` prints a start time that differs from the recorded token `Thu Jan  1 00:00:00 1970`.
- `kill -0` succeeds and prints `still alive: nothing was signalled`.

### Evidence

Capture the full command transcript, the JSON line of each command, the `ps` output, the `kill -0` result and the exit statuses. The packet under `/tmp/dlm-041` is the fixture. The hand-written `driver.json` is part of the evidence.

### Pass / Fail

- **Pass**: the state reads `reused`, the stop exits 0 with the reused state, the real start time differs from the recorded token and the `sleep` is still alive after the stop.
- **Fail**: the state reads `alive` or `dead`, the stop writes a `STOP` file or signals the process, the `sleep` is gone after the stop or any command exits nonzero.

### Failure Triage

1. If `status` reads `dead`, the `sleep` exited before the read. Start it again with a longer duration and rerun.
2. If `status` reads `alive`, the recorded token matched the real start time by accident. Write a token that cannot match, such as a fixed date in 1970. Then rerun.
3. If `status` reads `none`, the record was not read. Check that `driver.json` sits under `.detached/` and that `pid` is an integer.
4. If the `sleep` is gone after the stop, the guard failed. Do not rerun against any process you did not start. Record the transcript and report it.
5. If a step fails midway, kill the `sleep` you started before anything else, so no process is left running.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page, review protocol and orchestration guide |
| [Detached stop guard](../../references/feature-catalog/features--safety-guards.md#detached-stop-guard) | Feature-catalog entry for the detached stop guard |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs` | CLI under test: `start`, `status`, `stop` and `note-line` |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-state.cjs` | Shared reads and the start token rule |
| `.skilled/skills/system-deep-loop/deep-loop/references/detached-runs.md` | Detached run contract |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/detached.test.cjs` | Automated coverage of the same surface |

---

## 5. SOURCE METADATA

- Group: Detached Runs
- Playbook ID: DLM-041
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `detached-runs/reused-pid-reads-reused.md`
- Scenario style: single prompt
