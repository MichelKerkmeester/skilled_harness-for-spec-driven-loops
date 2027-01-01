---
title: "BOT-231 -- Setup script runs on start and a failed one is named"
description: "This scenario validates the project setup script for `BOT-231`. It focuses on a passing setup that runs on start and a failed setup that is named without stopping the job."
version: 1.0.3.0
---

# BOT-231 -- Setup script runs on start and a failed one is named

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-231`.

---

## 1. OVERVIEW

A project that tracks `.bots-cloud-setup.sh` at its root gets it run in each new job copy, before the session. The block proves a passing setup by its marker file and its made-files record. It then commits a failing script and starts a second job. The failed setup prints a note on start, shows `(setup failed)` in list and prints its last log lines in show. The job still starts.

### Why This Matters

Packages and extensions can be missing when the setup fails. The operator must see that named state without the job stopping silently.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-231` and confirm the expected signals without contradictory evidence.

- Objective: Prove the setup script runs on start. Prove a failed setup is named by start, list and show and does not stop the job.
- Real user request: `Set up my project on the server when the job starts and tell me if the setup fails.`
- Prompt: `Set up my project on the server when the job starts and tell me if the setup fails.`
- Expected execution process: Build the world with a passing setup script. Start the first job. Read its marker and its made-files record. Commit a failing script. Start the second job. Read list and show for the second job. Remove both jobs. Remove the world.
- Expected signals: The first start prints no setup note and its marker file stands in the copy. The second start prints the setup note before the started line and still exits 0. List shows the second job with `(setup failed)`. Show prints `reason setup failed` and the last lines of the setup. Both removes exit 0.
- Desired user-visible outcome: The operator sees the setup run and sees a failed setup named while the job still runs.
- Pass/fail: PASS if the marker stands after the first start and the second start exits 0 with the note and the failed setup named in list and show. FAIL if the note is absent or the second job does not start.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Set up my project on the server when the job starts and tell me if the setup fails.`

> **Stand-ins.** This block builds a throwaway world under a temp folder. It copies the stand-ins from `backend/tests/fixtures` onto PATH, points HOME at a world folder and sets the two cloud environment variables. No server, no network and no paid model take part. The block removes the world in its last step.

> **World repo.** The world repo tracks `.bots-cloud-setup.sh` and a `.gitignore` that ignores `setup-state/`. The passing script writes its marker into that ignored folder, so the copy stays clean. The second commit replaces the script with one that exits 1.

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
printf 'setup-state/\n' > .gitignore
printf '#!/bin/bash\nmkdir -p setup-state\necho ok > setup-state/ran.txt\n' > .bots-cloud-setup.sh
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
node "$BOTS" cloud start --name job-ok <<'TASK'
Reply with exactly the word ready.
TASK
echo "exit=$?"
test -f "$W/agents/jobs/job-ok/setup-state/ran.txt" && echo "setup marker: present"
test -f "$W/agents/records/job-ok.setup-made.txt" && echo "setup-made record: present"
node "$BOTS" cloud list
echo "exit=$?"
printf '#!/bin/bash\necho setup boom >&2\nexit 1\n' > .bots-cloud-setup.sh
git add .bots-cloud-setup.sh
git commit -q -m two
node "$BOTS" cloud start --name job-fail <<'TASK'
Reply with exactly the word ready.
TASK
echo "exit=$?"
node "$BOTS" cloud list
echo "exit=$?"
node "$BOTS" cloud show job-fail
echo "exit=$?"
node "$BOTS" cloud remove job-ok < /dev/null
echo "exit=$?"
node "$BOTS" cloud remove job-fail < /dev/null
echo "exit=$?"
cd "$ROOT"
rm -rf "$W"
echo "world removed"
```

### Expected

- Setup prints its ok lines and the OpenCode Go warning, then `exit=0`.
- The first start prints `started job-ok (<session id>). Run bots cloud list to follow it.` then `exit=0`. No setup note stands before it.
- The marker check prints `setup marker: present`. The record check prints `setup-made record: present`.
- The first list prints `job-ok working <time>` then `exit=0`.
- The second start prints `note: the setup of the copy failed, so packages or extensions can be missing. Run bots cloud show job-fail to read why.` and then `started job-fail (<session id>). Run bots cloud list to follow it.` then `exit=0`.
- The second list prints `job-ok working <time>` and `job-fail working <time> (setup failed)` then `exit=0`.
- Show for job-fail prints `job-fail working`, `started <time>`, `base <commit id>`, `session <session id>`, `task Reply with exactly the word ready.`, `reason setup failed`, `last lines of the setup:` with `setup boom`, then the commits, uncommitted files and last answers blocks, then `exit=0`.
- The first remove prints `removed job-ok.` then `exit=0`. The ignored file the setup made is not named as a loss.
- The second remove prints `removed job-fail.` then `exit=0`.
- The last line prints `world removed`.

### Evidence

The full block output with every `exit=` line. The marker and record lines. Both started lines with the note before the second. Both list outputs. The show block for job-fail. Both remove lines.

### Pass / Fail

- **Pass**: The marker and the record stand after the first start. The second start exits 0 with the note before the started line. List shows `(setup failed)`. Show prints `reason setup failed` and `setup boom`. Both removes exit 0.
- **Fail**: The note is absent. The second start exits nonzero. List or show do not name the failed setup. A remove names the setup-made file as a loss.
- **Skip**: Only when the lane or the shell cannot run bash or git, naming that blocker.

### Failure Triage

1. The marker is absent after the first start. The script did not run in the copy. Read `runSetup` in `backend/scripts/cloud-server.cjs`. Check that `.bots-cloud-setup.sh` stands at the root of the committed state.
2. The second start prints no note. The script exit code did not reach the record. Read `runSetup` and the `setup` field of the record in `backend/scripts/cloud-server.cjs`.
3. List shows no `(setup failed)`. Read `recordReason` in `backend/lib/cloud.ts`.
4. Show prints no setup tail. Read `setupTail` in `backend/scripts/cloud-server.cjs`. The log file stands beside the job record.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `cloud-work/setup-script-runs-on-start.md` | Canonical per-feature execution contract |
| [Project setup script](../../references/feature-catalog/features.md#project-setup-script) | Project setup script catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | `runSetup` runs the file, keeps the log and records what it made |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | `pushAndStart` prints the note, `verbList` and `verbShow` name the failed setup |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-ssh.cjs` | The ssh stand-in the block puts on PATH |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-docker.cjs` | The docker stand-in the ssh stand-in calls |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-claude.cjs` | The claude stand-in that holds the sessions |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Automated setup coverage |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | The setup file contract |

---

## 5. SOURCE METADATA

- Group: Cloud Work
- Playbook ID: BOT-231
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `cloud-work/setup-script-runs-on-start.md`
