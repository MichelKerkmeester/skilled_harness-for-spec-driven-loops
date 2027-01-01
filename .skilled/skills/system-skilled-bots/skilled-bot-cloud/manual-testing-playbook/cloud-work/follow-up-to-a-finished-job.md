---
title: "BOT-212 -- Follow-up to a finished job"
description: "This scenario validates `bots cloud tell` for `BOT-212`. It focuses on a refusal while the job works. It then focuses on a follow-up to the finished job on the same session."
version: 1.0.4.0
---

# BOT-212 -- Follow-up to a finished job

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-212`.

---

## 1. OVERVIEW

`bots cloud tell` sends follow-up text to a finished job. It resumes the same full session id. It sends no flag with the resume. A job with a live process that works or asks refuses the tell. The refusal exits 2. It names `bots cloud open <job>` for the operator terminal.

### Why This Matters

A follow-up must continue the conversation the job already holds. A busy job must be answered in its terminal. It must not take a second message past its work.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-212` and confirm the expected signals without contradictory evidence.

- Objective: Prove `tell` refuses while the job works. Prove `tell` to the finished job continues the same session id.
- Real user request: `Send a follow-up to my server job.`
- Prompt: `Send a follow-up to my server job.`
- Expected execution process: Start a job with a short sleep task. Send a follow-up at once. Poll `list` until finished. Run `show` and read its session line. Send the follow-up again. Poll `list` until finished. Run `show` again. Remove the job.
- Expected signals: The first tell exits 2 and names `bots cloud open pb-tell-job`. The second tell prints `told pb-tell-job (<session id>).` with exit 0. The told session id matches the `session` line from `show` before the second tell. The last `show` prints the same session id. Its last answers block contains `again`.
- Desired user-visible outcome: The follow-up lands in the same conversation. The busy job refuses the early follow-up.
- Pass/fail: PASS if the first tell refuses with exit 2 and the second tell exits 0 on the same session id. FAIL if the first tell sends or the second tell names a new session id.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Send a follow-up to my server job.`

> **Plain terminal.** Run every `bots cloud` command from a plain terminal in the repository root. Every cloud form refuses inside a bot run with `bots: child-write-refused: cloud runs no command inside a bot run` and exit 2.

> **Cost and server effect.** The start step costs plan usage. The accepted tell costs plan usage again. The refused tell sends no follow-up. Both steps contact your server over `ssh`. Message text goes on standard input. It never goes as a shell argument.

### Commands

Run from the repository root in bash. One block.

```bash
# 1. Start a job that works for a short time. This step costs plan usage.
node .skilled/bin/bots.cjs cloud start --name pb-tell-job <<'TASK'
Run the shell command sleep 30 first.
Then reply with exactly the word ready.
Do not edit files.
Do not commit anything.
TASK
echo "exit=$?"

# 2. Tell while the job works. This tell must refuse before it sends.
node .skilled/bin/bots.cjs cloud tell pb-tell-job <<'MSG'
Reply with exactly the word again.
Do not edit files.
MSG
echo "exit=$?"

# 3. Wait for the finished state. Each list call contacts the server.
for _ in $(seq 1 30)
do
  OUT="$(node .skilled/bin/bots.cjs cloud list)"
  echo "$OUT"
  if echo "$OUT" | grep -q "pb-tell-job finished"
  then
    break
  fi
  sleep 10
done

# 4. Read the session id of the finished job.
node .skilled/bin/bots.cjs cloud show pb-tell-job
echo "exit=$?"

# 5. Tell the finished job. This step costs plan usage again.
node .skilled/bin/bots.cjs cloud tell pb-tell-job <<'MSG'
Reply with exactly the word again.
Do not edit files.
MSG
echo "exit=$?"

# 6. Wait for finished again. Each list call contacts the server.
for _ in $(seq 1 30)
do
  OUT="$(node .skilled/bin/bots.cjs cloud list)"
  echo "$OUT"
  if echo "$OUT" | grep -q "pb-tell-job finished"
  then
    break
  fi
  sleep 10
done

# 7. Read the job again. Clean up the job copy on the server.
node .skilled/bin/bots.cjs cloud show pb-tell-job
echo "exit=$?"
node .skilled/bin/bots.cjs cloud remove pb-tell-job
echo "exit=$?"
node .skilled/bin/bots.cjs cloud list
echo "exit=$?"
```

### Expected

- Start prints `started pb-tell-job (<session id>). Run bots cloud list to follow it.` then `exit=0`.
- The first tell prints `bots cloud: pb-tell-job is working. Run bots cloud open pb-tell-job to answer it there.` on stderr then `exit=2`. No `told` line stands for that tell.
- The poll rows end at `pb-tell-job finished <time>`.
- The first `show` prints `session <session id>`. Keep that id in view for the next step.
- The second tell prints `told pb-tell-job (<same session id>).` then `exit=0`. The id matches the `session` line from the first `show`.
- The last `show` prints the same `session <session id>` line. Its `last answers:` block contains `again`.
- Cleanup prints `removed pb-tell-job.` then `exit=0`. The final list names no `pb-tell-job` row.

### Evidence

The started line. The refused tell with exit 2. The poll rows. Both `show` blocks with their session lines. The `told` line with its exit. The remove line and the final list.

### Pass / Fail

- **Pass**: The first tell exits 2 and names `bots cloud open pb-tell-job` with no `told` line. The second tell exits 0. Its session id matches the first `show`. The last `show` prints that id and `again` in its last answers block. Cleanup removes the row.
- **Fail**: The first tell sends a follow-up. The second tell exits nonzero. The told id differs from the `show` session id. The last answers block lacks `again`.
- **Skip**: Only when the job reads `asks` at the first poll and stays there, naming that state. Only when `bots cloud setup --check` does not exit 0 on this Mac, naming the missing part it prints.

### Failure Triage

1. The first tell prints a `told` line. The job had finished before the tell ran. Start the task again with `sleep 180` as the first line. Run the block again.
2. The refusal reads `bots cloud: job pb-tell-job is still working. Run bots cloud open pb-tell-job to answer it there.` That line comes from the server guard. It carries the same pass meaning as the Mac line in Expected.
3. The accepted tell exits 1 and names a wait. Read `verbTell` in `backend/scripts/cloud-server.cjs`. Its `needs` text names what the session waits for.
4. The told id differs from the `show` session id. A copy started in place of the session. Read `lookupResumedSession` in `backend/scripts/cloud-server.cjs`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `cloud-work/follow-up-to-a-finished-job.md` | Canonical per-feature execution contract |
| [Cloud agent work](../../references/feature-catalog/features.md#cloud-agent-work) | Cloud agent work catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | The cloud parser and the bot-run refusal for every cloud form |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | `verbTell` refuses a live working job and names `open` |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | `verbTell` resumes the same full session id with no flag |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | The tell contract and the job states |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Automated refusal and resume coverage |

---

## 5. SOURCE METADATA

- Group: Cloud Work
- Playbook ID: BOT-212
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `cloud-work/follow-up-to-a-finished-job.md`
