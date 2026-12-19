---
title: "Implementation Plan: Vibe native file-mode sign-in"
description: "Replace the Vibe account pools with the native file-mode sign-in. A shared module seeds every Vibe run home from ~/.vibe, copies a newer token back under the writer lock and removes Vibe from the quota pool registry."
trigger_phrases:
  - "vibe native sign-in plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Vibe native file-mode sign-in

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS in the deep-loop runtime |
| **Framework** | None |
| **Storage** | Native sign-in files in `~/.vibe`, or `VIBE_NATIVE_HOME` in tests |
| **Testing** | Vitest with stub `vibe` binaries, node test suites, plus one live call |

### Overview
`vibe-account-home.cjs` becomes the native sign-in module: it resolves the native home, seeds a fresh run home with both sign-in files, returns the file-store env and copies a newer token back under the writer lock. The pool registry drops the Vibe source. The fan-out runner, single-dispatch helper and single-executor iteration path all seed and copy back. A Vibe usage limit ends the run with a clear message and no rotation.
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
- [x] The named runtime and hook suites show no new failure against the baseline
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Shared native sign-in module plus the existing pool registry, helper, fan-out runner and iteration handler.

### Key Components
- **`vibe-account-home.cjs`**: resolves the native home, seeds the run home, copies a newer token back, builds the file-store env and reads an export error.
- **`quota-pool-registry.cjs`**: accepts `credentialEnv` or `dataHome` only and refuses `vibeHome`.
- **`quota-failover-run.cjs`**: runs `vibe` on the seeded home, ends a usage limit with a clear message and keeps the OpenCode and pi pools untouched.
- **`fanout-run.cjs` and `dispatch-iteration.cjs`**: seed and copy back every Vibe run, drop `MISTRAL_API_KEY` and end a usage limit without rotation.

### Data Flow
The operator signs in once with `VIBE_TOKEN_STORE=file vibe --setup`, writing `~/.vibe/oidc_tokens.json` and `~/.vibe/auth_mechanism.json`. Each Vibe run gets a fresh disposable `VIBE_HOME`. Before the run the runner copies both files from the native home into that run home, sets the three file-store switches and removes `MISTRAL_API_KEY`. After the run it copies the token file back only when the run holds a later `expires_at`, under the writer lock, and clears the run home sign-in. A usage-limit export ends the run with a clear message and rotates nothing.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `vibe-account-home.cjs` | Pool seed and copy-back | Update: native home resolver, native seed, file-store env, native copy-back | `tests/unit/vibe-account-home.vitest.ts` |
| `quota-pool-registry.cjs` | Accepts `vibeHome` and serves Vibe lineages | Update: remove the Vibe kind, source and grant | `tests/unit/quota-pool-registry.vitest.ts` |
| `quota-failover-run.cjs` | Rotates Vibe pool accounts | Update: native Vibe path, usage limit ends the run | `tests/unit/quota-failover-run.vitest.ts` |
| `fanout-run.cjs` | Seeds only pooled Vibe lineages and reroutes them | Update: seed every Vibe lineage, no Vibe reroute, clear usage-limit message | `tests/unit/fanout-run.vitest.ts` |
| `dispatch-iteration.cjs` | Fresh Vibe home with no sign-in seed | Update: seed, file-store env, copy back | `tests/unit/dispatch-iteration.vitest.ts` |
| `executor-audit.ts` | Injects the keychain sign-in key and allows old env keys | Update: allow the file-store keys, stop injecting the keychain key | `tests/unit/executor-audit.vitest.ts` |
| cli-mistral-vibe and deep-loop docs | Describe the two-account pools | Update: native sign-in setup and usage limits | `rg -n -i 'vibeHome|vibe-pools|vibe-a|vibe-b' .skilled` |

Env invariant: a Vibe run never holds `MISTRAL_API_KEY`, always carries `VIBE_TOKEN_STORE=file`, `VIBE_TEST_DISABLE_KEYRING=1` and `VIBE_CLI_OIDC_ENABLED=1`, and always runs in its own fresh `VIBE_HOME` outside the checkout.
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
| Unit | Native home resolution, seeding, copy-back lock, file-store env, missing sign-in | Vitest |
| Integration | Helper and fan-out native seed, copy-back, usage-limit end and pool registry exclusion | Vitest |
| Manual | One live `mistral-5-flash` call through the helper | Terminal |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Native Vibe sign-in in `~/.vibe` | External | Green | The live check has no signed-in account to run on |
| Phase 005 helper and Phase 006 seed module | Internal | Green | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A Vibe run fails to authenticate from the native home, or a token copy-back loses a valid grant.
- **Procedure**: Revert the code commit. Restore the prior pool registry and helper from git. Sign in again with `VIBE_TOKEN_STORE=file vibe --setup` if the native token file is stale.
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
| Setup (native sign-in files, test baseline) | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Commit and merge |
<!-- /ANCHOR:phase-deps -->

---
