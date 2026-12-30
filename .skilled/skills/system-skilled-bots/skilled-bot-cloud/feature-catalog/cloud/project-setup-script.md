---
title: "Project setup script"
description: "Runs a project-tracked .bots-cloud-setup.sh in each new job copy before the session and names a failed setup without stopping the job."
trigger_phrases:
  - "Project setup script"
  - "bots cloud setup script"
  - ".bots-cloud-setup.sh"
  - "setup of the copy failed"
version: 1.0.0.0
---

# Project setup script

## 1. OVERVIEW

Runs a project-tracked `.bots-cloud-setup.sh` in each new job copy before the session and names a failed setup without stopping the job.

A project that tracks this file at its root gets it run in every new copy. It installs packages, git hooks, plugins and extensions. It runs before the session and for ten minutes at most.

---

## 2. HOW IT WORKS

The file must be a regular file at the root of the committed state. The server runs it with `bash` inside the new copy, before the session starts. Its output goes to a log file beside the job record. A link or a folder with that name is not run and counts as failed.

The run stops after ten minutes at most. Everything the script started is killed when the wait ends. After the run the server records the ignored files the script made. A removal leaves those files out of the loss naming. A file that appears in one of those folders later is named. Anything under a `node_modules` folder the setup made is left out as well.

A setup that passed also lets the project MCP servers of `.mcp.json` in, when that file is present in the copy. Without the setup file or after a failed setup the job has no project MCP servers, because nobody on the server could approve them.

A failed setup does not stop the job. `start` prints `note: the setup of the copy failed, so packages or extensions can be missing. Run bots cloud show <job> to read why.` before the started line. `list` shows the job with `(setup failed)` after its state. `show` prints `reason setup failed` and then `last lines of the setup:` with the tail of the setup log. Report that to the operator, because packages or extensions can be missing.

```bash
# The stand-in wiring, from backend/tests/cloud.vitest.ts. Run from the repository root.
set -u
ROOT="$(pwd)"
W="$(mktemp -d)"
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
node "$BOTS" cloud start --name demo-job <<'TASK'
Reply with exactly the word ready.
TASK
echo "exit=$?"
test -f "$W/agents/jobs/demo-job/setup-state/ran.txt" && echo "setup marker: present"
test -f "$W/agents/records/demo-job.setup-made.txt" && echo "setup-made record: present"
node "$BOTS" cloud remove demo-job < /dev/null
echo "exit=$?"
cd "$ROOT"
rm -rf "$W"
echo "world removed"
```

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | Script | `runSetup` runs the file in the copy, keeps the log and records what it made |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | Library | `pushAndStart` prints the failed setup note, `verbList` and `verbShow` name it |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | Reference | The setup file contract and the failed setup naming |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Vitest | The setup run, its limit, its made files and the failed setup naming |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/setup-script-runs-on-start.md` | Manual playbook | BOT-231 proves a passing and a failed setup on the stand-ins |

---

## 4. SOURCE METADATA

- Group: Cloud
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `cloud/project-setup-script.md`

Related references:
- [cloud-agent-work.md](cloud-agent-work.md) - the job copy the setup runs in
- [throwaway-list.md](throwaway-list.md) - the separate list a removal reads
- [../../references/cloud-jobs.md](../../references/cloud-jobs.md) - the verbs and states for the cloud mode
