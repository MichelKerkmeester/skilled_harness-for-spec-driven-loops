---
title: BOT-215 -- Fetch writes only its ref
description: This scenario validates cloud fetch for `BOT-215`. It focuses on a fetch that writes only `refs/cloud/<job>` and a job with no commits that exits 0.
version: 1.0.5.0
---

# BOT-215 -- Fetch writes only its ref

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-215`.

---

## 1. OVERVIEW

On the Mac, `bots cloud fetch <job>` streams one checked package from the server copy and stores its commits under `refs/cloud/<job>`. It writes no branch and no file in the Mac checkout. A job with no new commits prints `nothing to fetch for <job>.` and exits 0. Fetch writes only `refs/cloud/<job>` and a job with no commits exits 0.

### Why This Matters

Fetched work stays apart from daily work until a person reads it. A fetch that also moved a branch or a file would spend that trust without asking.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-215` and confirm the expected signals without contradictory evidence.

- Objective: Prove fetch writes only `refs/cloud/<job>` and prove the no-commits path exits 0.
- Real user request: `Fetch my finished server job to this Mac without landing anything.`
- Prompt: `Fetch my finished server job to this Mac without landing anything.`
- Expected execution process: Check the stored connection and the job list. Record the Mac head and status and branch list. Fetch a job with commits and recheck the Mac state. Fetch a job with no commits and show that job on the server.
- Expected signals: `fetched <job> to refs/cloud/<job> (<count> commits).` with exit 0 and unchanged head and status and branches. The no-commits fetch prints `nothing to fetch for <job>.` with exit 0 and writes no ref.
- Desired user-visible outcome: The operator can point at one new ref and at an untouched checkout.
- Pass/fail: PASS if both fetches exit 0 and only the first ref appears. FAIL if a branch or a file changes or a ref appears for the empty job.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Fetch my finished server job to this Mac without landing anything.`

> **Cost and effect.** Creating a job with `bots cloud start` spends one model run on the server and needs the Claude login there. Reuse finished jobs when they exist. The fetch steps contact the server over ssh and write git objects plus one ref on this Mac. They change no branch and no file here. The last steps delete the two server copies named in the block and delete the Mac ref the scenario made. Run those steps only for copies the scenario created or copies the operator named for this run.

### Commands

Run from the repository root in bash. Set the two job names in the block before the fetch steps. One block.

```bash
node .skilled/bin/bots.cjs cloud setup --check
echo exit=$?
node .skilled/bin/bots.cjs cloud list
echo exit=$?
# Set JOB to a finished job with commits. Set JOB_EMPTY to a job at its base with no earlier fetch.
JOB=pb-fetch-demo
JOB_EMPTY=pb-fetch-empty
BEFORE_HEAD="$(git -c core.fsmonitor=false rev-parse HEAD)"
BEFORE_STATUS="$(git -c core.fsmonitor=false status --porcelain)"
BEFORE_BRANCHES="$(git -c core.fsmonitor=false branch --format='%(refname:short)')"
git -c core.fsmonitor=false rev-parse --verify refs/cloud/$JOB
echo ref-before exit=$?
node .skilled/bin/bots.cjs cloud fetch $JOB
echo exit=$?
git -c core.fsmonitor=false rev-parse refs/cloud/$JOB
echo exit=$?
test "$BEFORE_HEAD" = "$(git -c core.fsmonitor=false rev-parse HEAD)" && echo head unchanged
test "$BEFORE_STATUS" = "$(git -c core.fsmonitor=false status --porcelain)" && echo status unchanged
test "$BEFORE_BRANCHES" = "$(git -c core.fsmonitor=false branch --format='%(refname:short)')" && echo branches unchanged
node .skilled/bin/bots.cjs cloud fetch $JOB_EMPTY
echo exit=$?
git -c core.fsmonitor=false rev-parse --verify refs/cloud/$JOB_EMPTY
echo ref-empty exit=$?
node .skilled/bin/bots.cjs cloud show $JOB_EMPTY
echo exit=$?
# Cleanup. This deletes the two server copies and the Mac ref named above.
node .skilled/bin/bots.cjs cloud remove $JOB < /dev/null
echo exit=$?
node .skilled/bin/bots.cjs cloud remove $JOB_EMPTY < /dev/null
echo exit=$?
git -c core.fsmonitor=false update-ref -d refs/cloud/$JOB
echo exit=$?
```

### Expected

- The check prints `ok settings: <target>` and `ok connection: <target>` and `ok vault: open` and `ok container: agents is running` and `ok Claude login: present`. Exit is 0. The list shows each job with one state word.
- The first fetch prints `fetched <job> to refs/cloud/<job> (<count> commits).` on the first line. The next line is `git diff --name-only <base>..refs/cloud/<job>`. The next line is `<n> changed files in all.` Exit is 0.
- Each risky changed path also prints `warning: <file> can act on this Mac. Read it before you land these commits.`
- A branch left behind on the server prints `other branch <branch> in the server copy has commits that are not in this job.`
- The three recheck lines print `head unchanged` and `status unchanged` and `branches unchanged`.
- The empty fetch prints `nothing to fetch for <job>.` and exits 0. The ref check for the empty job fails. The show output prints `commits since the base:` with `none` under it and `uncommitted files:` with `none` under it.
- Each cleanup remove prints `removed <job>.` and exits 0.

### Evidence

The head and status and branch reads before and after the fetch. Both fetch outputs with exits. The ref reads before and after. The show output for the empty job. The cleanup remove outputs.

### Pass / Fail

- **Pass**: The first fetch exits 0 and writes only the ref. Head and status and branches stay unchanged. The empty fetch exits 0 and writes no ref.
- **Fail**: A fetch exits nonzero on a healthy connection. A branch or a file changes. The empty job gains a ref.
- **Skip**: Only when no settings are stored or when the server or container is down or when no suitable finished or stopped job exists or when ssh is refused. Name the blocker.

### Failure Triage

1. `did not check out` with exit 1: the package failed a check and no ref was written. Read `verbFetch` in `backend/lib/cloud.ts`. Run the fetch once more.
2. Head or status changed: another process wrote in the checkout during the run. Stop and rerun in a quiet checkout. Never land the fetched ref to make the run pass.
3. The empty job printed fetched lines or gained a ref: its tip differs from its base. Read `bots cloud show <job>` and pick a job at its base.
4. `child-write-refused`: the shell sits inside a bot run. Rerun from a plain terminal outside bot runs.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `cloud-work/fetch-writes-only-its-ref.md` | Canonical per-feature execution contract |
| [Fetch and remove](../../references/feature-catalog/features.md#fetch-and-remove) | Feature-catalog source for fetch and removal |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | Parses `cloud fetch` and refuses it inside a bot run |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | `verbFetch` checks the package and writes the one ref |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | `verbFetchinfo` and `verbFetchpack` read the copy and pack base to head |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Automated coverage for fetch |

---

## 5. SOURCE METADATA

- Group: Cloud Work
- Playbook ID: BOT-215
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `cloud-work/fetch-writes-only-its-ref.md`
