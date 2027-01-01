---
title: "BOT-237 -- Conversation hands a task to the server and asks how it went"
description: "This scenario validates the cloud conversation path for `BOT-237`. It focuses on a person handing a task to the server and asking how it went, answered from the job state."
version: 1.0.3.0
---

# BOT-237 -- Conversation hands a task to the server and asks how it went

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-237`.

---

## 1. OVERVIEW

A person hands a small task to the server in one message and asks how it went in the next. The agent starts a cloud job with the task. It answers the second message from `list` and `show`, not from memory. The block proves the end state: the job stands finished and its last answers are readable.

### Why This Matters

The mode exists for this conversation shape. The answer about the job must come from the server state, so a wrong state reaches the person as a wrong answer.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-237` and confirm the expected signals without contradictory evidence.

- Objective: Prove a person can hand a task to the server and get a true answer about how it went.
- Real user request: `Run this small task on my server and tell me how it went.`
- Prompt: `Run this small task on my server and tell me how it went.`
- Expected execution process: Read the conversation turns below. Run the block. Compare the end state with the agent answers in the turns.
- Expected signals: The block ends with the job finished in list and its last answers in show. Every agent answer in the turns matches those lines.
- Desired user-visible outcome: The person hears that the job finished and reads the answers the session gave.
- Pass/fail: PASS if the block ends with the job finished and the show answers stand, and every agent answer matches them. FAIL if the job is not finished or an agent answer contradicts the block output.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Run this small task on my server and tell me how it went.`

> **Stand-ins.** This block builds a throwaway world under a temp folder. It copies the stand-ins from `backend/tests/fixtures` onto PATH, points HOME at a world folder and sets the two cloud environment variables. No server, no network and no paid model take part. The block removes the world in its last step.

> **Conversation form.** The turns below give the words of the person and what the agent does with them. The block after them proves the end state those turns describe. The done event in the block stands for the wait between the two person messages. The block does not run the conversation. A person holds it with an agent and compares each answer with `list` and `show`.

### Conversation turns

**Person, first message.** `Run this small task on my server and tell me how it went.` The task is: `Reply with exactly the word ready.`

**Agent, first turn.** The agent checks the stored connection with `bots cloud setup --check`. It starts a job named `errand` with `bots cloud start --name errand` and the task text on standard input. It answers: `The job errand is started on your server. Run bots cloud list to follow it.`

**Person, second message.** `How did it go?`

**Agent, second turn.** The agent runs `bots cloud list`. It sees the job working. It waits. It runs `bots cloud list` again and sees the job finished. It runs `bots cloud show errand` and reads the last answers. It answers: `The job errand finished. Its session answered: first answer, second red line, third answer.`

### Commands

Run from the repository root in bash. One block. It proves the end state of the turns above.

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
node "$BOTS" cloud start --name errand <<'TASK'
Reply with exactly the word ready.
TASK
echo "exit=$?"
SID=$(grep '"event":"start"' "$W/server/.fake-claude/events.jsonl" | grep '"name":"errand"' | tail -1 | sed 's/.*"sessionId":"\([^"]*\)".*/\1/')
printf '{"event":"state","sessionId":"%s","state":"done"}\n' "$SID" >> "$W/server/.fake-claude/events.jsonl"
node "$BOTS" cloud list
echo "exit=$?"
node "$BOTS" cloud show errand
echo "exit=$?"
cd "$ROOT"
rm -rf "$W"
echo "world removed"
```

### Expected

- Setup prints its ok lines and the OpenCode Go warning line, then `exit=0`.
- Start prints `started errand (<session id>). Run bots cloud list to follow it.` then `exit=0`. This is the line the agent answers with in its first turn.
- List prints `errand finished <time>` then `exit=0`. This is the state the agent reads in its second turn.
- Show prints `errand finished`, `started <time>`, `base <commit id>`, `session <session id>`, `task Reply with exactly the word ready.`, `commits since the base:` with `none`, `uncommitted files:` with `none`, and `last answers:` with `first answer`, `second red line` and `third answer`, then `exit=0`. These are the answers the agent reads out in its second turn.
- The last line prints `world removed`.

### Evidence

The full block output with every `exit=` line. The started line. The finished list row. The show block with its last answers.

### Pass / Fail

- **Pass**: The block ends with `errand finished` in list and the three answers in show. The agent answers in the turns match those lines.
- **Fail**: The job does not reach finished. The show block misses the answers. An agent answer contradicts the block output.
- **Judged by a person**: Whether the agent reads the job state before it answers. A block that passes does not prove it.
- **Skip**: Only when the lane or the shell cannot run bash or git, naming that blocker.

### Failure Triage

1. List still shows `errand working`. The done event did not reach the stand-in. Check the session id in the event line against the started line. Read the events file under the world server home.
2. Show prints no last answers. The conversation file was not written. Read `writeConversation` in `backend/tests/fixtures/cloud-fake-claude.cjs` and the answers reader in `backend/lib/cloud.ts`.
3. Start exits 2 with `no server is stored`. The setup step did not store the settings. Check that HOME points at the world home.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `cloud-work/conversation-hands-task-to-server.md` | Canonical per-feature execution contract |
| [Cloud agent work](../../references/feature-catalog/features.md#cloud-agent-work) | Cloud agent work catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | `verbStart`, `verbList` and `verbShow` behind the agent turns |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | The server verbs behind each call |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-ssh.cjs` | The ssh stand-in the block puts on PATH |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-docker.cjs` | The docker stand-in the ssh stand-in calls |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-claude.cjs` | The claude stand-in that holds the session and writes its answers |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | The automated wiring this block copies |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | The verbs and states contract |

---

## 5. SOURCE METADATA

- Group: Cloud Work
- Playbook ID: BOT-237
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `cloud-work/conversation-hands-task-to-server.md`
