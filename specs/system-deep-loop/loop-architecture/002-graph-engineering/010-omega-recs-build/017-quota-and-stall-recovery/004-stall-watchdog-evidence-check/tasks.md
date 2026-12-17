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

- [x] T001 Rerun the measured warning and ledger counts (`spec.md`). Verify: the three `rg` commands in `spec.md` print totals, written in this task line beside the measured 264 and 419. Evidence: 175 warned ledgers, 419 ledgers by `rg`, 264 warnings, the same as measured.
- [x] T002 List the terminal event names the join closes on (`scratch/events.txt`). Verify: `rg -o '"event":"(completed|failed|stopped|started)"' --no-ignore -g 'observability-events.jsonl' specs | sort | uniq -c` prints all four names. Evidence: `scratch/events.txt` lists completed 1172, failed 520, started 1820, stopped 50.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Write the read-only join with the four buckets and an `unattributed` count (`scratch/stall-join.py`). Verify: `python3 -I scratch/stall-join.py` exits 0 and prints the bucket counts. Evidence: exit 0, buckets completed 160, failed 86, stopped 2, no terminal row 16.
- [x] T004 Write the report with method, buckets, median and 90th-percentile time to outcome and the go or no-go (`evidence/stall-report.md`). Verify: `rg -n '^## ' evidence/stall-report.md` prints Method, Buckets, Timing and Decision. Evidence: the report holds Method, Buckets, Timing and Decision.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T005 Reconcile the bucket sum with the warning total (`evidence/stall-report.md`). Verify: the bucket counts in the report sum to the T001 warning total. Evidence: 160 + 86 + 2 + 16 = 264.
- [x] T006 Rerun the join (`scratch/stall-join.py`). Verify: a second `python3 -I scratch/stall-join.py` prints the same counts as T003. Evidence: `diff` of two runs printed nothing.
- [x] T007 Confirm nothing outside the packet changed (`.`). Verify: `git status --short` lists paths only under this packet folder. Evidence: only `evidence/` and `scratch/events.txt` in this packet were untracked, besides the never-committed `.cursor/` and `.dsh/`.
- [x] T008 Delete the throwaway script (`scratch/stall-join.py`). Verify: `ls scratch` lists only `.gitkeep` and `events.txt`. Evidence: `ls -a scratch` printed `.gitkeep` and `events.txt`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] `evidence/stall-report.md` states Go or No-go with the counts behind it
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

- [x] CHK-001 [P0] Requirements documented in spec.md
- [x] CHK-002 [P1] The operator approved the run Evidence: operator chose "Build all four" on 2026-12-17.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The script opens every ledger read-only Evidence: the script used `open(path, "r")` only.
- [x] CHK-011 [P1] A malformed line is counted and skipped Evidence: `malformed_lines=0`, the skip branch counted none.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met
- [x] CHK-021 [P0] Bucket sum equals the warning total Evidence: 264 = 264.
- [x] CHK-022 [P1] Three warnings spot-checked by hand Evidence: traced by hand to the next row for the same label. `decision-capture/001` review `luna` ended failed after 41 min, `020-chart-and-diagram-review/002` review `luna` failed after 4 min, `012-deep-research-glm-5-3` `glm-5-3-research` completed after 41 min. Each matches the script bucket rule.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P1] The report quotes labels and counts only
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The parent map's 004 row matches the report's decision Evidence: the parent map row says No-go.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] `scratch/stall-join.py` is deleted before close Evidence: see T008.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 4 | 4/4 |
| P1 Items | 6 | 6/6 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-17
<!-- /ANCHOR:summary -->

---
