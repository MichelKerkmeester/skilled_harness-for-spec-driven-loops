---
title: "Implementation Plan: Phase 1: deep-loop-runtime-fixes"
description: "Seven small fixes in the deep-loop runtime scripts, each written by a DeepSeek Flash max worker through the quota failover helper and proven by a vitest case that fails before the fix."
trigger_phrases:
  - "deep loop runtime fixes plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: deep-loop-runtime-fixes

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS scripts |
| **Framework** | None |
| **Storage** | Files: Vibe homes, ledger frame files |
| **Testing** | vitest, run from `.skilled/skills/system-deep-loop/runtime` |

### Overview
The plan changes five runtime scripts under `.skilled/skills/system-deep-loop/runtime/scripts/`. Each fix is one brief to a DeepSeek Flash max worker through the quota failover helper, and the orchestrator confirms each one with its vitest case and a revert check. The six deep-loop suites close the phase.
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
- [ ] `npx vitest run --no-coverage` over the six suites prints no failure and at least 318 passed
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
### Pattern
Targeted in-place fixes

### Key Components
- **`lib/vibe-account-home.cjs`**: owns the sign-in copy in and out of a Vibe home; gains `clearVibeSignIn` and a lock around `copyBackIfNewer`.
- **`fanout-run.cjs`**: the lineage attempt `finally` calls the clear after copy-back; `readLineageLedgerEvents` checks the hash chain.
- **`quota-failover-run.cjs`**: reads the Vibe export before a success return and guards copy-back.
- **`lib/quota-account-state.cjs`** and **`phased-folder.cjs`**: one parser and one path check.

### Data Flow
A pool home's sign-in is seeded into the run home, the run may refresh it, copy-back returns a newer token to the pool under the lock, then the run home's sign-in files are removed. Ledger frames are read in sequence order and each one must chain from the one before it.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES
| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `copyBackIfNewer` | Producer of the pool token write | update | `rg -n 'copyBackIfNewer' .skilled/skills/system-deep-loop/runtime/scripts` lists both call sites |
| `seedVibeHome` callers | Write the sign-in into a run home | unchanged | Each attempt seeds again, so clearing after an attempt never starves a retry |
| `readLineageLedgerEvents` consumers | Lane admission counts | unchanged | `fanout-record-admission.vitest.ts` passes |
| `parseResetInMs` consumers | `exhaustedUntilMs` hold time | unchanged | `quota-account-state.vitest.ts` passes |
| `locateCandidate` callers | `resolve` and `--apply` | unchanged | `phased-folder.vitest.ts` passes |

Algorithm invariants: a frame backs a row only when it and every frame before it chain from the genesis hash; a reset unit is read only when no letter follows it.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES
<!-- FILL: Point to `tasks.md` and name the three phases in one line. GOOD: Setup reads `scripts/rotate-logs.sh` and counts the archives. Implementation adds `--keep` to `scripts/rotate-logs.sh`. Verification runs `scripts/rotate-logs.sh --keep 3` and counts 3. WEAK: See tasks. -->

Setup records the 318-test baseline. Implementation lands the seven fixes with one test each. Verification reruns the six suites and reverts each fix once to see its test fail. The ordered work is in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY
| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | One case per REQ-001 to REQ-007 | vitest |
| Integration | The six deep-loop suites, fan-out admission over hand-built chained frames, and a scan of every real lineage ledger under `specs/` | vitest, node |
| Manual | Revert each fix and rerun its case to see it fail | git stash of one hunk, vitest |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES
| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Pooled Vibe route `vibe-a-m5flash`, `vibe-b-m5flash` | External | Green | Fixes are written inline instead |
| `acquireWriterLock` in `lib/cli-guards.cjs` | Internal | Green | REQ-003 needs its own lock helper |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN
- **Trigger**: a deep-loop suite fails after the change, or a live fan-out lane loses its admission backing.
- **Procedure**: revert the phase commit with `git revert <sha>`; no data migration is involved.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES
```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup baseline of 318 passing tests | Verification |
| Verification | Every fix landed | Phase close |
<!-- /ANCHOR:phase-deps -->

---

