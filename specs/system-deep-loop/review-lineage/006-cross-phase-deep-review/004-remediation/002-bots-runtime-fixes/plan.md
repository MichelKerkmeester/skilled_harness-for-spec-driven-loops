---
title: "Implementation Plan: Phase 2: bots-runtime-fixes"
description: "Eight bots runtime fixes, each written by a DeepSeek Flash max worker and proven by a vitest case that fails before the fix. The spend cap fix keys a bridged run's ledger by its ready-run id and mirrors its spend through lease renewals."
trigger_phrases:
  - "bots runtime fixes plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: bots-runtime-fixes

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript run by Node's type stripping, plus one CommonJS CLI |
| **Framework** | None |
| **Storage** | SQLite in the state service, ledger files on each host |
| **Testing** | vitest, run from `.skilled/skills/system-skilled-bots/runtime` |

### Overview
The plan changes the gateway, bridge, state service, runner and sandbox under `.skilled/skills/system-skilled-bots/runtime/`, plus two comments. Each fix is one brief to a DeepSeek Flash max worker through the quota failover helper, and the orchestrator confirms each one with its vitest case and a revert check. The nine bots suites close the phase.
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
- [ ] `npx vitest run --no-coverage` over the nine suites prints no failure and at least 242 passed
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
### Pattern
Targeted in-place fixes

### Key Components
- **`lib/gateway.ts`**: `GatewayRoute` gains an optional `ledgerKey` that `ledgerKeyFor` honors first, and a helper raises a ledger's settled spend to a floor.
- **`lib/bridge.ts`**: passes `ready-<readyId>` as the ledger key, raises the local ledger to the claim's `spentUsd` before `runBot`, and sends the ledger's `spentUsd` with each `/v1/renew`.
- **`state-service/server.ts`**: a `spent_usd` column on `ready_runs`, added at start when absent, kept at the highest finite non-negative value a renewal sends, and returned in the claim view. It imports `SHARED_LEASE_TERM_MS` instead of defining it.
- **`lib/runner.ts`**: threads `ledgerKey` from the `runBot` input to the route, refuses a failed resumed-tree or new-tree run-state write, and evaluates the spend window with `otherHosts: null` when the shared spend write is refused.
- **`lib/sandbox.ts`**: checks the host branch with `git symbolic-ref` before the fast-forward.

### Data Flow
A host claims a ready run and reads the highest spend any host renewed for it. It raises its local `ready-<readyId>` ledger to that value and runs the bot against that ledger. Every renewal sends the ledger's current spend, and the service keeps the maximum, so a host that re-claims the run starts from the spend already made.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES
| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `ledgerKeyFor` | Producer of the ledger key per route | update | `gateway.vitest.ts` case for a route with `ledgerKey` |
| `ledgerKeyFor` callers without `ledgerKey` | Queued requests and direct runs | unchanged | existing `gateway.vitest.ts` cases pass |
| `/v1/renew` and the claim view | Lease renewal and ready-run claim | update | `bridge.vitest.ts` runs against the real server module |
| `writeRunStateFile` call sites | Run-state writes at three points | update two | `shared-lease.vitest.ts` case per site, behind a proxy that fails one chosen write of the real state service |
| `applyHostBundle` | Host fast-forward after a sandbox run | update | `sandbox.vitest.ts` case on a wrong branch |
| Spend window evaluation | Pauses a bot past its window cap | update | `shared-lease.vitest.ts` case on a refused write, through the same proxy |

Algorithm invariants: a stored ready-run spend never decreases, and a local ledger floor never lowers a ledger already above it.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES
Setup records the 242-test baseline. Implementation lands the eight fixes, with one test per behavior fix. Verification reruns the nine suites and reverts each behavior fix once to see its test fail. The ordered work is in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY
| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | One case per REQ-001 to REQ-004 | vitest |
| Integration | Bridge renewal and claim against the real state-service module, the nine bots suites | vitest |
| Manual | Revert each fix and rerun its case to see it fail | git stash of one hunk, vitest |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES
| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| DeepSeek Flash max through `quota-failover-run.cjs` | External | Green | Fixes are written inline instead |
| `better-sqlite3` in the state service | Internal | Green | REQ-001 needs another store for the spend value |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN
- **Trigger**: a bots suite fails after the change, or a renewal against a live state service is refused.
- **Procedure**: revert the phase commit with `git revert <sha>`. The added `spent_usd` column is harmless to the old code, so no data migration is needed.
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
| Implementation | Setup baseline of 242 passing tests | Verification |
| Verification | Every fix landed | Phase close |
<!-- /ANCHOR:phase-deps -->
