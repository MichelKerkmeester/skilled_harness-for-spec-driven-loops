---
title: "Implementation Plan: Phase 27: safety-layer-fixes"
description: "Fix the eleven confirmed safety-layer defects in the bots runtime library with one small change at each producer and one regression test per fix. Each change fails closed and leaves the existing contracts in place."
trigger_phrases:
  - "safety layer fixes plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 27: safety-layer-fixes

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node, ESM |
| **Framework** | None, the bots runtime library |
| **Storage** | JSON state files under the state root, plus the shared state service in shared mode |
| **Testing** | vitest (`npm test` in the bots runtime) |

### Overview
Each defect is fixed where its behavior is produced: the sandbox reports a started remote command, the gateway counts settled spend and cut-off calls, dispatch takes the approved config, the bundle import fast-forwards only, and the runner and bridge stop work after a lost lease or claim. Every fix gets one vitest case that fails without it.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `npm test` in `.skilled/skills/system-skilled-bots/runtime` prints `0 failed`, and `npm run typecheck` exits 0
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Monolith library: one runner process drives dispatch, the gateway and the sandbox adapters.

### Key Components
- **Runner (`runner.ts`)**: owns the approval spend and release, the lease, the run control loop and the pull request step.
- **Gateway (`gateway.ts`)**: holds per-call room on the cap and records what each call cost.
- **Sandbox (`sandbox.ts`)**: runs the executor in a provider machine and brings its commits back.
- **Bridge (`bridge.ts`)**: claims queued runs from the shared service and runs them on this host.

### Data Flow
The runner reads and approves the checkout config, then dispatch picks the host, gateway or sandbox route. A sandbox run returns a bundle the host imports. The gateway ledger and run records feed the rolling spend window after the record lands.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `sandbox.ts` remote exec and `applyHostBundle` | Starts the provider command and imports its commits | update | `sandbox.vitest.ts` cases for the start report and the fast-forward refusal |
| `gateway.ts` `reserveCall` and `forward` | Holds room and records spend | update | `gateway.vitest.ts` cases for settled spend and a cut-off call |
| `dispatch.ts` `dispatchHeadless` | Chooses the route | update | `dispatch.vitest.ts` case for an unreadable run-tree config |
| `runner.ts` approval release, lease renewal, PR step, side write, spend window | Consumes all of the above | update | `runner` and `shared-lease` cases |
| `bridge.ts` claim renewal and manual run | Runs claimed jobs | update | `bridge.vitest.ts` cases |
| `definition.ts` gateway checks | Parses BOT.md | update | `definition.vitest.ts` case |
| `spend-window.ts` `windowSpend` | Sums spend | update | `spend-window.vitest.ts` case |

Required inventories:
- Same-class producers: `rg -n "onSpawn" lib/` lists every child-start report, and only the fake sandbox provider and the local spawns produce one.
- Consumers of changed symbols: `rg -n "dispatchHeadless|reserveCall|applyHostBundle|evaluateSpendWindow" lib/ tests/` before each edit.
- Algorithm invariant: settled spend plus live holds never exceeds the cap at the moment a hold is taken, and host state changes only by a fast-forward from the run's starting commit.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline test and typecheck results in the worktree. Implementation makes the eleven fixes in `tasks.md` order, each with its regression test. Verification reruns the bots suite, the deep-loop suite and both typechecks and compares them with the baseline.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `reserveCall`, `windowSpend`, definition parsing, bundle import | vitest |
| Integration | Runner approval release with a sandbox provider, gateway over loopback, bridge claim loss | vitest with the fake providers and the in-process state service |
| Manual | None: every path is reachable from a test | - |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Shared state service `getState`/`writeState` | Internal | Green | The shared spend entries could not be stored |
| system-deep-loop executor audit | Internal | Green | Unchanged; its suite is rerun as a guard |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a regression in the bots or deep-loop suite after merge, or a bot that can no longer run on a correct setup.
- **Procedure**: `git revert` the merge commit on main; every change is code and tests, with no state migration.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Worktree provisioned | Implementation |
| Implementation | Baseline recorded | Verification |
| Verification | All eleven fixes | Merge |
<!-- /ANCHOR:phase-deps -->

---
