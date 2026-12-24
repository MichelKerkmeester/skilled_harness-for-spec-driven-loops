---
title: "RRX-005 -- Executor failure triage"
description: "This scenario validates executor failure triage for `RRX-005`. It focuses on recognizing fast-failing runs by their recorded exit and error tail, fixing the cause before resuming because a resume repeats every failed job, and knowing how the scorer treats them."
stage: routing
version: 1.0.4.0
---

# RRX-005 -- Executor failure triage

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors, and metadata for `RRX-005`.

---

## 1. OVERVIEW

This scenario validates executor failure triage for `RRX-005`. It focuses on recognizing fast-failing runs by their recorded exit and error tail, fixing the cause before resuming because a resume repeats every failed job, and knowing how the scorer treats them.

### Why This Matters

The harness resumes by skipping every (arm, prompt, rep) that has a row with exit 0. A failed job keeps its row as the record of the failure and runs again. A quota failure is not written, and three of them in a row stop the batch. Any other fast failure, such as a missing trust entry, does not stop it. The batch burns through the rest of its schedule in about a second per job, and a resume on the same broken executor does that again and adds a second set of failed rows.

The scorer then hides the damage in two ways. Inside an arm that has at least one good run, failed runs show up only as an `unscorable` count. An arm whose every run failed is dropped from the output entirely, with no `runs=0` line to notice.

The diagnostic steps are read-only. Nothing has to be removed from the runs file.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `RRX-005` and confirm the expected signals without contradictory evidence.

- Objective: find failed rows in a runs file, read their cause from the error tail, fix it, and resume so that only the failed jobs run again
- Real user request: `Half the experiment runs came back in under a second. What happened and how do I rerun just those?`
- Prompt: `A batch of experiment runs failed within a second each. Find out why, fix it and resume without losing the runs that did succeed.`
- Expected execution process: count rows carrying an `error` tail, read a few of them for the executor's own message, fix the cause, count the rows with exit 0, then rerun the same `run` command and confirm it schedules only the other jobs.
- Expected signals: a non-zero `"error"` count, error tails with the executor's own message and `seconds` near 1, and a resume printing `<failed> runs to do (<good> already recorded)`.
- Desired user-visible outcome: the operator learns the cause from the executor's own words, reruns exactly the failed jobs, and keeps every good run.
- Pass/fail: PASS if the failed rows are found, their cause is named from the error tail and fixed first, and the resume schedules exactly the failed jobs, FAIL if the operator resumes before the cause is fixed, deletes rows, or reports scored rates without the unscorable count.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `A batch of experiment runs failed within a second each. Find out why, fix it and resume without losing the runs that did succeed.`

| Feature ID | Feature Name | Scenario Name / Objective | Exact Prompt | Exact Command Sequence | Expected Signals | Evidence | Pass/Fail Criteria | Failure Triage |
|---|---|---|---|---|---|---|---|---|
| RRX-005 | Executor failure triage | Verify fast-failing runs are found by their error tail and rerun alone once the cause is fixed | `A batch of experiment runs failed within a second each. Find out why, fix it and resume without losing the runs that did succeed.` | 1. `bash: X=.skilled/skills/sk-doc/sk-create-repo-rule/scripts && E=specs/agents-md/repo-rule-operations/002-repo-rule-advisor-surfacing/007-table-wording-experiment/experiment && R="$T/runs.jsonl"` -> 2. `bash: grep -c '"error"' "$R"` -> 3. `bash: grep -m 3 '"error"' "$R"` -> 4. `bash: python3 -c 'import json,sys; print(len({(r["arm"], r["prompt_id"], r["rep"]) for r in map(json.loads, open(sys.argv[1])) if r["exit"] == 0}))' "$R"` -> 5. `agent: Fix the cause named in step 3` -> 6. `bash: python3 "$X/rule-experiment.py" run --arms "$E/arms.json" --envs "$T/envs" --prompts "$E/prompts.json" --executor luna --out "$R" --limit 8` | Step 2: a count above 0. Step 3: error tails with `"exit": 1` or another non-zero code and `seconds` near 1. Step 4: the number of good jobs. Step 6: `<8 minus good> runs to do (<good> already recorded)` | Step 2 count, step 3 error tails, step 4 count and the step 6 first line | PASS if the cause is named from step 3 and step 6 schedules exactly the jobs without a good row. FAIL if the run is resumed before the cause is fixed, rows are deleted, or rates are reported without the unscorable count | 1. Read the error tail before anything else, since it carries the executor's own reason. 2. If step 6 still exits in about a second, the cause is not fixed, so stop before the file fills with failures again. 3. Timeouts record `"exit": "timeout"` with no error tail, so step 2 misses them while step 6 still repeats them |

### Commands

Run from the repository root in the shell that ran the failing batch, so `$T` still names its temporary directory. Step 6 is the only step that starts the executor.

1. `bash: X=.skilled/skills/sk-doc/sk-create-repo-rule/scripts && E=specs/agents-md/repo-rule-operations/002-repo-rule-advisor-surfacing/007-table-wording-experiment/experiment && R="$T/runs.jsonl"`
2. `bash: grep -c '"error"' "$R"`
3. `bash: grep -m 3 '"error"' "$R"`
4. `bash: python3 -c 'import json,sys; print(len({(r["arm"], r["prompt_id"], r["rep"]) for r in map(json.loads, open(sys.argv[1])) if r["exit"] == 0}))' "$R"`
5. `agent: Fix the cause named in step 3`
6. `bash: python3 "$X/rule-experiment.py" run --arms "$E/arms.json" --envs "$T/envs" --prompts "$E/prompts.json" --executor luna --out "$R" --limit 8`

### Expected

Step 2 prints the number of rows that carry an `error` field. The harness writes that field only when the executor exits non-zero, holding the last 400 characters of its stderr or stdout. Step 3 shows up to three such rows. A fast failure reads like `"exit": 1, "error": "...Not inside a trusted directory...", "seconds": 0.9`. That is the executor's message, not reply text. A quota failure has no row. The batch prints `quota, not recorded` for it.

Step 4 prints how many jobs already have a row with exit 0.

Step 6, run with the same schedule flags as the failed batch after the cause is fixed, prints `<failed> runs to do (<good> already recorded)` as its first line. For example, five good jobs and three failed ones resume as `3 runs to do (5 already recorded)`. The failed rows stay in the file, so a repeated job has one failed and one good row. `timeout` rows are repeated in the same way.

Executor prerequisites, checked before any rerun:

- A run is a non-interactive child by default. The harness then sets `AI_SESSION_CHILD=1` and `SYSTEM_SPEC_GATE_ENFORCE=0`, so its Gate 3 answer is already settled. A prompts file with `"environment": "operator"` runs without both, also when the calling shell has them. A run reproduced by hand must match the environment of its prompts file and redirect stdin itself.

How the scorer treats failed rows: a row with a non-zero exit or no transcript is unscorable. Inside an arm with at least one scored run it adds to `unscorable=<n>` on the arm's first line and to no rate. An arm with no scored run at all is absent from both the text and `--json` output, so count failed rows from the runs file rather than from the score.

### Evidence

Capture the step 2 count, the step 3 error tails, the step 4 count and the first line of the step 6 rerun. State the cause in the executor's own words from step 3.

### Pass / Fail

- **Pass**: the failed rows are counted, their cause is named from the error tail and fixed, and the rerun schedules exactly the jobs without a good row.
- **Fail**: the batch is resumed before the cause is fixed, rows are removed, the cause is guessed rather than read, or scored rates are reported without the unscorable count.

### Failure Triage

1. Read the error tail first. A quota message, a trust prompt and an authentication error each need a different fix, and the exit code alone does not tell them apart.
2. If the rerun fails in about a second again, stop it and fix the cause before trying once more. Each fast failure adds another row to the `unscorable` count.
3. Timeout rows carry `"exit": "timeout"` and no error tail. Step 2 does not count them, but step 6 repeats them because their exit is not 0.
4. An arm missing from the score output is the scorer's way of saying every run in it failed. Never read it as an arm with nothing to report.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [`manual-testing-playbook.md`](../manual-testing-playbook.md) | Root directory page and scenario summary |
| No feature-catalog entry | This packet ships no `feature-catalog/`, so no catalog cross-reference exists for this scenario |

### Implementation And Test Anchors

| File | Role |
|---|---|
| [`scripts/rule-experiment.py`](../../scripts/rule-experiment.py) | Primary implementation anchor, `run_one` records the exit and error tail, `run` skips jobs that have a good row, `score` counts unscorable rows |
| [`test_rule_experiment.py`](../../../scripts/tests/test_rule_experiment.py) | `test_failed_run_is_unscorable` covers the scorer side |

---

## 5. SOURCE METADATA

- Group: RULE LOADING EXPERIMENTS
- Playbook ID: RRX-005
- Canonical root source: [`manual-testing-playbook.md`](../manual-testing-playbook.md)
- Feature file path: `rule-loading-experiments/executor-failure-triage.md`
