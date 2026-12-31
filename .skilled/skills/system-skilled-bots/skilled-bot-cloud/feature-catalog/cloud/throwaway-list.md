---
title: "Throwaway list"
description: "Leaves the ignored files a project lists in .bots-cloud-throwaway out of the loss naming of bots cloud remove."
trigger_phrases:
  - "Throwaway list"
  - "bots cloud throwaway"
  - ".bots-cloud-throwaway"
  - "remove loss naming throwaway"
version: 1.0.0.0
---

# Throwaway list

## 1. OVERVIEW

Leaves the ignored files a project lists in `.bots-cloud-throwaway` out of the loss naming of `bots cloud remove`.

A project can track this file at its root, in the form of a `.gitignore`. It lists the state files its hooks write. `remove` reads it from the commit the job started at and leaves out only files that git ignores.

---

## 2. HOW IT WORKS

The list is read from the base commit of the job, so a session cannot widen it. Empty lines and lines that start with `#` are skipped. Each remaining line is a gitignore pattern.

Only ignored files take part. A tracked file and an untracked file are never left out, whatever the list says. A single ignored file goes when it matches a pattern. An ignored folder goes only when every file in it matches. A file that came in between the read of the list and the walk keeps its folder named.

The files the copy setup made are left out on their own rule, and so is anything under a `node_modules` folder the setup made. The throwaway list is separate from that rule. A new file in another folder of the setup is named.

When every loss is left out, the first `remove` call deletes the job. When a loss stays, the call names it on stderr and exits 2 in an agent shell, and nothing is removed.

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
node "$BOTS" cloud remove demo-job < /dev/null
echo "exit=$?"
if node "$BOTS" cloud remove demo-job < /dev/null 2>&1 | grep -q "hook-state"
then
  echo "hook-state named: yes"
else
  echo "hook-state named: no"
fi
cd "$ROOT"
rm -rf "$W"
echo "world removed"
```

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | Script | `withoutThrowaway` reads the list from the base commit and filters the ignored entries |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | Library | `verbRemove` names the loss that stays and refuses with exit 2 |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | Reference | The throwaway list contract beside the removal contract |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Vitest | The throwaway filter and the loss naming of a removal |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/throwaway-list-keeps-files-out.md` | Manual playbook | BOT-232 proves the listed files stay out of the naming on the stand-ins |

---

## 4. SOURCE METADATA

- Group: Cloud
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `cloud/throwaway-list.md`

Related references:
- [fetch-and-remove.md](fetch-and-remove.md) - the removal that reads this list
- [project-setup-script.md](project-setup-script.md) - the separate rule for files the setup made
- [../../references/cloud-jobs.md](../../references/cloud-jobs.md) - the verbs and states for the cloud mode
