---
title: "BOT-232 -- Throwaway list keeps listed files out of the loss naming"
description: "This scenario validates the throwaway list for `BOT-232`. It focuses on listed ignored files staying out of the loss naming when a job is removed."
version: 1.0.4.0
---

# BOT-232 -- Throwaway list keeps listed files out of the loss naming

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-232`.

---

## 1. OVERVIEW

A project that tracks `.bots-cloud-throwaway` at its root names the files a job copy may lose. The block ignores two state folders. The list names only one of them. Both folders gain a file in the server copy. `remove` then refuses and names only the unlisted folder. The listed folder is named zero times. The two folders differ only in the list entry, so the list is what keeps the listed files out of the naming.

### Why This Matters

State folders hold local caches. An operator must not be told that removing a job loses them when the project listed them as throwaway.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-232` and confirm the expected signals without contradictory evidence.

- Objective: Prove the throwaway list keeps listed ignored files out of the loss naming on remove.
- Real user request: `Remove that server job but do not count the state files my project lists as throwaway.`
- Prompt: `Remove that server job but do not count the state files my project lists as throwaway.`
- Expected execution process: Build the world with two ignored state folders and a list that names one. Start the job. Put one file in each folder in the server copy. Read the list from the base commit. Remove without a terminal. Read the refusal output. Count the namings of the listed folder. Remove the world.
- Expected signals: Remove exits 2. The refusal names only the unlisted folder. The count of the listed folder name is 0. The final line says nothing was removed.
- Desired user-visible outcome: The operator sees the unlisted loss named and the listed files left out of the naming.
- Pass/fail: PASS if remove exits 2, names only `.other-state/` and the count for `hook-state` is 0. FAIL if the listed folder is named or the unlisted folder is not named.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Remove that server job but do not count the state files my project lists as throwaway.`

> **Stand-ins.** This block builds a throwaway world under a temp folder. It copies the stand-ins from `backend/tests/fixtures` onto PATH, points HOME at a world folder and sets the two cloud environment variables. No server, no network and no paid model take part. The block removes the world in its last step.

> **Two folders, one list entry.** The world repo ignores `.hook-state/` and `.other-state/`. Its `.bots-cloud-throwaway` lists only `.hook-state/`. The block puts one file in each folder inside the server copy. The folders are equal in every way but the list entry.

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
printf '.hook-state/\n.other-state/\n' > .gitignore
printf '.hook-state/\n' > .bots-cloud-throwaway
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
cd "$W/agents/jobs/demo-job"
mkdir -p .hook-state .other-state
echo state > .hook-state/last.json
echo other > .other-state/note.txt
cd "$W/repo"
git show HEAD:.bots-cloud-throwaway
echo "exit=$?"
node "$BOTS" cloud remove demo-job < /dev/null > "$W/remove.out" 2>&1
echo "exit=$?"
cat "$W/remove.out"
grep -c "hook-state" "$W/remove.out"
echo "exit=$?"
cd "$ROOT"
rm -rf "$W"
echo "world removed"
```

### Expected

- Setup prints its ok lines and the OpenCode Go warning line, then `exit=0`.
- Start prints `started demo-job (<session id>). Run bots cloud list to follow it.` then `exit=0`.
- The list read prints `.hook-state/` then `exit=0`.
- Remove prints `exit=2`.
- The refusal output names the unlisted folder only. It prints a header line `removing demo-job would lose work this Mac does not have:` and one loss line `lost ignored folder .other-state/ (1 file)`. It ends with `bots cloud: nothing was removed. Run bots cloud remove demo-job --yes to remove it anyway.` The refusal names only `lost ignored folder .other-state/ (1 file)` and ends with `bots cloud: nothing was removed. Run bots cloud remove demo-job --yes to remove it anyway.`
- The count prints `0` then `exit=1`. The exit 1 means grep matched no line. It proves the listed folder was named zero times.
- The last line prints `world removed`.

### Evidence

The full block output with every `exit=` line. The refusal output in full. The count line with its exit 1.

### Pass / Fail

- **Pass**: Remove exits 2. The refusal names `.other-state/` and never names `.hook-state/`. The count prints 0.
- **Fail**: Remove exits 0. The refusal names `.hook-state/`. The refusal does not name `.other-state/`.
- **Skip**: Only when the lane or the shell cannot run bash or git, naming that blocker.

### Failure Triage

1. Remove exits 0 and prints `removed demo-job.` The loss check saw no loss. Check that the files stand in the server copy under `$W/agents/jobs/demo-job`. Read `verbRemove` in `backend/lib/cloud.ts`.
2. The refusal names `.hook-state/` too. The list did not reach the filter. Read `withoutThrowaway` in `backend/scripts/cloud-server.cjs`. Check that `.bots-cloud-throwaway` stands in the base commit.
3. The refusal names no folder at all. The ignored files were not seen. Read the loss naming in `verbRemove` in `backend/lib/cloud.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `cloud-work/throwaway-list-keeps-files-out.md` | Canonical per-feature execution contract |
| [Throwaway list](../../references/feature-catalog/features.md#throwaway-list) | Throwaway list catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | `withoutThrowaway` reads the list from the base commit and filters the ignored entries |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | `verbRemove` names the losses and refuses without a terminal |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-ssh.cjs` | The ssh stand-in the block puts on PATH |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-docker.cjs` | The docker stand-in the ssh stand-in calls |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-claude.cjs` | The claude stand-in that holds the sessions |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Automated throwaway coverage |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | The throwaway file contract |

---

## 5. SOURCE METADATA

- Group: Cloud Work
- Playbook ID: BOT-232
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `cloud-work/throwaway-list-keeps-files-out.md`
