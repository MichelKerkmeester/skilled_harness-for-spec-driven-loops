---
title: "Implementation Plan: Phase 15: own-run-sandboxes"
description: "A sandbox provider interface with a local fake and E2B and Daytona adapters, running one bot run per fresh sandbox, off by default."
trigger_phrases:
  - "own run sandboxes plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 15: own-run-sandboxes

<!-- SPECKIT_LEVEL: 3 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime, provider HTTP APIs |
| **Framework** | The dispatch path, the 007 push step, the 006 helper and the 010 gateway |
| **Storage** | None on the host beyond the run record; the sandbox holds the clone |
| **Testing** | vitest with the local fake provider and loopback fakes of the two vendor APIs |

### Overview
Dispatch sends a bot with `sandbox.provider` set to `sandbox.ts`, which creates a sandbox, clones the repository at the run's base, injects run-scoped tokens only, runs the executor, downloads new commits for the 007 step and destroys the sandbox in a finally block.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] 007, 011 and 014 are merged. Evidence: all three are on main.
- [x] The baseline vitest count is recorded in `goal.md`. Evidence: goal log row `Baseline`: whole suite recorded at `7ab50d2a19a`, which lacks this phase: 3,462 passed, 1 skipped, 0 failed. It was not run by this phase's builder.

### Definition of Done
- [x] Every row of `acceptance-criteria.md` is Met. Evidence: every row in `acceptance-criteria.md` reads Met.
- [x] `(cd $R && npx vitest run --no-coverage)` reports 0 failed and typecheck exits 0. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, `npm run typecheck` exit 0.
- [x] The ADR below is Accepted. Evidence: the ADR reads Accepted.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A provider interface with a fake for tests and thin vendor adapters, bracketing each run in create and destroy.

### Key Components
- **`sandbox.ts`**: Interface and sandboxed dispatch
- **`sandbox-fake.ts`**: Temp directory and child process
- **Vendor adapters**: E2B and Daytona over HTTP

### Data Flow
Fire to create to clone to inject run tokens to exec to download commits to 007 push to destroy.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| 007 push step | Pushes new commits | fed from the sandbox download | The pull-request suite prints 0 failed |
| 010 gateway | Holds model keys | issues the sandbox's run token | The gateway suite prints 0 failed |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline. Implementation adds the interface, the fake, the sandboxed path, the adapters and the bounds. Verification runs the isolation and destroy cases and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Integration | End to end on the fake, isolation, destroy on failure, bound | vitest |
| Contract | Adapter request shapes | vitest with loopback fakes |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 007, 011 and 014 merged | Internal | Planned | No push, no gateway or egress, no control plane |
| A vendor account | External | Operator action OA10 | Only live adapters wait |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: An ordinary bot's dispatch changes, or a sandbox outlives its run in a test.
- **Procedure**: Revert with `git revert <sha>`; with no provider set nothing is sandboxed.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 007, 011 and 014 merged | Implementation |
| Implementation | Setup baselines | Verification |
| Verification | Implementation | Phase close |
<!-- /ANCHOR:phase-deps -->

---

<!-- ANCHOR:dependency-graph -->
## L3: DEPENDENCY GRAPH

```
SandboxProvider ──► sandbox-fake ──► sandboxed dispatch ──► 007 push
        │                                   ▲
        └──► e2b / daytona adapters ────────┘
```

### Dependency Matrix

| Component | Depends On | Produces | Blocks |
|-----------|------------|----------|--------|
| SandboxProvider | None | Interface | Fake, adapters |
| sandbox-fake | SandboxProvider | Test provider | Sandboxed dispatch |
| Sandboxed dispatch | Fake, 006, 007, 010 | Pushed branch | None |
| Vendor adapters | SandboxProvider | Live providers | None |
<!-- /ANCHOR:dependency-graph -->

---

<!-- ANCHOR:critical-path -->
## L3: CRITICAL PATH

1. **Interface and fake** - 3 days - CRITICAL
2. **Sandboxed dispatch with tokens and destroy** - 5 days - CRITICAL
3. **Adapters and bounds** - 5 days - CRITICAL

**Total Critical Path**: About 13 working days

**Parallel Opportunities**:
- The two vendor adapters can be built at the same time once the interface exists
<!-- /ANCHOR:critical-path -->

---

<!-- ANCHOR:milestones -->
## L3: MILESTONES

| Milestone | Description | Success Criteria | Target |
|-----------|-------------|------------------|--------|
| M1 | Fake path works | A fixture run completes in the fake | End-to-end case passes | After the dispatch task |
| M2 | Isolation proven | No host state inside | Isolation case passes | After the token task |
| M3 | Ready to merge | All criteria Met | Suite 0 failed | Verification |
<!-- /ANCHOR:milestones -->

---

## L3: ARCHITECTURE DECISION RECORD

### ADR-001: One provider interface with a local fake, vendors as thin adapters

**Status**: Accepted

**Context**: Two vendors with different APIs, no account available to the build, and a need to prove isolation locally.

**Decision**: Define `SandboxProvider`, prove the whole path on a local fake, and keep each vendor adapter to request mapping tested against recorded shapes.

**Consequences**:
- The build needs no account and no spend
- The fake cannot prove vendor isolation itself; that stays a property of the vendor, named in ARCHITECTURE.md

**Alternatives Rejected**:
- Building against one vendor SDK directly: ties the design to one vendor and needs an account to test

---

## L3: AI EXECUTION PROTOCOL

### Pre-Task Checklist
1. Confirm the build runs in this phase's own worktree, `*-r022-015`, never in the coordinator's checkout.
2. Read `spec.md`, this plan and `tasks.md`, and find the first open task.
3. Confirm every phase in the Setup row of L2: PHASE DEPENDENCIES has merged.
4. Confirm no task needs a real account, VM or spend; each external surface has its fake.

### Execution Rules

| Rule | Description |
|------|-------------|
| TASK-SEQ | Run tasks in the order `tasks.md` lists them |
| TASK-SCOPE | Change only the files in spec.md's Files to Change; note anything else as a follow-up |
| TASK-VERIFY | Mark a task `[x]` only after its Verify command printed the stated result |
| TASK-SAFE | Never add a bypass or skip-permission flag to any executor command |

### Status Reporting Format
One line per task in `goal.md` section 4: the task id, Done or Blocked, and the verify command's observed output.

### Blocked Task Protocol
A task that needs an operator action is marked `[B]` with the action's id from the parent spec (for example OA10), its fake-backed part is finished, and the phase reports the block instead of working around it.

---
