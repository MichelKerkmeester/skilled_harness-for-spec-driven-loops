---
title: "BOT-230 -- Whole job path on the stand-ins"
description: "This scenario validates the whole cloud job path for `BOT-230`. It focuses on setup, start, list, show, fetch and remove on the stand-ins."
version: 1.0.3.0
---

# BOT-230 -- Whole job path on the stand-ins

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-230`.

---

## 1. OVERVIEW

`bots cloud` on the stand-ins runs the whole job path without a server. `setup` stores the connection in the world home. `start` sends the one commit of the world repo and starts a stand-in session. `list` follows the job to finished. `show` reads the job. A commit in the server copy gives `fetch` something to bring back under `refs/cloud/<job>`. `remove` then deletes the copy, because this Mac holds the commits.

### Why This Matters

The whole path is the spine of the mode. A free run of it catches a break in any verb before a run on the real server.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-230` and confirm the expected signals without contradictory evidence.

- Objective: Prove setup, start, list, show, fetch and remove work end to end on the stand-ins.
- Real user request: `Run this small task on my server and take the job from start to remove.`
- Prompt: `Run this small task on my server and take the job from start to remove.`
- Expected execution process: Build the world. Store the connection. Start the job. Mark the stand-in session done. Read list and show. Commit in the server copy. Fetch. Read the ref. Remove. Read list again. Remove the world.
- Expected signals: Setup prints its ok lines and exits 0. Start prints the started line and exits 0. List reads `demo-job finished <time>`. Show prints the state, the session line and the last answers. Fetch prints the fetched line and exits 0. The ref read prints the tip commit. Remove prints `removed demo-job.` and exits 0. The final list prints the no jobs line.
- Desired user-visible outcome: The operator sees one job go from start to remove, with its commits fetched in between.
- Pass/fail: PASS if every command exits as Expected and the ref stands after fetch and the final list names no job. FAIL if any exit differs or the ref is missing after fetch.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Run this small task on my server and take the job from start to remove.`

> **Stand-ins.** This block builds a throwaway world under a temp folder. It copies the stand-ins from `backend/tests/fixtures` onto PATH, points HOME at a world folder and sets the two cloud environment variables. No server, no network and no paid model take part. The block removes the world in its last step.

> **Stand-in state.** The stand-in claude keeps its sessions in a file under the world server home. The block appends a done event to that file, the same way the automated tests drive the stand-in in `backend/tests/cloud.vitest.ts`. Every cloud command runs from inside the world repo, because the checkout root is the current folder.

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
SID=$(grep '"event":"start"' "$W/server/.fake-claude/events.jsonl" | grep '"name":"demo-job"' | tail -1 | sed 's/.*"sessionId":"\([^"]*\)".*/\1/')
echo "session: $SID"
printf '{"event":"state","sessionId":"%s","state":"done"}\n' "$SID" >> "$W/server/.fake-claude/events.jsonl"
node "$BOTS" cloud list
echo "exit=$?"
node "$BOTS" cloud show demo-job
echo "exit=$?"
cd "$W/agents/jobs/demo-job"
echo work > new.txt
git add new.txt
git commit -q -m "server work"
echo "exit=$?"
cd "$W/repo"
node "$BOTS" cloud fetch demo-job
echo "exit=$?"
git rev-parse refs/cloud/demo-job
echo "exit=$?"
node "$BOTS" cloud remove demo-job < /dev/null
echo "exit=$?"
node "$BOTS" cloud list
echo "exit=$?"
cd "$ROOT"
rm -rf "$W"
echo "world removed"
```

### Expected

- Setup prints `ok settings: operator@server.example`, `ok connection: operator@server.example`, `ok vault: open`, `ok container: agents is running`, `ok Claude login: present` and the OpenCode Go warning line, then `exit=0`.
- Start prints `started demo-job (<session id>). Run bots cloud list to follow it.` then `exit=0`.
- The session line prints `session: <session id>` with the same id as the started line.
- List prints `demo-job finished <time>` then `exit=0`.
- Show prints `demo-job finished`, `started <time>`, `base <commit id>`, `session <session id>`, `task Reply with exactly the word ready.`, `commits since the base:` with `none`, `uncommitted files:` with `none`, and `last answers:` with `first answer`, `second red line` and `third answer`, then `exit=0`.
- The commit in the server copy prints `exit=0`.
- Fetch prints `fetched demo-job to refs/cloud/demo-job (1 commits).`, then `git diff --name-only <base>..refs/cloud/demo-job`, then `1 changed files in all.`, then `exit=0`.
- The ref read prints the tip commit id then `exit=0`.
- Remove prints `removed demo-job.` then `exit=0`.
- The final list prints `no jobs on the server. Run bots cloud start to start one.` then `exit=0`.
- The last line prints `world removed`.

### Evidence

The full block output with every `exit=` line. The started line with its session id. The list rows. The show block. The fetch output. The ref read. The remove line and the final list.

### Pass / Fail

- **Pass**: Every exit matches Expected. The ref read prints a commit id after fetch. The final list names no job.
- **Fail**: Any exit differs from Expected. The ref read fails after a successful fetch. The final list still names the job.
- **Skip**: Only when the lane or the shell cannot run bash or git, naming that blocker.

### Failure Triage

1. Start exits 2 with `no server is stored`. The setup step did not store the settings. Read `verbSetup` in `backend/lib/cloud.ts`. Check that HOME points at the world home.
2. List marks the job `unfetched` right after start. The list ran from the wrong folder. Run every cloud command from inside the world repo. Read `checkoutRoot` in `backend/lib/cloud.ts`.
3. Fetch prints `nothing to fetch for demo-job.` The commit in the server copy did not land. Run the git commands inside the job copy folder.
4. Remove exits 2 and names a loss. The fetch did not reach this Mac. Read the fetch output and `verbRemove` in `backend/lib/cloud.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `cloud-work/whole-job-path-on-stand-ins.md` | Canonical per-feature execution contract |
| [Cloud agent work](../../references/feature-catalog/features.md#cloud-agent-work) | Cloud agent work catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | The cloud parser and the bot-run refusal for every cloud form |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | `verbSetup`, `verbStart`, `verbList`, `verbShow`, `verbFetch` and `verbRemove` |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | The server verbs behind each call |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-ssh.cjs` | The ssh stand-in the block puts on PATH |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-docker.cjs` | The docker stand-in the ssh stand-in calls |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-claude.cjs` | The claude stand-in that holds the sessions |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | The automated wiring this block copies |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | The verbs and states contract |

---

## 5. SOURCE METADATA

- Group: Cloud Work
- Playbook ID: BOT-230
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `cloud-work/whole-job-path-on-stand-ins.md`
