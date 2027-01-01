---
title: "BOT-235 -- App switch is refused without a full login"
description: "This scenario validates the app switch login check for `BOT-235`. It focuses on app on being refused when the server login is a setup token and not a full login."
version: 1.0.3.0
---

# BOT-235 -- App switch is refused without a full login

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-235`.

---

## 1. OVERVIEW

`bots cloud app on` needs a full Claude login on the server. The block stores a setup token login in the world. `app status` reads the switch as off. `app on` then refuses with the login line. No switch file stands. No app copy stands.

### Why This Matters

The app switch opens the server to whoever holds the Claude account. A setup token login must not open it.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-235` and confirm the expected signals without contradictory evidence.

- Objective: Prove app on is refused without a full login and nothing is switched.
- Real user request: `Switch the Claude app server on my server on.`
- Prompt: `Switch the Claude app server on my server on.`
- Expected execution process: Build the world with a token login. Store the connection. Read app status. Run app on. Read the refusal. Check the switch file. Check the app copy. Remove the world.
- Expected signals: Status prints `app off.` and `process not running.` and exits 0. App on exits 1 with the full login refusal line. The switch file is absent. The app copy is absent.
- Desired user-visible outcome: The operator sees the refusal and sees that no switch and no copy were made.
- Pass/fail: PASS if app on exits 1 with the refusal line and both checks print absent. FAIL if app on exits 0 or a check prints present.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Switch the Claude app server on my server on.`

> **Stand-ins.** This block builds a throwaway world under a temp folder. It copies the stand-ins from `backend/tests/fixtures` onto PATH, points HOME at a world folder and sets the two cloud environment variables. No server, no network and no paid model take part. The block removes the world in its last step.

> **Token login.** The world server home holds the word `token` as its Claude login. The stand-in claude reads that word and answers a setup token login. A full login would need the word `full`.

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
echo token > "$W/server/.claude-login"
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
node "$BOTS" cloud app status
echo "exit=$?"
node "$BOTS" cloud app on
echo "exit=$?"
test ! -e "$W/agents/app-on" && echo "switch file: absent"
test ! -e "$W/agents/jobs/app" && echo "app copy: absent"
cd "$ROOT"
rm -rf "$W"
echo "world removed"
```

### Expected

- Setup prints its ok lines, including `ok Claude login: present`, and the OpenCode Go warning line, then `exit=0`. The setup login line says only that a login is present. It does not tell a token login from a full login.
- Status prints `app off.` and `process not running.` then `exit=0`.
- App on prints `bots cloud: the Claude login on the server is not a full login. Log in on the server with a full login, then run bots cloud app on again.` then `exit=1`.
- The switch check prints `switch file: absent`.
- The app copy check prints `app copy: absent`.
- The last line prints `world removed`.

### Evidence

The full block output with every `exit=` line. The refusal line with exit 1. Both absent lines.

### Pass / Fail

- **Pass**: App on exits 1 with the refusal line. Both checks print absent.
- **Fail**: App on exits 0. The refusal line is absent. A check prints present.
- **Skip**: Only when the lane or the shell cannot run bash or git, naming that blocker.

### Failure Triage

1. App on exits 0 and prints `app on.` The login check passed a token login. Read the full login check in `verbApp` in `backend/lib/cloud.ts`. Check what the stand-in auth call returned.
2. Status prints `app on.` A switch file stood before the run. Check `$W/agents/app-on` before the block starts.
3. The app copy check prints present. A copy was made before the refusal. Read the order of the checks in `verbApp` in `backend/lib/cloud.ts`. The login check must run before any copy is started.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `cloud-work/app-switch-without-full-login.md` | Canonical per-feature execution contract |
| [Claude app switch](../../references/feature-catalog/features.md#claude-app-switch) | Claude app switch catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | `verbApp` refuses app on without a full login before it starts any copy |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | The server app verb and the switch file `app-on` |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-ssh.cjs` | The ssh stand-in the block puts on PATH |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-docker.cjs` | The docker stand-in the ssh stand-in calls |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/cloud-fake-claude.cjs` | The claude stand-in whose auth call reads the login word |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Automated app switch coverage |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | The app switch contract |

---

## 5. SOURCE METADATA

- Group: Cloud Work
- Playbook ID: BOT-235
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `cloud-work/app-switch-without-full-login.md`
