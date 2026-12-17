---
title: "Implementation Plan: Automatic OpenCode Go account failover for single dispatches and fan-out"
description: "Add a shared exhausted-account file and a single-dispatch failover helper on top of the quota pool registry, so opencode and pi calls and fan-out lineages all move to the next OpenCode Go account with quota left."
trigger_phrases:
  - "account failover dispatch plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Automatic OpenCode Go account failover for single dispatches and fan-out

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS in the deep-loop runtime |
| **Framework** | None |
| **Storage** | One JSON file, `~/.local/share/opencode-pools/exhausted.json` |
| **Testing** | Vitest with stub `opencode` and `pi` binaries |

### Overview
A new state module records spent accounts in one shared file. The registry reads it to start lineages past a spent account and writes it on a `quota` failure. A new helper script wraps one opencode or pi call, runs it per account and retries on a usage limit. Tests use stub binaries, and one live call proves the move from the spent Barter account.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `npm test` in the runtime shows no failure outside the four contract-digest tests that fail on origin/main without this change
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Shared library plus a thin CLI wrapper.

### Key Components
- **`quota-account-state.cjs`**: reads and writes the shared marks and computes each hold.
- **`quota-pool-registry.cjs`**: picks a lineage's pool past marked accounts, grants its credential and marks an account.
- **`quota-failover-run.cjs`**: runs one call per account until one answers or every account is spent.

### Data Flow
A call names a model. The helper or the runner asks the registry for that model's pools, skips marked accounts and runs on the first one. A usage-limit reply marks the account in the shared file, and the next attempt, lineage or call reads that mark.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `quota-pool-registry.cjs` `poolForLineage` and `grantFor` | Chooses the pool and the child's credential env | Update: skip marked accounts, pin the dispatched pool, add the pi grant | `tests/unit/quota-pool-registry.vitest.ts` |
| `fanout-run.cjs` dispatch env and `fanout-pool.cjs` quota recovery | Consume the grant and the reroute | Update: share the state file and call the exhaustion hook before a reroute | `tests/unit/fanout-run.vitest.ts -t "quota pool"`, `tests/unit/fanout-pool.vitest.ts` |
| cli-opencode and cli-pi dispatch docs | Tell sessions how to dispatch | Update: name the helper | `rg -n quota-failover-run .skilled/skills/system-cli-orchestration` |

Env precedence invariant: an attempt on a data-home pool never holds `OPENCODE_API_KEY` and always runs `--standalone`, because either would bill another account. The stub binary fails with exit 3 or 4 when either breaks.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | State module, registry and pool hook | Vitest |
| Integration | Helper run end to end with stub binaries, fan-out reroute with a stub executor | Vitest |
| Manual | One live call from the spent Barter account to the proton account | Terminal |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Operator's pi key for the second account | External | Yellow | pi calls run unchanged on the default account until it is written |
| Phase 003 registry and data homes | Internal | Green | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A dispatch lands on the wrong account or the helper blocks a call it should pass through.
- **Procedure**: Revert the feature commit. Delete `~/.local/share/opencode-pools/exhausted.json` to drop every mark, and call `opencode` or `pi` directly in the meantime.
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
| Setup (pi key probe) | None | Implementation of the pi grant |
| Implementation | Setup | Verification |
| Verification | Implementation | Commit and push |
<!-- /ANCHOR:phase-deps -->

---
