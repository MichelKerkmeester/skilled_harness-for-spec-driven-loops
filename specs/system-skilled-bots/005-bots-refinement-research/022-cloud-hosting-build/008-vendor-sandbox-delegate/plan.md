---
title: "Implementation Plan: Phase 8: vendor-sandbox-delegate"
description: "An opt-in delegated executor for PR bots: start a vendor cloud task, poll it to a bounded end, and map its pull request back through intake."
trigger_phrases:
  - "vendor sandbox delegate plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 8: vendor-sandbox-delegate

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime, the vendor CLIs through `child_process` |
| **Framework** | The 001 harness adapters, moved into the runtime as `delegate.ts` |
| **Storage** | The run record's evidence gains `vendorTaskId`, `vendorUrl` and `vendorBranch` |
| **Testing** | vitest with the 001 fakes first on PATH and a fake clock |

### Overview
Dispatch sends a bot with `executor.delegate` to `delegate.ts` instead of a local executor. It starts the task, writes the id and URL into the record, polls to an end and releases the lease. Intake maps the vendor's pull_request event back to the run by branch.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 001, 004 and 007 are merged
- [ ] The baseline vitest count is recorded in `goal.md`

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` is Met
- [ ] `(cd $R && npx vitest run --no-coverage)` reports 0 failed and typecheck exits 0
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A delegated executor behind the existing dispatch seam, with a config switch and a callback through intake.

### Key Components
- **`delegate.ts`**: Vendor adapters from 001, polling, end states
- **Dispatch route**: Picks local or delegated
- **Intake mapping**: Branch to run for pull_request events

### Data Flow
Fire to lease to `delegate.ts` to vendor CLI to record evidence to poll to end. Later: GitHub event to tunnel to intake to the run's delivery.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| Intake event adapters | Normalise GitHub events | gain one mapping | The intake suite prints 0 failed |
| Approval digest | Covers BOT.md and config | covers `delegate` too | The approval suite prints 0 failed |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and copies the 001 fakes into the test path. Implementation adds the field, the switch, the delegate path and the intake mapping. Verification runs the argv check, the old-bot check and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Each vendor through its fake, timeout, disabled switch, argv | vitest |
| Integration | A pull_request event mapped to the run | vitest through the intake handler |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 001, 004 and 007 merged | Internal | Planned | No adapters, no tunnel, no PR shape |
| A passing live spike | External | Operator action OA6 | The switch stays off |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A non-delegated bot's dispatch changes.
- **Procedure**: Revert with `git revert <sha>`; with the switch off no delegated path runs.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 001, 004 and 007 merged | Implementation |
| Implementation | Setup baselines | Verification |
| Verification | Implementation | 009-approval-narrowing |
<!-- /ANCHOR:phase-deps -->

---
