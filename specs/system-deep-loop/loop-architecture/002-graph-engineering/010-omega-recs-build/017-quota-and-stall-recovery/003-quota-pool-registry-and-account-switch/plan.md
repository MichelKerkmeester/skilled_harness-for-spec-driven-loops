---
title: "Implementation Plan: Phase 3: quota-pool-registry-and-account-switch"
description: "Build a quota-pool registry from executor config, give resolveFallback its first runtime caller on the reroute verdict, model two OpenCode Go pools with one audited credential grant each and correct the router docs."
trigger_phrases:
  - "quota pool registry and account switch plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: quota-pool-registry-and-account-switch

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS and TypeScript |
| **Framework** | None |
| **Storage** | Executor config only |
| **Testing** | Vitest |

### Overview
A new `quota-pool-registry.cjs` builds the router's `ModelRegistry` from executor config. `fanout-run.cjs` calls `resolveFallback` when phase 002 returns `reroute` and requeues the lineage with the target pool's grant. Registry and grant tests prove it, and the catalog and README are corrected.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Phase 002's `reroute` verdict exists
- [ ] The operator answered how OpenCode Go accounts switch

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `npx vitest run tests/unit/quota-pool-registry.vitest.ts tests/unit/fallback-router.vitest.ts tests/unit/fanout-run.vitest.ts` exits 0
- [ ] Docs updated (spec/plan/tasks, catalog, README)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Registry plus existing router

### Key Components
- **`quota-pool-registry.cjs`**: the only source of `ModelProfile` rows; without it the router has nothing to route between.
- **Reroute caller in `fanout-run.cjs`**: applies `resolveFallback`'s target and narrows the grant to the target pool's key.

### Data Flow
Phase 002 returns `reroute`. The caller asks `resolveFallback` with the failed model and the approved set. On `fallback` it rewrites the lineage's model and `envGrant` to the target pool and requeues. On `fail_fast` it settles the lineage with the router's reason.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `fallback-router.ts` | Pure routing, test-only today | unchanged | `fallback-router.vitest.ts` passes |
| Credential grant at `fanout-run.cjs:5826-5832` | Strips ungranted credentials | reused with the target's grant | Grant test asserts pool A's key is absent |
| `fallback-router.md` §2, `README.md:43` | Claim the router runs | update | `rg -n 'shipped behavior' feature-catalog/executor/fallback-router.md` prints nothing |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the operator's account-switch answer and the router suite baseline. Implementation adds `quota-pool-registry.cjs`, the reroute caller with the narrowed grant in `fanout-run.cjs` and the catalog and README corrections. Verification runs the registry, reroute and grant tests, the router suite and the measured `rg -l` search. The ordered work is in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Registry build and validation | Vitest |
| Integration | Reroute with grant narrowing | Vitest with fixture credential keys |
| Manual | The measured `rg -l` search | Terminal |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 002 `reroute` verdict | Internal | Yellow | Nothing calls the router |
| Operator answer on the account switch | External | Red | Real grant key names cannot be written |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A rerouted lineage holds the wrong credential, or the fan-out suites fail.
- **Procedure**: Revert the phase commit; phase 002 then gets an empty registry and fails `quota` lineages as before.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phase 002 verification and the operator answer | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Parent close |
<!-- /ANCHOR:phase-deps -->

---
