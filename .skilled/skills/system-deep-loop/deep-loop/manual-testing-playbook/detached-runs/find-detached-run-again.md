---
title: "DLM-039 -- Find a detached run again from its note line"
description: "This scenario validates that a new shell finds a living detached run from the note line alone and reads the same pid and start token."
version: 1.0.4.0
---

# DLM-039 -- Find a detached run again from its note line

This document captures the realistic operator contract, current behavior, execution flow, source anchors and metadata for `DLM-039`.

---

## 1. OVERVIEW

This scenario validates the handover read path of a detached run for `DLM-039`. It focuses on finding the run again: a later shell holds only the note line and must reach the same run.

### Why This Matters

A detached run outlives the chat that started it. The next chat holds no memory of the pid. The note line is the handoff. It names the pid, the log and the collect command. It carries the start token that proves the record still belongs to the process it names. If that line did not resolve, every handover would orphan a living run.

Scenario style: single prompt. The verdict is the printed JSON and the match between the note line and the record. No model is called: a fake `claude` stands first in `PATH`.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-039` and confirm the expected signals without contradictory evidence.

- Objective: Confirm that the note line alone lets a new shell find the run, that the collect command it carries reads the same pid as alive and that the start token in the note matches the recorded one.
- Real user request: I have the note line from the chat that started my loop. Find the run again and tell me it is still alive.
- Prompt: `Find the detached run for the packet at /tmp/dlm-039/packet again from its handoff note line and show that it is still alive.`
- Expected execution process: Build one list packet under /tmp, pin it with `loop.cjs rebind` and put a fake `claude` first in `PATH` that sleeps before it answers. Run `detached.cjs start` from the repository root and save the printed note line to a file, the way a handoff note would carry it. A new shell then reads only that file and runs the collect command from it. The run is stopped at the end so nothing is left running.
- Expected signals: `note-line` exits 0 and prints one line that begins `pid <pid> log `. The collect command from that line prints `"state":"alive"` with the same pid. The token inside `(start <token>)` equals the `startToken` field of `<packet>/.detached/driver.json`. `stop` exits 0.
- Desired user-visible outcome: The operator can state that a run started in an earlier chat is found again from its note line and is still led by the same process.
- Pass/fail: PASS if every expected signal holds. FAIL if the note line is missing, if the collect command reads another pid or a state other than `alive` or if the tokens disagree.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Find the detached run for the packet at /tmp/dlm-039/packet again from its handoff note line and show that it is still alive.`

### Commands

```bash
DLM=/tmp/dlm-039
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

# A fake claude first in PATH. It sleeps so the run stays alive during the reads.
cat > "$DLM/bin/claude" <<'EOF'
#!/bin/bash
sleep 30
echo '{"type":"system","subtype":"init","model":"test-model"}'
exit 0
EOF
chmod +x "$DLM/bin/claude"

# The starting shell. Save the note line the way a handoff note would carry it.
PATH="$DLM/bin:$PATH" node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs start --packet "$DLM/packet" --model test-model --allow-unattended "yes run without prompts" > /dev/null
node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs note-line --packet "$DLM/packet" > "$DLM/handoff-note.txt"
echo "note-line exit=$?"
cat "$DLM/handoff-note.txt"

# A new shell. It reads only the note file and runs the collect command from it.
COLLECT=$(sed -n 's/.*collect \(node [^ ]* status --packet [^ ]*\).*/\1/p' "$DLM/handoff-note.txt")
echo "collect: $COLLECT"
$COLLECT

# The start token in the note must equal the recorded one.
grep -o 'startToken"[^,]*' "$DLM/packet/.detached/driver.json"

# Stop the run so nothing is left running.
node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs stop --packet "$DLM/packet" --grace-seconds 10
echo "stop exit=$?"
```

### Expected

- `note-line` prints `note-line exit=0` and one line that begins `pid <pid> log `, names the absolute path of `driver.log` and ends with `(start <token>). Alive: go on and read it at each check. Reused or dead: read status.json and the end of the log, start it again only when phase names no end`.
- The collect line prints `collect: node <absolute path of detached.cjs> status --packet /tmp/dlm-039/packet`, with the script named by its absolute path.
- The collect command prints `"state":"alive"` with the same `pid` the note line names.
- The `grep` on `driver.json` prints a `startToken` value equal to the token inside `(start ...)` of the note line.
- `stop` prints `stop exit=0`.

### Evidence

Capture the full command transcript, the note line, the collect command output, the `startToken` read from `driver.json` and the exit statuses. The packet under `/tmp/dlm-039` is the fixture.

### Pass / Fail

- **Pass**: the note line resolves to the same pid, the state reads `alive`, the start token in the note matches the recorded token and `stop` exits 0.
- **Fail**: the note line is absent or malformed, the collect command reads `dead` or `reused` while the driver still runs, the pids disagree or the tokens disagree.

### Failure Triage

1. If `note-line` exits 1, no run is recorded. Read `start` output first and confirm `<packet>/.detached/driver.json` exists.
2. If the collect command reads `dead`, read `status.json` for the phase and the reason and the wake files under `wakes/` for the wake output. `driver.log` holds the driver's own output only.
3. If the collect command reads `reused`, the pid now belongs to another process. Do not signal it. Read `status.json` and the wake files under `wakes/`, then start the run again only when the phase names no end.
4. If the tokens disagree, the record was written by another start. Read `driver.json` and `status.json` before starting anything.
5. If the sed pattern finds no collect command, print the note line and copy the collect part by hand. The note line format is fixed by the contract.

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
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-state.cjs` | Shared reads and the start token rule |
| `.skilled/skills/system-deep-loop/deep-loop/references/detached-runs.md` | Detached run contract |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/detached.test.cjs` | Automated coverage of the same surface |

---

## 5. SOURCE METADATA

- Group: Detached Runs
- Playbook ID: DLM-039
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `detached-runs/find-detached-run-again.md`
- Scenario style: single prompt
