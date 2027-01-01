---
title: "BOT-234 -- Follow-up to a working job is refused"
description: "This scenario validates the follow-up refusal for `BOT-234`. It focuses on a tell to a working job being refused with no message sent to the server."
version: 1.0.3.0
---

# BOT-234 -- Follow-up to a working job is refused

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-234`.

---

## 1. OVERVIEW

`bots cloud tell` refuses a follow-up while the job session still works. The block starts a job and sends a follow-up at once. The tell exits 2 with the refusal line. The stand-in log proves no resume call reached the server. The job keeps working.

### Why This Matters

A follow-up must not cut into a session that is still working. The operator must answer that session in its own terminal instead.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-234` and confirm the expected signals without contradictory evidence.

- Objective: Prove a follow-up to a working job is refused and no message is sent.
- Real user request: `Send a follow-up to my server job.`
- Prompt: `Send a follow-up to my server job.`
- Expected execution process: Build the world. Start the job. Send the follow-up with tell. Read the refusal. Count the resume calls in the stand-in log. Read list. Remove the world.
- Expected signals: Tell exits 2 with the refusal line that names the job and points to open. The resume count is 0. List still shows the job working.
- Desired user-visible outcome: The operator sees the refusal and sees that nothing reached the session.
- Pass/fail: PASS if tell exits 2 with the refusal line and the resume count is 0. FAIL if tell exits 0 or a resume call stands in the log.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Send a follow-up to my server job.`

> **Stand-ins.** This block builds a throwaway world under a temp folder. It copies the stand-ins from `backend/tests/fixtures` onto PATH, points HOME at a world folder and sets the two cloud environment variables. No server, no network and no paid model take part. The block removes the world in its last step.

> **Proof that nothing was sent.** The stand-in claude writes one log line per call under the world server home. A follow-up that was sent would show up as a call with `--resume`. The block counts those calls after the refusal.

### Commands

Run from the repository root in bash. One block.

```bash
set -u
ROOT="$(pwd)"
W="$(mktemp -d)"
echo "world: $W"
FIX="$ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures"
mkdir -p "$W/mac" "$W/server" "$W/agents" "$W/bin" "$W/e2e" "$W/repo"
cp "$FIX/cloud-fake-ssh.cjs" "$W/e2e/ssh"
cp "$FIX/cloud-fake-docker.cjs" "$W/e2e/docker"
cp "$FIX/cloud-fake-claude.cjs" "$W/bin/claude"
chmod +x "$W/e2e/ssh" "$W/e2e/docker" "$W/bin/claude"
echo full > "$W/server/.claude-login"
cd "$W/repo"
git init -q .
git config user.name "Test Op"
git config user.email "test@example.com"
echo one > README.md
git add .
git commit -q -m one
cd "$ROOT"
export PATH="$W/e2e:$W/bin:$PATH"
export HOME="$W/mac"
export GIT_CONFIG_NOSYSTEM=1
export SKILLED_BOTS_CLOUD_AGENTS_ROOT="$W/agents"
export SKILLED_BOTS_CLOUD_HOME="$W/server"
BOTS="$ROOT/.skilled/bin/bots.cjs"
printf 'fake key\n' > "$W/key"
node "$BOTS" cloud setup --server operator@server.example --key "$W/key"
echo "exit=$?"
cd "$W/repo"
node "$BOTS" cloud start --name demo-job <<'TASK'
Reply with exactly the word ready.
TASK
echo "exit=$?"
node "$BOTS" cloud tell demo-job <<'MSG'
Please stop and report.
MSG
echo "exit=$?"
grep -c -- "--resume" "$W/server/.fake-claude/log.jsonl"
echo "exit=$?"
node "$BOTS" cloud list
echo "exit=$?"
cd "$ROOT"
rm -rf "$W"
echo "world removed"
```

### Expected

- Setup prints its ok lines and the OpenCode Go warning line, then `exit=0`.
- Start prints `started demo-job (<session id>). Run bots cloud list to follow it.` then `exit=0`.
- Tell prints `bots cloud: demo-job is working. Run bots cloud open demo-job to answer it there.` then `exit=2`.
- The resume count prints `0` then `exit=1`. The exit 1 means grep matched no line. It proves no follow-up reached the stand-in.
- List prints `demo-job working <time>` then `exit=0`.
- The last line prints `world removed`.

### Evidence

The full block output with every `exit=` line. The refusal line with exit 2. The count line with its exit 1. The list row.

### Pass / Fail

- **Pass**: Tell exits 2 with the refusal line. The resume count prints 0. List still shows the job working.
- **Fail**: Tell exits 0. The refusal line is absent. The resume count is over 0.
- **Skip**: Only when the lane or the shell cannot run bash or git, naming that blocker.

### Failure Triage

1. Tell exits 0 and prints a told line. The job was not seen as working. Read the live check in `verbTell` in `backend/lib/cloud.ts`. Check the session row the stand-in returns.
2. The refusal line names another state. The session row changed between start and tell. Read `displayState` in `backend/lib/cloud.ts`.
3. The resume count is over 0. A follow-up reached the server. Read the server `verbTell` in `backend/scripts/cloud-server.cjs`. It must refuse a live session too.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `cloud-work/follow-up-to-working-job-refused.md` | Canonical per-feature execution contract |
| [Cloud agent work](../../references/feature-catalog/features.md#cloud-agent-work) | Cloud agent work catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | `verbTell` refuses a live busy session before it calls the server |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | The server `verbTell` refuses a live session too and resumes only a free one |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-ssh.cjs` | The ssh stand-in the block puts on PATH |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-docker.cjs` | The docker stand-in the ssh stand-in calls |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-claude.cjs` | The claude stand-in that holds the sessions and writes the call log |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Automated tell coverage |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | The tell contract |

---

## 5. SOURCE METADATA

- Group: Cloud Work
- Playbook ID: BOT-234
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `cloud-work/follow-up-to-working-job-refused.md`
