---
title: BOT-216 -- Remove names unfetched work first
description: This scenario validates cloud remove for `BOT-216`. It focuses on naming work this Mac does not have and failing closed with no terminal.
version: 1.0.4.0
---

# BOT-216 -- Remove names unfetched work first

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-216`.

---

## 1. OVERVIEW

Before it deletes a copy, `bots cloud remove <job>` compares the server copy with this Mac. Every ref and stash and worktree head and changed or ignored file takes part. Work this Mac does not have is named on stderr first. Without a terminal no answer can be typed so the command fails closed with exit 2 and the copy stays. The server recomputes a fingerprint at deletion time and refuses when the job moved.

### Why This Matters

Removal is the one cloud verb that destroys work. A quiet delete would lose commits and files that exist only on the server.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-216` and confirm the expected signals without contradictory evidence.

- Objective: Prove remove names unfetched work and refuses with no terminal and removes only after this Mac has the commits.
- Real user request: `Remove that server job but stop and tell me first if this Mac is missing any of its work.`
- Prompt: `Remove that server job but stop and tell me first if this Mac is missing any of its work.`
- Expected execution process: List the jobs and pick one marked unfetched. Run remove with stdin redirected from empty input. Fetch the job. Run remove again with stdin redirected from empty input. Delete the Mac ref.
- Expected signals: The first remove prints `removing <job> would lose work this Mac does not have:` and one `lost <label>` line per item and exits 2. The second remove prints `removed <job>.` and exits 0.
- Desired user-visible outcome: The operator sees exactly what would be lost before anything is deleted.
- Pass/fail: PASS if the first remove refuses and names the loss and the copy stays and the second remove deletes after fetch. FAIL if the first remove deletes or hides the loss.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Remove that server job but stop and tell me first if this Mac is missing any of its work.`

> **Cost and effect.** Every step contacts the server over ssh. The first remove stops nothing and deletes nothing when it refuses. The second remove stops the job session on the server and deletes its copy and record and trust entry. The block redirects stdin from empty input on purpose. That redirect is what proves the fail-closed path with no terminal. Never add `--yes` in this scenario. The cleanup deletes the Mac ref the fetch made.

### Commands

Run from the repository root in bash. Set the job name in the block from the list output. One block.

```bash
node .skilled/bin/bots.cjs cloud setup --check
echo exit=$?
node .skilled/bin/bots.cjs cloud list
echo exit=$?
# Set JOB to a job the list marks unfetched.
JOB=pb-remove-demo
node .skilled/bin/bots.cjs cloud remove $JOB < /dev/null
echo exit=$?
node .skilled/bin/bots.cjs cloud list
echo exit=$?
node .skilled/bin/bots.cjs cloud fetch $JOB
echo exit=$?
node .skilled/bin/bots.cjs cloud remove $JOB < /dev/null
echo exit=$?
node .skilled/bin/bots.cjs cloud list
echo exit=$?
# Cleanup. This deletes the Mac ref the fetch made.
git -c core.fsmonitor=false update-ref -d refs/cloud/$JOB
echo exit=$?
```

### Expected

- The list row for the job ends with the word `unfetched`.
- The first remove prints `removing <job> would lose work this Mac does not have:` on stderr. Each lost item prints `lost <label>` on stderr. A loss past twenty items ends with `lost and <n> more`. The last stderr line is `bots cloud: nothing was removed. Run bots cloud remove <job> --yes to remove it anyway.` Exit is 2. No typed question line prints at all.
- The list after the refusal still shows the job row.
- The fetch prints `fetched <job> to refs/cloud/<job> (<count> commits).` and exits 0.
- The second remove prints `removed <job>.` and exits 0. The list after it shows no row for the job.

### Evidence

The list rows before and after each remove. Both remove outputs with exits and streams kept apart. The fetch output with exit. The ref deletion exit at cleanup.

### Pass / Fail

- **Pass**: The first remove exits 2 and names each lost item and the copy stays in the list. After fetch the second remove exits 0 and the job leaves the list.
- **Fail**: The first remove deletes the copy or exits 0 or names no loss. The loss lines print to stdout instead of stderr. The second remove still refuses after fetch while show prints no uncommitted files.
- **Skip**: Only when no settings are stored or when the server or container is down or when no job carries unfetched work. Name the blocker.

### Failure Triage

1. The first remove exits 0: the chosen job had no loss for this Mac. Pick a job the list marks `unfetched` and rerun.
2. A typed question appeared: stdin still had a terminal. Rerun the block in a plain shell with the redirects as written.
3. `changed on the server` with exit 2: the job moved between naming and removal. The server fingerprint refused the delete. Rerun the list and fetch and remove steps once more. Read `removeFingerprint` in `backend/scripts/cloud-server.cjs`.
4. The second remove still names loss: read `bots cloud show <job>` before the second remove. Uncommitted files on the server cannot be fetched. Stop and report them by name.
5. `child-write-refused`: the shell sits inside a bot run. Rerun from a plain terminal outside bot runs.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `cloud-work/remove-names-unfetched-work.md` | Canonical per-feature execution contract |
| [Fetch and remove](../../references/feature-catalog/features.md#fetch-and-remove) | Feature-catalog source for fetch and removal |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | Parses `cloud remove` and refuses it inside a bot run |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | `verbRemove` names the loss and asks only on a terminal |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | `removeFingerprint` and `verbRemove` stop and recheck and delete |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Automated coverage for remove |

---

## 5. SOURCE METADATA

- Group: Cloud Work
- Playbook ID: BOT-216
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `cloud-work/remove-names-unfetched-work.md`
