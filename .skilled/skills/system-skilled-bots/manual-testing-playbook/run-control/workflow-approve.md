---
title: BOT-222 -- bots workflow approve approves one workflow file by its hash
description: This scenario validates run control and recovery for `BOT-222`. It focuses on `bots workflow approve` storing the sha256 of one workflow file so the drain follows its chain until the file changes.
version: 1.0.0.0
---

# BOT-222 -- bots workflow approve approves one workflow file by its hash

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-222`.

---

## 1. OVERVIEW

`bots workflow approve <workflow-id>` reads `bots/<workflow-id>.workflow.yaml` in this checkout and stores its sha256 digest under the state root. It prints the digest it stored. The drain follows the workflow chain only while the file still hashes to that digest. An edit after approval stops the chain until the operator approves again. The approval writes nothing when the file is missing or cannot be read as a workflow. Every form of the approve verb is refused inside a bot run.

### Why This Matters

A workflow chain runs several bots in sequence from one declaration. Approving the file by its hash makes the approval a decision about these exact bytes. An operator who edits one step and forgets the approval loses nothing silently. The chain stops and the new bytes need a fresh look.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-222` and confirm the expected signals without contradictory evidence.

- Objective: Prove `bots workflow approve` stores the file sha256 in text and in JSON and refuses a missing file and a bot child.
- Real user request: `Approve this workflow file so the drain can follow its chain.`
- Prompt: `Approve this workflow file so the drain can follow its chain.`
- Expected execution process: Build one bot and one two-step workflow file and commit them. Approve the workflow in text. Approve it again in JSON. Compare both digests with the file hash and the stored approval. Refuse a missing workflow and a bot child approve.
- Expected signals: `bots: approved workflow pb-pair sha256:<hex>` with exit 0 and the same digest in the JSON form and in the stored approval file and `workflow.file-invalid` with exit 4 for a missing id.
- Desired user-visible outcome: The operator approves one workflow file by its exact hash and sees proof that the stored digest matches the file.
- Pass/fail: PASS if both approve forms print the file digest and the stored approval holds the same digest and the missing id exits 4. FAIL if a digest differs or a refusal writes an approval. SKIP only when node or git is unavailable, naming that blocker.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Approve this workflow file so the drain can follow its chain.`

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH. This block never starts a bot run and calls no model. The workflow file names the stub bot only so the chain shape is valid in this world. No step needs a login or spends model credit. The approve steps write one approval file under the world state root only.

### Commands

Run from the repository root in a POSIX shell. One block.

```bash
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-ok" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-ok\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nTidy the notes.\n' > "$W/checkout/bots/pb-ok/BOT.md"
printf -- 'what: tidy the notes twice\nsteps:\n  - id: one\n    bot: pb-ok\n  - id: two\n    bot: pb-ok\n    needs: [one]\n' > "$W/checkout/bots/pb-pair.workflow.yaml"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
approvals() { $NODE -e "const fs=require('fs'),p=require('path');for(const d of process.argv.slice(1))for(const f of fs.readdirSync(d).sort()){const r=JSON.parse(fs.readFileSync(p.join(d,f),'utf8'));console.log([r.workflowId,r.digest].join(' | '))}" "$W"/state/*/approvals/workflows; }
$NODE -e "const c=require('crypto'),fs=require('fs');console.log('file sha256:'+c.createHash('sha256').update(fs.readFileSync(process.argv[1])).digest('hex'))" "$W/checkout/bots/pb-pair.workflow.yaml"
pbots workflow approve pb-pair; echo "exit=$?"
pbots workflow approve pb-pair --json > "$W/approve.json"; echo "exit=$?"
$NODE -e "const j=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));console.log([j.version,j.workflowId,j.digest].join(' | '))" "$W/approve.json"
approvals
pbots workflow approve nope; echo "exit=$?"
ls "$W"/state/*/approvals/workflows
pbots workflow approve; echo "exit=$?"
SKILLED_BOT_RUN_ID=r-child pbots workflow approve pb-pair; echo "exit=$?"
rm -rf "$W" && unset -f pbots approvals
```

### Expected

- The file hash line prints `file sha256:<hex>` for `bots/pb-pair.workflow.yaml`.
- The text approve prints `bots: approved workflow pb-pair sha256:<same hex>` with `exit=0`.
- The JSON summary prints `1 | pb-pair | sha256:<same hex>` with `exit=0`.
- The `approvals` dump prints `pb-pair | sha256:<same hex>` from the stored approval file.
- The missing id approve names `workflow.file-invalid` on stderr with `exit=4` and the folder listing still holds only `pb-pair.json`.
- The approve with no id prints `bots: workflow approve needs a workflow id` as its first stderr line with `exit=2`.
- The bot child approve prints `bots: child-write-refused: workflow runs no write inside a bot run` with `exit=2`.

### Evidence

The file hash line and both approve outputs with their exits and the JSON summary and the stored approval dump and the missing id refusal and the folder listing and the usage line and the child refusal.

### Pass / Fail

- **Pass**: Both approve forms and the stored file hold the file sha256 digest and the missing id and the no id form and the bot child refuse as shown with no extra approval written.
- **Fail**: A printed digest differs from the file hash or the missing id exits 0 or an approval file for `nope` appears.
- **Skip**: Only when node or git is unavailable or mktemp fails, naming that blocker.

### Failure Triage

1. `workflow.file-invalid` for pb-pair: the workflow file did not parse or a step bot is missing. Reread the workflow file shape in workflow.vitest.ts.
2. The printed digest differs from the file hash: the approve hashed different bytes than the file on disk. Reread `approveWorkflow` in installer.ts.
3. No approval row in the dump: the approval landed under a different identity folder. List `$W/state` and reread `workflowApprovalFile` in state-root.ts.
4. The child approve exits 0: the workflow bar is missing. Reread `workflowBarRefusal` in bots.cjs.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `run-control/workflow-approve.md` | Canonical per-feature execution contract |
| [../../feature-catalog/requests/queue-drain.md](../../feature-catalog/requests/queue-drain.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | `workflowApproveVerb` prints the digest and `workflowBarRefusal` refuses a bot child |
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | `approveWorkflow` reads the file once and stores its sha256 under the state root |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | `workflowApprovalFile` and `readWorkflowApproval` name and read the stored digest |
| `.skilled/skills/system-skilled-bots/backend/tests/workflow.vitest.ts` | Automated coverage for the approve print and the JSON form and the refusals |
| `.skilled/skills/system-skilled-bots/backend/tests/chain.vitest.ts` | Automated coverage for the drain following an approved chain |

---

## 5. SOURCE METADATA

- Group: Run Control
- Playbook ID: BOT-222
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `run-control/workflow-approve.md`
