---
title: "BOT-236 -- Cloud verb inside a bot run is refused"
description: "This scenario validates the bot run refusal for `BOT-236`. It focuses on every cloud verb being refused inside a bot run before the parser reads it."
version: 1.0.3.0
---

# BOT-236 -- Cloud verb inside a bot run is refused

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-236`.

---

## 1. OVERVIEW

Every `bots cloud` form refuses inside a bot run. The refusal stands before the parser, so even a made-up verb gets it. The block sets the bot run markers one command at a time. Each cloud call prints the same refusal line and exits 2. The same call without the markers works.

### Why This Matters

A bot run must not reach the operator server through the cloud verbs. The refusal covers every verb, not a list of them.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-236` and confirm the expected signals without contradictory evidence.

- Objective: Prove every cloud verb is refused inside a bot run and works outside one.
- Real user request: `List my server jobs with bots cloud list.`
- Prompt: `List my server jobs with bots cloud list.`
- Expected execution process: Build the world. Store the connection. Start a job. Run three cloud calls with a bot run marker each. Run the same list call without the markers. Remove the world.
- Expected signals: Each marked call prints `bots: child-write-refused: cloud runs no command inside a bot run` and exits 2. The unmarked list prints the job row and exits 0.
- Desired user-visible outcome: The operator sees the same refusal for every cloud form inside a bot run and the normal answer outside one.
- Pass/fail: PASS if all three marked calls exit 2 with the refusal line and the unmarked call exits 0. FAIL if a marked call exits 0 or prints another line.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `List my server jobs with bots cloud list.`

> **Stand-ins.** This block builds a throwaway world under a temp folder. It copies the stand-ins from `backend/tests/fixtures` onto PATH, points HOME at a world folder and sets the two cloud environment variables. No server, no network and no paid model take part. The block removes the world in its last step.

> **Bot run markers.** A bot run shows itself through the environment. `AI_SESSION_CHILD=1` marks an AI session child. `SKILLED_BOT_RUN_ID` marks a bot run id. The block sets each marker on one command only. The last call clears both markers with `env -u` and works.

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
AI_SESSION_CHILD=1 node "$BOTS" cloud list
echo "exit=$?"
SKILLED_BOT_RUN_ID=run-1 node "$BOTS" cloud setup --check
echo "exit=$?"
AI_SESSION_CHILD=1 node "$BOTS" cloud bogus --weird
echo "exit=$?"
env -u AI_SESSION_CHILD -u SKILLED_BOT_RUN_ID node "$BOTS" cloud list
echo "exit=$?"
cd "$ROOT"
rm -rf "$W"
echo "world removed"
```

### Expected

- Setup prints its ok lines and the OpenCode Go warning line, then `exit=0`.
- Start prints `started demo-job (<session id>). Run bots cloud list to follow it.` then `exit=0`.
- The first marked call prints `bots: child-write-refused: cloud runs no command inside a bot run` then `exit=2`.
- The second marked call prints the same refusal line then `exit=2`.
- The third marked call prints the same refusal line then `exit=2`. The made-up verb gets the same refusal, because the refusal stands before the parser.
- The unmarked call prints `demo-job working <time>` then `exit=0`.
- The last line prints `world removed`.

### Evidence

The full block output with every `exit=` line. The three refusal lines with exit 2. The unmarked list row with exit 0.

### Pass / Fail

- **Pass**: All three marked calls exit 2 with the same refusal line. The unmarked call exits 0 with the job row.
- **Fail**: A marked call exits 0. A marked call prints another line. The unmarked call exits nonzero.
- **Skip**: Only when the lane or the shell cannot run bash or git, naming that blocker.

### Failure Triage

1. A marked call exits 0. The marker did not reach the check. Read `isBotChild` and `cloudBarRefusal` in `.skilled/bin/bots.cjs`. Check the marker names against that code.
2. A marked call prints a parser error instead of the refusal. The refusal moved after the parser. Read the bar position in `.skilled/bin/bots.cjs`. It must stand before the parse.
3. The unmarked call exits 2 with `no server is stored`. The setup step did not store the settings. Check that HOME points at the world home.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `cloud-work/cloud-verb-inside-bot-run.md` | Canonical per-feature execution contract |
| [Cloud verbs refused in a bot run](../../references/feature-catalog/features.md#cloud-verbs-refused-in-a-bot-run) | Cloud verbs refused in a bot run catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | `isBotChild` reads the markers and `cloudBarRefusal` prints the refusal before the parser |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | The cloud verbs that never run inside a bot run |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-ssh.cjs` | The ssh stand-in the block puts on PATH |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-docker.cjs` | The docker stand-in the ssh stand-in calls |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-claude.cjs` | The claude stand-in that holds the sessions |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Automated wiring the block copies |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | The verbs contract |

---

## 5. SOURCE METADATA

- Group: Cloud Work
- Playbook ID: BOT-236
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `cloud-work/cloud-verb-inside-bot-run.md`
