---
title: "BOT-211 -- Start and follow a job"
description: "This scenario validates `bots cloud start` with `list` and `show` for `BOT-211`. It focuses on a small harmless task for `pb-follow-job` reaching the finished state."
version: 1.0.4.0
---

# BOT-211 -- Start and follow a job

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-211`.

---

## 1. OVERVIEW

`bots cloud start` sends the current commit of this checkout to the server. It starts one session in the job copy on the server. The task rides on standard input. `list` prints one row per job with one state word. `show` prints one job with its state. It prints its start time. It prints its base commit. It prints its session id. It prints commits and uncommitted files and last answers.

### Why This Matters

An operator must follow server work from this Mac. The operator reads the state and the answer without opening the session.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-211` and confirm the expected signals without contradictory evidence.

- Objective: Prove `start` prints the started line. Prove `list` follows the job to finished. Prove `show` prints the session and the last answer.
- Real user request: `Run this small task on my server and show me the job.`
- Prompt: `Run this small task on my server and show me the job.`
- Expected execution process: Start the named job from a heredoc. Poll `list` until the job reads finished. Run `show` for the job. Remove the job. Run `list` again.
- Expected signals: `start` prints `started pb-follow-job (<session id>). Run bots cloud list to follow it.` with exit 0. `list` reaches `pb-follow-job finished`. `show` prints `pb-follow-job finished`. It prints a `session` line. It prints the task line. Its `last answers:` block contains `ready`. Cleanup prints `removed pb-follow-job.`
- Desired user-visible outcome: The operator starts the job on the server. The operator reads the finished state and the answer on this Mac.
- Pass/fail: PASS if `start` and `show` exit 0 and `list` reaches finished and cleanup removes the row. FAIL if the job reads failed or `show` lacks the session line or the answer.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Run this small task on my server and show me the job.`

> **Plain terminal.** Run every `bots cloud` command from a plain terminal in the repository root. Every cloud form refuses inside a bot run with `bots: child-write-refused: cloud runs no command inside a bot run` and exit 2.

> **Cost and server effect.** The start step sends the current commit of this checkout to your server. It starts a real session there. The start costs plan usage. Task text goes over `ssh` on standard input. It never goes as a shell argument. Uncommitted files of this checkout stay here.

### Commands

Run from the repository root in bash. One block.

```bash
# 1. Start. This step costs plan usage and contacts the server.
node .skilled/bin/bots.cjs cloud start --name pb-follow-job <<'TASK'
Reply with exactly the word ready.
Do not edit files.
Do not commit anything.
TASK
echo "exit=$?"

# 2. Follow the job. Each list call contacts the server.
for _ in $(seq 1 30)
do
  OUT="$(node .skilled/bin/bots.cjs cloud list)"
  echo "$OUT"
  if echo "$OUT" | grep -q "pb-follow-job finished"
  then
    break
  fi
  sleep 10
done

# 3. Read the finished job.
node .skilled/bin/bots.cjs cloud show pb-follow-job
echo "exit=$?"

# 4. Clean up the job copy on the server.
node .skilled/bin/bots.cjs cloud remove pb-follow-job
echo "exit=$?"
node .skilled/bin/bots.cjs cloud list
echo "exit=$?"
```

### Expected

- Start prints `started pb-follow-job (<session id>). Run bots cloud list to follow it.` then `exit=0`.
- A dirty checkout prints one note before the started line. The note reads `note: this checkout has uncommitted changes. They do not go along. The job starts at <first 12 chars of HEAD>.` The note is not a failure.
- The first list rows read `pb-follow-job starting <time>` or `pb-follow-job working <time>`. The time reads `<YYYY-MM-DD> <HH:MM>`. A later row reads `pb-follow-job finished <time>`.
- `show` prints `pb-follow-job finished`. Then it prints `started <time>`. Then it prints `base <commit id>`. Then it prints `session <session id>`. Then it prints `task Reply with exactly the word ready.`
- `show` prints `commits since the base:` with `none` under it. It prints `uncommitted files:` with `none` under it. It prints `last answers:` with `ready` in that block.
- Cleanup prints `removed pb-follow-job.` then `exit=0`. The final list names no `pb-follow-job` row.

### Evidence

The started line with its exit. Every list row from the poll. The full `show` block with its exit. The remove line and the final list.

### Pass / Fail

- **Pass**: Start exits 0 with the started line. List reaches finished. Show prints the session line. Show prints the task line. The last answers block contains `ready`. Remove prints its line. The final list has no row for the job.
- **Fail**: Start exits nonzero. The job reads failed. Show lacks the session line. The last answers block lacks `ready`. Cleanup leaves the row standing.
- **Skip**: Only when `bots cloud setup --check` does not exit 0 on this Mac, naming the missing part it prints. Only when the job reads `asks`, naming that state. An answer must come from the operator in the operator terminal.

### Failure Triage

1. List reads `failed` with `(start did not finish)` in the row. Run `show` and read its `reason` line. Read `displayState` in `backend/lib/cloud.ts`.
2. Start prints a `bots cloud:` refusal with no settings. Store the server first with `bots cloud setup --server user@host`. Read `requireSettings` in `backend/lib/cloud.ts`.
3. Show prints `last answers:` with `none`. Run `list` until finished stands. Run `show` once more. Read `conversationAnswers` in `backend/scripts/cloud-server.cjs`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `cloud-work/start-and-follow-a-job.md` | Canonical per-feature execution contract |
| [Cloud agent work](../../references/feature-catalog/features.md#cloud-agent-work) | Cloud agent work catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | The cloud parser and the bot-run refusal for every cloud form |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | `verbStart` and `verbList` and `verbShow` |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | `verbListdata` and `verbShowdata` read the job on the server |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | The start and list and show contract |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Automated start and list and show coverage |

---

## 5. SOURCE METADATA

- Group: Cloud Work
- Playbook ID: BOT-211
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `cloud-work/start-and-follow-a-job.md`
