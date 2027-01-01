---
title: "DR-080 -- Resume checks the state log digest index"
description: "state-log-index.cjs record writes one digest per completed run, and resume reads ok, truncated, edited and index_missing as four distinct results."
version: 1.16.19.0
---

# DR-080 -- Resume checks the state log digest index

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors, and metadata for `DR-080`.

---

## 1. OVERVIEW

This scenario validates the advisory digest index that sits beside `deep-research-state.jsonl` and the resume check that compares the two.

### Why This Matters

Resume classifies a session from the state log before it appends to it. That read alone does not notice a log that lost its newest iteration record or had one edited in place, so without the index a resumed run continues on a damaged projection. The index answers that one question and nothing else: it never rebuilds state, and an index that is missing or unreadable says nothing about the log, so resume continues. The operator has to see which of the five results a damaged log produces and what the workflow does with each.

---

## 2. SCENARIO CONTRACT

Operators run `record` and `check` against a probe state log, truncate that log, edit it in place, remove the index and corrupt it, then read the classifier branch that maps each result onto a session state.

- Objective: Confirm that `record` appends one digest entry for a completed run, that `check` reports `ok`, `truncated`, `edited`, `index_missing` and `index_unreadable` for the matching log states, and that only `truncated` and `edited` halt resume. Verify that `state-log-index.cjs record` leaves one digest entry per completed run beside the state log, and that resume reads `ok`, `truncated`, `edited` and `index_missing` as four different results, halting only on the two that mean the log changed.
- Real user request: `Something edited my research state file. Will the resumed run notice, or will it carry on as if nothing happened?`
- Prompt: `Check that state-log-index.cjs records one digest per completed run beside the state log, that resume sees an ok log, a truncated log, an edited log and a missing index as four different results, and that only truncated and edited halt the run for repair. Return a PASS or FAIL verdict with the reason.`
- Prompt summary: Check that state-log-index.cjs records one digest per completed run beside the state log, that resume sees an ok log, a truncated log, an edited log and a missing index as four different results, and that only truncated and edited halt the run for repair. Return a PASS or FAIL verdict with the reason.
- Expected execution process: Run the record and check pair on a probe log, remove the iteration row, restore it with a changed value, delete the index, then read the classifier's index branch and the record step that feeds it.
- Expected signals: `record` prints `recorded` with the run, a 64-hex digest, the log line count and the entry count. `check` prints `ok` and the indexed count. A log that lost its iteration row prints `truncated` naming that run. A record changed in place at the same length prints `edited` naming that run. A missing index prints `index_missing` with the note that resume continues, and a corrupt one prints `index_unreadable` with its note. The classifier maps `truncated` and `edited` onto `invalid-state` and lets the other two continue.
- Desired user-visible outcome: The user is told whether the resumed run trusts the state log, is halted for repair naming the run that diverged, or continues with a note because the index says nothing about the log.
- Pass/fail: PASS if the five results come back for the five log states and the classifier halts on exactly the two that mean the log changed; FAIL if a lost or edited record reports `ok`, if a missing index halts resume, or if any result is read back to rebuild state.

---

## 3. TEST EXECUTION

### Prerequisites

- Working directory is the repository root.
- The probe writes only under `/tmp/dr-index-probe`, so no run folder is touched.
- The runtime suites are installed under `.skilled/skills/system-deep-loop/runtime`, needed by command 11.

### Prompt

- Prompt: `Check that state-log-index.cjs records one digest per completed run beside the state log, that resume sees an ok log, a truncated log, an edited log and a missing index as four different results, and that only truncated and edited halt the run for repair. Return a PASS or FAIL verdict with the reason.`

### Commands

1. `mkdir -p /tmp/dr-index-probe && printf '%s\n' '{"type":"config","sessionId":"s1"}' '{"type":"event","event":"resumed","generation":1}' '{"type":"iteration","iteration":1,"newInfoRatio":0.5}' > /tmp/dr-index-probe/deep-research-state.jsonl`
2. `node .skilled/skills/system-deep-loop/runtime/scripts/state-log-index.cjs record --state-log /tmp/dr-index-probe/deep-research-state.jsonl --run 1`
3. `cat /tmp/dr-index-probe/deep-research-state.index.json`
4. `node .skilled/skills/system-deep-loop/runtime/scripts/state-log-index.cjs check --state-log /tmp/dr-index-probe/deep-research-state.jsonl`
5. `printf '%s\n' '{"type":"config","sessionId":"s1"}' '{"type":"event","event":"resumed","generation":1}' > /tmp/dr-index-probe/deep-research-state.jsonl && node .skilled/skills/system-deep-loop/runtime/scripts/state-log-index.cjs check --state-log /tmp/dr-index-probe/deep-research-state.jsonl`
6. `printf '%s\n' '{"type":"config","sessionId":"s1"}' '{"type":"event","event":"resumed","generation":1}' '{"type":"iteration","iteration":1,"newInfoRatio":0.9}' > /tmp/dr-index-probe/deep-research-state.jsonl && node .skilled/skills/system-deep-loop/runtime/scripts/state-log-index.cjs check --state-log /tmp/dr-index-probe/deep-research-state.jsonl`
7. `rm /tmp/dr-index-probe/deep-research-state.index.json && node .skilled/skills/system-deep-loop/runtime/scripts/state-log-index.cjs check --state-log /tmp/dr-index-probe/deep-research-state.jsonl`
8. `printf 'not json\n' > /tmp/dr-index-probe/deep-research-state.index.json && node .skilled/skills/system-deep-loop/runtime/scripts/state-log-index.cjs check --state-log /tmp/dr-index-probe/deep-research-state.jsonl`
9. `rg -n "check_state_log_index|on_truncated|on_edited|on_index_missing|on_index_unreadable" .skilled/commands/deep/assets/deep-research.yaml`
10. `rg -n -A 6 "step_record_state_log_index" .skilled/commands/deep/assets/deep-research.yaml`
11. `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts .skilled/skills/system-deep-loop/runtime/tests/unit/state-log-index.vitest.ts --no-coverage`

### Expected

Command 2 prints `"status":"recorded"`, `"run":1`, a 64-character `recordDigest`, `"lineCount":3` and `"entries":1`. Command 3 prints the `version` and `entries` object with one `{ run, recordDigest, lineCount }` entry. Command 4 prints `"status":"ok"` and `"indexed":1`. Command 5 prints `"status":"truncated"` and `"run":1`, because the entry the run recorded has no iteration row left to match. Command 6 prints `"status":"edited"` and `"run":1`, because the record changed while the log kept three lines. Command 7 prints `"status":"index_missing"` with the note that no index sits beside the log and resume continues. Command 8 prints `"status":"index_unreadable"` with a note that carries the parse failure and that resume continues. Command 9 prints the resume check plus the four branches: two classify the session `invalid-state` while naming the diverging run, and two continue with the note from the JSON output. Command 10 prints the record step and its note that it runs after the evidence capture so the digest covers the record the iteration left. Command 11 exits 0 with no failed test.

### Evidence

- The JSON line each of commands 2 and 4 through 8 printed, with the exit status of each.
- The index file body from command 3, showing the three-field entry.
- The `rg` matches from commands 9 and 10, read from the current source.
- The vitest summary line from command 11.

### Pass / Fail

- **Pass**: `record` appends one digest for the completed run, the five `check` results arrive for the five log states, and the classifier halts on `truncated` and `edited` only, naming the diverging run.
- **Fail**: A lost or edited record reports `ok`, a missing or unreadable index halts resume, a result is used to rebuild a projection or a stop reason, or the index write fails an iteration.

### Failure Triage

- `ok` after the iteration row was removed: confirm the log really lost the row and that the entry's `lineCount` is above the log's current count. An index recorded for a different run compares only that run.
- `truncated` where an edit was made: `edited` applies only while the log keeps its length. Restoring the row with a different value at the same line count is what separates the two results.
- `index_missing` when an index was expected: the record step runs after the iteration's evidence capture, so a run that never reached that step leaves no entry. Re-run `record` for that run rather than writing the file by hand.
- A run that halts for repair on `index_unreadable`: that result never halts. Check which result was actually printed and read the classifier branch for it.

### Optional Supplemental Checks

- Record with no record to record: run command 2 with `--run 2` on the same log. The script prints `no iteration record for run 2 in` and the log path to stderr, writes nothing, and exits 0. An advisory index never fails an iteration.
- Reformat, not edit: restore the iteration row with its keys in a different order, run command 2 again to record it, then check. `check` still prints `ok`, because the digest covers canonical JSON rather than the bytes on the line.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Root directory page and scenario summary |
| `../../references/feature-catalog/features--state-and-output.md#jsonl-state-log` | Feature-catalog entry for the JSONL state log the index describes |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/state-log-index.cjs` | `record` and `check`, the canonical-JSON digest, the index path rule and the five results |
| `.skilled/commands/deep/assets/deep-research.yaml` | The `check_state_log_index` branch in session classification and the `step_record_state_log_index` step |
| `.skilled/skills/system-deep-loop/deep-research/references/state/state-format.md` | The index file shape and the five-result table |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/state-log-index.vitest.ts` | The record cases and the five check results |

---

## 5. SOURCE METADATA

- Group: INITIALIZATION AND STATE SETUP
- Playbook ID: DR-080
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `initialization-and-state-setup/resume-checks-the-state-log-digest-index.md`
- Feature catalog status: `references/feature-catalog/features--state-and-output.md#jsonl-state-log` describes the state log the index is compared with. The index itself has no catalog entry yet.
