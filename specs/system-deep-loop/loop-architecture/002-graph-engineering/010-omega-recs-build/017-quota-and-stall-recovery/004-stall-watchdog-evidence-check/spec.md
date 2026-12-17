---
title: "Feature Specification: Phase 4: stall-watchdog-evidence-check"
description: "The per-lineage stall watchdog has written 264 stall_detected warnings across 175 of 419 fan-out ledgers, and nothing reads them. Nobody knows whether a warned lineage was hung or only slow, so a kill-and-requeue action cannot be justified or ruled out."
trigger_phrases:
  - "stall watchdog evidence check"
  - "phase 4 stall watchdog evidence check"
  - "stall_detected ledger analysis"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: stall-watchdog-evidence-check

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 4 |
| **Predecessor** | 003-quota-pool-registry-and-account-switch |
| **Successor** | 005-account-failover-dispatch |
| **Handoff Criteria** | `evidence/stall-report.md` states, from the ledgers, how warned lineages ended and gives a go or no-go on a kill-and-requeue follow-up |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Recover deep-loop fan-out workers from provider quota and rate-limit stops specification.

**Scope Boundary**: Read-only. The phase reads ledgers and writes a report inside this packet. It changes no runtime file. It depends on no other phase, so it may run first.

**Dependencies**:
- `startLineageStallWatchdog` in `runtime/scripts/fanout-run.cjs` (line 3730), which writes one `stall_detected` row per lineage after the quiet threshold (default 300000 ms, line 2811)
- The `observability-events.jsonl` ledgers under `specs/`

**Deliverables**:
- `evidence/stall-report.md` with the join counts and the go or no-go
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The measured search finds 264 `stall_detected` warnings in 175 of 419 ledgers, recorded between 2026-07-13 and 2026-12-16. The watchdog fires once per lineage and only warns. No report says how many warned lineages later completed, failed or never ended, so any kill-and-requeue rule would be a guess that could kill slow but healthy workers.

### Purpose
Decide from recorded evidence whether a stall warning predicts a hung lineage well enough to act on.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -l --no-ignore -g 'observability-events.jsonl' '"stall_detected"' specs | wc -l; rg --files --no-ignore -g 'observability-events.jsonl' specs | wc -l
     175
     419
$ rg -c --no-ignore -g 'observability-events.jsonl' '"stall_detected"' specs | awk -F: '{s+=$NF} END{print s}'
264
$ rg --no-ignore -g 'observability-events.jsonl' '"stall_detected"' specs | grep -o '"observed_at_iso":"[0-9-]*' | cut -d'"' -f4 | sort | sed -n '1p;$p'
2026-07-13
2026-12-16
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Join each `stall_detected` row to the same ledger's later `completed`, `failed` or `stopped` row for that label.
- Count warned lineages by outcome, by executor kind where the ledger names it and by time from warning to outcome.
- Write the counts, the method and a go or no-go on a kill-and-requeue follow-up to `evidence/stall-report.md`.

### Out of Scope
- Killing or requeuing stalled lineages - this phase only decides whether that follow-up is warranted.
- Changing the 300000 ms default - a threshold change waits on the report's time-to-outcome numbers.
- Ledgers outside `specs/` - scratch runs are not kept and cannot be re-read.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/004-stall-watchdog-evidence-check/scratch/stall-join.py` | Create | Read-only join script, deleted at close |
| `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/004-stall-watchdog-evidence-check/evidence/stall-report.md` | Create | Counts, method and the go or no-go |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The report's total warning count equals the measured 264, or names each ledger added since and the new total. |
| REQ-002 | Every warned lineage falls in exactly one bucket: completed, failed, stopped or no terminal row. |
| REQ-003 | The report ends with a go or no-go on a kill-and-requeue follow-up and the bucket counts that decide it. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The report gives median and 90th-percentile time from warning to terminal row for the completed bucket. |
| REQ-005 | `git status --short` after the phase shows changes only inside this packet folder. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `evidence/stall-report.md` exists and its bucket counts sum to its warning total.
- **SC-002**: The report's last section states `Go` or `No-go` with the counts behind it.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Older rows lack `quiet_ms` and `stall_watchdog_ms` | Time numbers rest on `at` timestamps alone | Use `observed_at_iso` for every row and say so in the method |
| Risk | A label reused across runs in one ledger joins to the wrong outcome | Med | Join only to the first terminal row after the warning and before the next `started` row for that label |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The join reads 419 ledgers in under 60 s on the operator's machine.
- **NFR-P02**: N/A for throughput: the script runs once.

### Security
- **NFR-S01**: The script opens ledgers read-only and writes only inside this packet.
- **NFR-S02**: The report quotes labels and counts, never payload text beyond them.

### Reliability
- **NFR-R01**: A malformed ledger line is counted and skipped, never fatal.
- **NFR-R02**: Rerunning the script on the same ledgers prints the same counts.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a ledger with no `stall_detected` rows adds nothing to any bucket.
- Maximum input: the largest ledger is read line by line, not loaded whole.
- Failure path: a row with no label goes to an `unattributed` count named in the report.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 4/25 | One throwaway script and one report, no runtime file |
| Risk | 2/25 | Read-only |
| Research | 12/20 | The finding is the deliverable |
| **Total** | **18/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- What share of no-terminal-row lineages counts as a go? Decision for the plan: a go needs no-terminal-row warnings to outnumber warnings that later completed.
<!-- /ANCHOR:questions -->

---
