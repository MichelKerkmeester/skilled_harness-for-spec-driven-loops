---
title: "Tasks: Phase 4: stall-watchdog-evidence-check"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "stall watchdog evidence check tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: stall-watchdog-evidence-check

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

Commands run from the repository root. `S` is `scratch/stall-join.py` and `E` is `evidence/stall-report.md`, both inside this packet.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Rerun the measured warning and ledger counts (`spec.md`). Verify: the three `rg` commands in `spec.md` print totals, written in this task line beside the measured 264 and 419.
- [ ] T002 List the terminal event names the join closes on (`scratch/events.txt`). Verify: `rg -o '"event":"(completed|failed|stopped|started)"' --no-ignore -g 'observability-events.jsonl' specs | sort | uniq -c` prints all four names.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Write the read-only join with the four buckets and an `unattributed` count (`scratch/stall-join.py`). Verify: `python3 -I scratch/stall-join.py` exits 0 and prints the bucket counts.
- [ ] T004 Write the report with method, buckets, median and 90th-percentile time to outcome and the go or no-go (`evidence/stall-report.md`). Verify: `rg -n '^## ' evidence/stall-report.md` prints Method, Buckets, Timing and Decision.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T005 Reconcile the bucket sum with the warning total (`evidence/stall-report.md`). Verify: the bucket counts in the report sum to the T001 warning total.
- [ ] T006 Rerun the join (`scratch/stall-join.py`). Verify: a second `python3 -I scratch/stall-join.py` prints the same counts as T003.
- [ ] T007 Confirm nothing outside the packet changed (`.`). Verify: `git status --short` lists paths only under this packet folder.
- [ ] T008 Delete the throwaway script (`scratch/stall-join.py`). Verify: `ls scratch` lists only `.gitkeep` and `events.txt`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] `evidence/stall-report.md` states Go or No-go with the counts behind it
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance**: See `acceptance-criteria.md`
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

- [ ] CHK-001 [P0] Requirements documented in spec.md
- [ ] CHK-002 [P1] The operator approved the run
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The script opens every ledger read-only
- [ ] CHK-011 [P1] A malformed line is counted and skipped
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met
- [ ] CHK-021 [P0] Bucket sum equals the warning total
- [ ] CHK-022 [P1] Three warnings spot-checked by hand
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P1] The report quotes labels and counts only
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The parent map's 004 row matches the report's decision
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] `scratch/stall-join.py` is deleted before close
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 4 | 0/4 |
| P1 Items | 6 | 0/6 |
| P2 Items | 0 | 0/0 |

**Verification Date**: Not yet verified (planning only)
<!-- /ANCHOR:summary -->

---
