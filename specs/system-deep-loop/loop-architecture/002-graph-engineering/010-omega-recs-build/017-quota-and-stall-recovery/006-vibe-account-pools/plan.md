---
title: "Implementation Plan: Vibe account pools with automatic quota failover"
description: "Add a vibeHome pool source whose account is a file-mode Vibe sign-in, seed each attempt's own home from it and copy a refreshed sign-in back, so Vibe fan-out lineages and single dispatches move to the next signed-in account on a usage limit."
trigger_phrases:
  - "vibe account pools plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Vibe account pools with automatic quota failover

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS in the deep-loop runtime |
| **Framework** | None |
| **Storage** | One file-mode Vibe home per account, `~/.local/share/vibe-pools/<account>/oidc_tokens.json` |
| **Testing** | Vitest with stub `vibe` binaries, plus one live call |

### Overview
A new module copies a pool account's token file into a run's own Vibe home and copies a refreshed one back. The registry gains a `vibeHome` source that serves only Vibe lineages. The helper and the fan-out runner seed before each attempt, read Vibe's refusal from the attempt's `export.json` and reroute on a usage limit through the existing marks and router.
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
- [x] The full runtime suite shows no new failure against its baseline
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Shared library plus the existing registry, helper and runner callers.

### Key Components
- **`vibe-account-home.cjs`**: seeds a run home, copies a newer sign-in back, builds the pooled env and reads an export error.
- **`quota-pool-registry.cjs`**: declares the `vibeHome` source, checks each home at start and grants a Vibe lineage no credential key.
- **`quota-failover-run.cjs` and `fanout-run.cjs`**: seed before each attempt, copy back after it and join the attempt's own export error to the quota detection text.

### Data Flow
A Vibe call names a model alias. The registry picks the first unmarked pool for it, the caller copies that pool's token file into the run's home and runs Vibe in file mode without `MISTRAL_API_KEY`. A usage-limit export marks the account and the next attempt seeds the next pool. After every attempt a token file with a later expiry goes back to its pool.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `quota-pool-registry.cjs` validation, `grantFor` and `accountKeyOf` | Accepts two sources and grants an env credential | Update: third source, Vibe-only kinds, empty env grant | `tests/unit/quota-pool-registry.vitest.ts` |
| `fanout-run.cjs` dispatch env, `finally` and failure branch | Builds the child env and classifies a failure | Update: seed, copy-back, attempt-scoped export read | `tests/unit/fanout-run.vitest.ts -t "quota pool"` |
| `quota-failover-run.cjs` executors | Runs opencode and pi | Update: add `vibe` | `tests/unit/quota-failover-run.vitest.ts` |
| `cli-guards.cjs` quota patterns | Read by fan-out and helper | Update: 402 and `billing_*` | `tests/unit/cli-guards-quota-classes.vitest.ts` |
| cli-mistral-vibe and deep-loop docs | Tell sessions how to dispatch | Update: name the option and the setup | `rg -n vibeHome .skilled/skills` |

Env invariant: a pooled Vibe attempt never holds `MISTRAL_API_KEY` and always runs in file mode with the keychain read off, because either break would bill the keychain account. The stub binaries report both, and the fan-out test fails on either.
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
| Unit | Registry source, grant and start check, quota patterns | Vitest |
| Integration | Helper and fan-out reroute with stub `vibe` binaries, stale-export case | Vitest |
| Manual | One live call through the helper on the operator's first pool account | Terminal |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Two signed-in Vibe pool homes | External | Green | The live check has no account to run on |
| Phase 005 marks and helper | Internal | Green | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A Vibe dispatch lands on the wrong account, or a pool home loses a valid sign-in.
- **Procedure**: Revert the feature commit and remove any `vibeHome` entries from `~/.local/share/opencode-pools/quota-pools.json`. A pool home that lost its sign-in is restored by signing in again with the command the start check prints.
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
| Setup (sign-in homes, Vibe source reading) | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Commit and merge |
<!-- /ANCHOR:phase-deps -->

---
