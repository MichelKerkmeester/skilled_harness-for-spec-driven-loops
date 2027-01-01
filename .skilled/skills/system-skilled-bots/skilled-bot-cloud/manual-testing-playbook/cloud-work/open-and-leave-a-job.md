---
title: "BOT-213 -- Open and leave a job"
description: "This scenario validates `bots cloud open` for `BOT-213`. It focuses on a refusal with no terminal. It then focuses on the attached session on a terminal and the job still working after the operator leaves."
version: 1.0.4.0
---

# BOT-213 -- Open and leave a job

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-213`.

---

## 1. OVERVIEW

`bots cloud open` puts the job session on the operator terminal. It needs a terminal on standard input. It needs a terminal on standard output. It attaches the short session id over `ssh`. The session itself runs in the background on the server. Leaving the attach view sends no stop to the session. The job keeps its state after the operator leaves.

### Why This Matters

The operator answers a session question in the operator terminal. Looking at the session must not end the work it shows.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-213` and confirm the expected signals without contradictory evidence.

- Objective: Prove `open` refuses with no terminal. Prove `open` attaches on a real terminal. Prove the job still works after the operator leaves the attach view.
- Real user request: `Open my server job in my terminal.`
- Prompt: `Open my server job in my terminal.`
- Expected execution process: Start a job with a long sleep task. Read it in `list`. Run `open` with standard input from `/dev/null`. Run `open` again in the real terminal. Leave the attach view at once. Run `list` again. Remove the job.
- Expected signals: The no-terminal `open` exits 2 and prints `needs a terminal`. The real `open` puts the session on the terminal screen. The shell prompt returns after the operator leaves. `list` then prints `pb-open-job working`. Cleanup prints `removed pb-open-job.`
- Desired user-visible outcome: The operator sees the live session. The job keeps working after the operator leaves.
- Pass/fail: PASS if the refusal exits 2 and the list after leaving reads working. FAIL if leaving ends the job or the list reads stopped right after leaving.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Open my server job in my terminal.`

> **Real terminal only.** Run this block from a real interactive terminal in the repository root. The `open` step takes the terminal. It needs a terminal on standard input and on standard output. A piped or captured run records a SKIP with that blocker. Every cloud form refuses inside a bot run with `bots: child-write-refused: cloud runs no command inside a bot run` and exit 2.

> **Cost and server effect.** The start step costs plan usage and contacts your server over `ssh`. The `open` steps only read and attach. They send no task text. Leave the attach view soon after it stands. Do not type a stop for the session.

### Commands

Run from the repository root in bash in a real terminal. One block.

```bash
# 1. Start a job that works for a long time. This step costs plan usage.
node .skilled/bin/bots.cjs cloud start --name pb-open-job <<'TASK'
Run the shell command sleep 180 first.
Then reply with exactly the word done.
Do not edit files.
Do not commit anything.
TASK
echo "exit=$?"
node .skilled/bin/bots.cjs cloud list
echo "exit=$?"

# 2. Open with no terminal on standard input. This step must refuse.
node .skilled/bin/bots.cjs cloud open pb-open-job < /dev/null
echo "exit=$?"

# 3. Open in this terminal. The session stands on this screen.
# Leave the attach view with Ctrl+C at once. Return to the shell prompt.
# Do not run stop for this job in this step.
node .skilled/bin/bots.cjs cloud open pb-open-job
echo "open exit=$?"

# 4. Read the job after leaving. It must still work.
node .skilled/bin/bots.cjs cloud list
echo "exit=$?"

# 5. Clean up the job copy on the server.
node .skilled/bin/bots.cjs cloud remove pb-open-job
echo "exit=$?"
node .skilled/bin/bots.cjs cloud list
echo "exit=$?"
```

### Expected

- Start prints `started pb-open-job (<session id>). Run bots cloud list to follow it.` then `exit=0`. The first list row reads `pb-open-job working <time>`.
- Step 2 prints `bots cloud: bots cloud open pb-open-job needs a terminal. Run it in a terminal, or run bots cloud show pb-open-job to read the log.` on stderr then `exit=2`.
- Step 3 puts the live session on this terminal screen. The screen shows the work of `pb-open-job`. It waits there until the operator leaves.
- The operator leaves the attach view with Ctrl+C. The shell prompt returns. The block prints `open exit=0`.
- Step 4 prints `pb-open-job working <time>`. The row does not read `stopped`.
- Cleanup prints `removed pb-open-job.` then `exit=0`. The final list names no `pb-open-job` row.

### Evidence

The started line and the first list row. The no-terminal refusal with exit 2. The `open exit=0` line after leaving. The list row after leaving. The remove line and the final list.

### Pass / Fail

- **Pass**: Step 2 exits 2 with the `needs a terminal` line. Step 3 attaches on this terminal and ends with `open exit=0` after the operator leaves. Step 4 reads `pb-open-job working`. Cleanup removes the row.
- **Fail**: Step 2 attaches or exits 0. Step 3 exits nonzero with no attach screen. Step 4 reads `stopped` right after leaving.
- **Skip**: Only when no real interactive terminal stands on this Mac, naming that blocker. Only when the job leaves the working state before step 3, naming the state from `list`.

### Failure Triage

1. Step 3 exits 1 with `the session could not be opened`. Run `show` for the job and read its state line. Read `verbOpen` in `backend/lib/cloud.ts`.
2. Step 4 reads `stopped` right after leaving. The attach view ended the session or the server restarted. Read `verbOpen` in `backend/lib/cloud.ts`. It spawns `ssh` for the attach and sends no stop after it.
3. Step 3 also prints `needs a terminal`. Standard input or standard output is no terminal in this run. Run step 3 alone in a terminal window. Do not pipe it and do not capture it.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `cloud-work/open-and-leave-a-job.md` | Canonical per-feature execution contract |
| [Cloud agent work](../../references/feature-catalog/features.md#cloud-agent-work) | Cloud agent work catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | The cloud parser and the bot-run refusal for every cloud form |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | `verbOpen` refuses with no terminal and attaches over `ssh` |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | `verbSession` answers the short session id for the attach |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | The open contract and the asks state |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Automated terminal refusal and attach coverage |

---

## 5. SOURCE METADATA

- Group: Cloud Work
- Playbook ID: BOT-213
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `cloud-work/open-and-leave-a-job.md`
