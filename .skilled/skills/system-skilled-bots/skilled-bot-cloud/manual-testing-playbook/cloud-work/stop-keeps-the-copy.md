---
title: "BOT-214 -- Stop keeps the copy"
description: "This scenario validates `bots cloud stop` for `BOT-214`. It focuses on `stopped pb-stop-job.` with the job then reading stopped. It also focuses on `show` still reading the job after the stop."
version: 1.0.4.0
---

# BOT-214 -- Stop keeps the copy

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-214`.

---

## 1. OVERVIEW

`bots cloud stop` ends the session of one job on the server. It keeps the job copy. It keeps the job record. It keeps the conversation of the session. `list` then reads the job as `stopped`. `show` still reads the job after the stop. A second stop prints `<job> is not running.` and exits 0. Removal is a separate verb.

### Why This Matters

An operator must end runaway server work at once. The copy and the conversation must stay for a later look or a later follow-up.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-214` and confirm the expected signals without contradictory evidence.

- Objective: Prove `stop` ends the session. Prove `list` then reads stopped. Prove `show` still reads the job with its session after the stop.
- Real user request: `Stop my server job but keep its copy.`
- Prompt: `Stop my server job but keep its copy.`
- Expected execution process: Start a job with a long sleep task. Read its session line in `show`. Stop the job. Read `list`. Run `show` again. Stop the job a second time. Remove the job.
- Expected signals: Stop prints `stopped pb-stop-job.` with exit 0. `list` prints `pb-stop-job stopped`. `show` prints `pb-stop-job stopped` with the same session line as before the stop. The second stop prints `pb-stop-job is not running.` with exit 0.
- Desired user-visible outcome: The session ends at once. The job and its copy stay readable on the server.
- Pass/fail: PASS if stop exits 0 and `list` reads stopped and `show` still prints the job and its session. FAIL if the job keeps working or `show` loses the job after the stop.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Stop my server job but keep its copy.`

> **Plain terminal.** Run every `bots cloud` command from a plain terminal in the repository root. Every cloud form refuses inside a bot run with `bots: child-write-refused: cloud runs no command inside a bot run` and exit 2.

> **Cost and server effect.** The start step costs plan usage and contacts your server over `ssh`. The stop step ends the session on the server. It removes no copy and no record. The remove step at the end deletes the copy as cleanup only.

### Commands

Run from the repository root in bash. One block.

```bash
# 1. Start a job that works for a long time. This step costs plan usage.
node .skilled/bin/bots.cjs cloud start --name pb-stop-job <<'TASK'
Run the shell command sleep 120 first.
Then reply with exactly the word done.
Do not edit files.
Do not commit anything.
TASK
echo "exit=$?"
node .skilled/bin/bots.cjs cloud list
echo "exit=$?"

# 2. Read the session line before the stop.
node .skilled/bin/bots.cjs cloud show pb-stop-job | grep '^session '

# 3. Stop the job. This step ends the session on the server.
node .skilled/bin/bots.cjs cloud stop pb-stop-job
echo "exit=$?"

# 4. Read the job after the stop.
node .skilled/bin/bots.cjs cloud list
echo "exit=$?"
node .skilled/bin/bots.cjs cloud show pb-stop-job
echo "exit=$?"

# 5. Stop again. No session runs now.
node .skilled/bin/bots.cjs cloud stop pb-stop-job
echo "exit=$?"

# 6. Clean up the job copy on the server.
node .skilled/bin/bots.cjs cloud remove pb-stop-job
echo "exit=$?"
node .skilled/bin/bots.cjs cloud list
echo "exit=$?"
```

### Expected

- Start prints `started pb-stop-job (<session id>). Run bots cloud list to follow it.` then `exit=0`. The list row reads `pb-stop-job working <time>`.
- Step 2 prints `session <session id>`. Keep that id in view for step 4.
- Step 3 prints `stopped pb-stop-job.` then `exit=0`.
- Step 4 list prints `pb-stop-job stopped <time>`.
- Step 4 `show` prints `pb-stop-job stopped` as its first line. It prints `started <time>`. It prints `base <commit id>`. It prints the same `session <session id>` line as step 2. It prints `commits since the base:`. It prints `uncommitted files:`. It prints `last answers:`.
- Step 5 prints `pb-stop-job is not running.` then `exit=0`.
- Cleanup prints `removed pb-stop-job.` then `exit=0`. The final list names no `pb-stop-job` row.

### Evidence

The started line and the working row. The session line before the stop. The stopped line with exit 0. The stopped row and the full `show` block after the stop. The second stop line. The remove line and the final list.

### Pass / Fail

- **Pass**: Stop prints `stopped pb-stop-job.` with exit 0. List reads stopped. Show still prints the job. Its session line matches the line from before the stop. The second stop prints `pb-stop-job is not running.` with exit 0.
- **Fail**: Stop exits nonzero. List still reads working after the stop. Show loses the job or its session line after the stop.
- **Skip**: Only when the job leaves the working state before step 3, naming the state from `list`. Only when `bots cloud setup --check` does not exit 0 on this Mac, naming the missing part it prints.

### Failure Triage

1. Stop exits 1 with a session stop refusal. Run step 3 once more. Read `verbStop` in `backend/scripts/cloud-server.cjs` and `changeSession` in the same file.
2. List still reads working after the stop. Run stop once more and read the list again. Read `stateForSession` in `backend/lib/cloud.ts` for the stopped word.
3. Show after the stop fails with `no such job`. The record is gone. That loss belongs to removal. Read `verbStop` in `backend/scripts/cloud-server.cjs`. It loads the record and stops the session. It removes no record.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `cloud-work/stop-keeps-the-copy.md` | Canonical per-feature execution contract |
| [Cloud agent work](../../references/feature-catalog/features.md#cloud-agent-work) | Cloud agent work catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | The cloud parser and the bot-run refusal for every cloud form |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | `verbStop` prints the stopped line |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | `verbStop` ends the session and keeps the record and the copy |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | The stop contract and the stopped state |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Automated stop coverage |

---

## 5. SOURCE METADATA

- Group: Cloud Work
- Playbook ID: BOT-214
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `cloud-work/stop-keeps-the-copy.md`
