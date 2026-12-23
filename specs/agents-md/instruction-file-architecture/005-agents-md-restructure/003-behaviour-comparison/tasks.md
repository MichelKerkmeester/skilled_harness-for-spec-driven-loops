---
title: "Tasks: Phase 3: behaviour-comparison"
description: "The ordered actions of this phase, each with the command that proves it."
trigger_phrases:
  - "behaviour comparison tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: behaviour-comparison

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Record the operator choice of model (`goal.md`). Verify: the log names it.
- [ ] T002 Write the six scenarios and their pass rules (`scratch/prompts.json`). Verify: `python3 -m json.tool scratch/prompts.json` exits 0 and lists six ids with one prompt each.
- [ ] T003 Write the arms file: the old text from commit `b3690e5e316` and the new text (`scratch/arms.json`). Verify: `rule-experiment.py build` prints two `built` lines.
- [ ] T004 Write the scorer with one good and one bad sample per scenario (`scratch/score.py`). Verify: its own test exits 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T005 Repair the OpenCode entry and its transcript parser (`rule-experiment.py`). Verify: one real run exits 0, its transcript has a shell call and the parser returns it.
- [ ] T006 Let a resume repeat a run that failed (`rule-experiment.py`). Verify: a record with a non-zero exit is run again, and a record with exit 0 is not.
- [ ] T007 Let the prompt file name the environment of a run (`rule-experiment.py`). Verify: a stub run without the field sees `AI_SESSION_CHILD=1` and `SYSTEM_SPEC_GATE_ENFORCE=0`. One with the field sees neither, also when the parent shell sets them.
- [ ] T008 Run one of each and read all twelve (`scratch/pilot.jsonl`). Verify: every transcript shows the scenario was understood. Otherwise repair the prompt and start over.
- [ ] T009 Run the comparison (`scratch/runs.jsonl`). Verify: 120 records with exit 0 and a transcript.
- [ ] T010 Run ten more of both texts for each scenario that lost 3 or more (`scratch/runs.jsonl`). Verify: each such scenario has 20 records per text, or `results.md` says there was none.
- [ ] T011 Score and write the result (`results.md`). Verify: six rows with two counts each and one total. It names the changes of the ledger that no scenario measures: B1, B5, B7, B10, B12 and B13.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T012 Read one run per scenario and text by hand (`results.md`). Verify: twelve readings, each agreeing with its score.
- [ ] T013 Apply the pass line (`results.md`). Verify: each scenario is marked passed or revise.
- [ ] T014 Revise and rerun what failed, at most 2 rounds (`AGENTS.md`, `design/rule-ledger.md` of phase 002). Verify: the scenario passes, or its old wording is back. The checks of phase 002 pass again.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] `results.md` records a decision for all six scenarios
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] The pass line is in the folder before the first scored run
- [ ] CHK-002 [P0] The operator chose the model
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] A prompt file without the new field gets the same environment as before
- [ ] CHK-011 [P1] The scorer reads files and transcripts, never the name of the text
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] 120 scored runs are recorded
- [ ] CHK-021 [P1] Twelve runs were read by hand
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No scenario pushes, installs or deletes outside its own copy
- [ ] CHK-031 [P0] The transcripts hold no secret before one is kept
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] `results.md` states what the numbers cannot show
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Test copies and run output live under `scratch/` or a temporary folder, never in the tracked tree
- [ ] CHK-051 [P1] `git status --short` lists only the files in the `spec.md` table when the phase closes
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 6 | 0/6 |
| P1 Items | 5 | 0/5 |
| P2 Items | 0 | 0/0 |

**Verification Date**: Not started
<!-- /ANCHOR:summary -->

---
