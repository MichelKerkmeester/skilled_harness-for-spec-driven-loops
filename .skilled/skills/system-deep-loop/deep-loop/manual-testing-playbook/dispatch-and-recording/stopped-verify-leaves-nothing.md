---
title: "DLM-037 -- A timeout or a killed loop leaves no verify process behind"
description: "This scenario validates how a verify is stopped for DLM-037. It checks that a timeout and a killed loop both stop what the verify started."
version: 1.0.1.0
---

# DLM-037 -- A timeout or a killed loop leaves no verify process behind

This document captures the operator request, runner output, execution flow and source anchors for DLM-037.

---

## 1. OVERVIEW

This scenario validates how `loop.cjs` stops a verify. One verify starts a background process that would run for a minute. The first run reaches its time limit. The second run loses its loop to a KILL signal. The background process must be gone after both.

### Why This Matters

A test suite starts many processes. When a loop ends and its suite keeps running, nobody watches that suite any more. It slows every other session on the machine.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-037 and confirm the expected signals without contradictory evidence.

- Objective: Confirm that a timed-out verify and the verify of a killed loop leave no process behind.
- Real user request: `Run one item with a long verify, once until it times out and once until the loop is killed, and report which processes are left.`
- Prompt: `Run one item with a long verify, once until it times out and once until the loop is killed, and report which processes are left.`
- Preconditions: macOS or Linux. The runner has no watcher on Windows.
- Expected execution process: Build one packet whose verify writes the pid of a background `sleep` to `child.pid`, record it with a three-second limit, then record it again without that limit and kill the runner while the verify runs.
- Expected signals: The timed-out `record --run` exits 0 with `"status":"failed"`, `"exit":null` and `"timed_out":true`, and the child is gone. The killed runner exits 137, the child is gone within five seconds and the state log holds one work row.
- Desired user-visible outcome: The operator can state that neither ending left a process running.
- Pass/fail: PASS if both checks print `child gone` and the state log holds only the timed-out row. FAIL if a child is alive after either ending, the timed-out row differs or the killed run wrote a row.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Run one item with a long verify, once until it times out and once until the loop is killed, and report which processes are left.`

### Commands

~~~bash
DLM=/tmp/dlm-037
REPO=$(pwd)
LOOP="$REPO/.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs"
node -e 'require("node:fs").rmSync(process.argv[1], { recursive: true, force: true })' "$DLM"
mkdir -p "$DLM/packet" "$DLM/project"

cat > "$DLM/packet/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report open items. |
EOF

cat > "$DLM/packet/loop.md" <<'EOF'
---
title: "Loop: run one long verify"
description: "One item whose verify starts a background process."
trigger_phrases:
  - "run one long verify"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| suite | | local agent | no | the suite result is recorded | sleep 60 & echo "$!" > child.pid; wait |
EOF

cd "$DLM/project"
node "$LOOP" rebind --packet "$DLM/packet"
echo "rebind exit=$?"
LOOP_VERIFY_TIMEOUT_MS=3000 node "$LOOP" record --packet "$DLM/packet" --item suite --run
echo "record exit=$?"
kill -0 "$(cat child.pid)" 2>/dev/null && echo "after timeout: child alive" || echo "after timeout: child gone"

rm child.pid
node "$LOOP" record --packet "$DLM/packet" --item suite --run > /dev/null 2>&1 &
RUNNER=$!
until [ -s child.pid ]; do sleep 0.2; done
kill -0 "$(cat child.pid)" && echo "during run: child alive"
kill -KILL "$RUNNER"
wait "$RUNNER" 2>/dev/null
echo "runner exit=$?"
sleep 5
kill -0 "$(cat child.pid)" 2>/dev/null && echo "after stop: child alive" || echo "after stop: child gone"
node -e 'const fs=require("node:fs"); const rows=fs.readFileSync(process.argv[1],"utf8").trim().split(/\n/).map(JSON.parse); console.log(JSON.stringify(rows.map(({kind,item,status,verify})=>({kind,item,status,exit:verify?.exit,timed_out:verify?.timed_out}))))' "$DLM/packet/loop-state.jsonl"
~~~

Run the block from the repository root with `bash`. It takes about ten seconds. Every verify runs from `$DLM/project`, and the state log sits under `/tmp/dlm-037/packet`.

### Expected

- `rebind exit=0`.
- The first `record` prints one row with `"status":"failed"`, `"exit":null` and `"timed_out":true`, then `record exit=0`.
- `after timeout: child gone`.
- `during run: child alive`, then `runner exit=137`.
- `after stop: child gone`.
- The state summary prints `[{"kind":"rebind"},{"item":"suite","status":"failed","exit":null,"timed_out":true}]`.

### Evidence

Capture the full command transcript, the state log and every `child` line. The fixture lives under `/tmp/dlm-037`.

### Pass / Fail

- **Pass**: Both endings print `child gone` and the state log holds only the timed-out row.
- **Fail**: A child is alive after either ending, the timed-out row differs or the killed run wrote a row.

### Failure Triage

1. If `after timeout` prints `child alive`, read `stopVerifyGroup` in `scripts/loop.cjs` and confirm the verify still starts detached.
2. If `after stop` prints `child alive`, stop that one pid from `child.pid` yourself and read `WATCHED_VERIFY_SCRIPT` in the same file. The watcher needs `ps` in `/usr/bin` or `/bin`.
3. If the block waits forever for `child.pid`, run the second `record` in the foreground and read its refusal.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [Record command](../../references/feature-catalog-runner-commands-running-items.md#record-command) | Feature-catalog entry for the record command |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Starts the verify in its own group, stops the group at a timeout and watches for a killed loop |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Covers the timed-out verify and the killed loop |

---

## 5. SOURCE METADATA

- Group: Dispatch and Recording
- Playbook ID: DLM-037
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `dispatch-and-recording/stopped-verify-leaves-nothing.md`
