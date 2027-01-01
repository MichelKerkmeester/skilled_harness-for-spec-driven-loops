---
title: "BOT-233 -- Package over the byte limit is refused"
description: "This scenario validates the fetch byte limit for `BOT-233`. It focuses on a package over the limit being refused with nothing written to the local refs."
version: 1.0.3.0
---

# BOT-233 -- Package over the byte limit is refused

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-233`.

---

## 1. OVERVIEW

`bots cloud fetch` refuses a package over the byte limit. The block commits a file of random bytes that is larger than the limit in the server copy. `fetch` then names the byte count and the limit and refuses. Nothing is written. No ref stands under `refs/cloud` after the refusal.

### Why This Matters

A package over the limit would bloat the repository on this Mac. The package streams into a temp file first, and the refusal must come before anything of it reaches the repository.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-233` and confirm the expected signals without contradictory evidence.

- Objective: Prove a package over the byte limit is refused and nothing is written.
- Real user request: `Fetch my server job to this Mac and tell me when its package is too large.`
- Prompt: `Fetch my server job to this Mac and tell me when its package is too large.`
- Expected execution process: Build the world. Start the job. Commit a random file over the limit in the server copy. Run fetch. Read the refusal. Read the ref. List the refs. Remove the world.
- Expected signals: Fetch exits 1 with the refusal line that names the bytes and the limit. The ref read exits 1. The ref list prints nothing and exits 0.
- Desired user-visible outcome: The operator sees the refusal with the byte count and sees that no ref was written.
- Pass/fail: PASS if fetch exits 1 with the refusal line and no ref stands under `refs/cloud`. FAIL if fetch exits 0 or a ref stands after the refusal.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Fetch my server job to this Mac and tell me when its package is too large.`

> **Stand-ins.** This block builds a throwaway world under a temp folder. It copies the stand-ins from `backend/tests/fixtures` onto PATH, points HOME at a world folder and sets the two cloud environment variables. No server, no network and no paid model take part. The block removes the world in its last step.

> **Size and time.** The block writes 2200000000 random bytes. Random bytes do not compress, so the package stays over the 2147483648 byte limit. The write, the add and the fetch take a few minutes. Give the block a long timeout. Keep at least 10 GB free in the temp folder, because the file, its git object and the two copies of the package stand there at the same time. The exact byte count changes from run to run.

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
cd "$W/agents/jobs/demo-job"
head -c 2200000000 /dev/urandom > big.bin
echo "exit=$?"
git add big.bin
echo "exit=$?"
git commit -q -m "big work"
echo "exit=$?"
cd "$W/repo"
node "$BOTS" cloud fetch demo-job
echo "exit=$?"
git rev-parse --verify --quiet refs/cloud/demo-job
echo "exit=$?"
git for-each-ref refs/cloud
echo "exit=$?"
cd "$ROOT"
rm -rf "$W"
echo "world removed"
```

### Expected

- Setup prints its ok lines and the OpenCode Go warning line, then `exit=0`.
- Start prints `started demo-job (<session id>). Run bots cloud list to follow it.` then `exit=0`.
- The random file write prints `exit=0`. The add prints `exit=0`. The commit prints `exit=0`.
- Fetch prints `bots cloud: the package from demo-job is <bytes> bytes and over the 2147483648 byte limit. Nothing was written.` then `exit=1`. The byte count is over 2147483648 and changes from run to run.
- The ref read prints nothing then `exit=1`. No ref stands.
- The ref list prints nothing then `exit=0`. No ref stands under `refs/cloud`.
- The last line prints `world removed`.

### Evidence

The full block output with every `exit=` line. The refusal line with its byte count. The ref read with exit 1. The empty ref list with exit 0.

### Pass / Fail

- **Pass**: Fetch exits 1 with the refusal line. The ref read exits 1. The ref list is empty.
- **Fail**: Fetch exits 0. The refusal line is absent. A ref stands under `refs/cloud` after the refusal.
- **Skip**: Only when the lane or the shell cannot run bash or git, or when the disk has no room for the large file, naming that blocker.

### Failure Triage

1. Fetch exits 0 and prints a fetched line. The package stayed under the limit. Check the byte count of `big.bin` in the server copy. Read `FETCH_BUNDLE_MAX_BYTES` in `backend/lib/cloud.ts`.
2. Fetch fails with a different error. The stand-in path broke before the size check. Read the fetch output and `verbFetch` in `backend/lib/cloud.ts`.
3. A ref stands after the refusal. The refusal came too late. Read the size check in `verbFetch` in `backend/lib/cloud.ts`. It must run before the ref update.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `cloud-work/package-over-byte-limit.md` | Canonical per-feature execution contract |
| [Fetch and remove](../../references/feature-catalog/features.md#fetch-and-remove) | Fetch and remove catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | `verbFetch` checks the package size against `FETCH_BUNDLE_MAX_BYTES` before it writes anything |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | The server verbs behind the fetch |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-ssh.cjs` | The ssh stand-in the block puts on PATH |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-docker.cjs` | The docker stand-in the ssh stand-in calls |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-claude.cjs` | The claude stand-in that holds the sessions |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Automated fetch coverage |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | The fetch contract |

---

## 5. SOURCE METADATA

- Group: Cloud Work
- Playbook ID: BOT-233
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `cloud-work/package-over-byte-limit.md`
