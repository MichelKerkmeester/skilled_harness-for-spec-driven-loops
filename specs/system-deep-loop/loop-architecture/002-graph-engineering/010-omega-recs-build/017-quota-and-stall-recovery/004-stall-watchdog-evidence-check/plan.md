---
title: "Implementation Plan: Phase 4: stall-watchdog-evidence-check"
description: "Join every recorded stall_detected warning to its lineage's later outcome with a read-only script, write the counts and a go or no-go on a kill-and-requeue follow-up, and change no runtime file."
trigger_phrases:
  - "stall watchdog evidence check plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: stall-watchdog-evidence-check

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Python 3 standard library |
| **Framework** | None |
| **Storage** | Read-only JSONL ledgers |
| **Testing** | Count reconciliation against the measured `rg` totals |

### Overview
A throwaway script in `scratch/` joins each `stall_detected` row to the same label's next terminal row. The counts and a go or no-go go into `evidence/stall-report.md`. The proof is that bucket counts sum to the measured warning total.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] The measured totals are recorded in `spec.md`

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `python3 -I scratch/stall-join.py` prints bucket counts summing to the warning total
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Read-only ledger join

### Key Components
- **`scratch/stall-join.py`**: walks each ledger in order and keeps, per label, the open warning until a terminal row or the next `started` row closes it.
- **`evidence/stall-report.md`**: the only lasting output; without it the go or no-go has no record.

### Data Flow
Ledger lines go in order through the join. Each warning ends in one bucket with its time to outcome. The script prints totals, and the report copies them with the method.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

N/A: this phase changes no runtime surface. `startLineageStallWatchdog` and every ledger stay as they are.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reruns the measured `rg` counts and lists the terminal event names in the ledgers. Implementation writes `scratch/stall-join.py`, runs it and writes `evidence/stall-report.md` with the buckets, times and the go or no-go. Verification checks that the buckets sum to the warning total, that a rerun prints the same counts and that only this packet changed. The ordered work is in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | N/A: a one-off script, checked by reconciliation instead | None |
| Integration | Bucket sum equals the `rg` warning total | `python3 -I` and `rg -c` |
| Manual | Spot-check three warnings by hand in their ledgers | Terminal |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `rg` and `python3` | Internal | Green | No join can run |
| Ledgers under `specs/` | Internal | Green | Fewer ledgers shrink the sample |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The report's counts do not reconcile with the `rg` totals.
- **Procedure**: Delete `evidence/stall-report.md` and rerun; nothing outside the packet changed.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | A kill-and-requeue follow-up packet |
<!-- /ANCHOR:phase-deps -->

---
