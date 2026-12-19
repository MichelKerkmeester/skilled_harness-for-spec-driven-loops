---
title: "Implementation Plan: Vibe shared keychain sign-in"
description: "Replace private Vibe file-token seeding and copy-back with Vibe's shared macOS Keychain sign-in. Every Vibe run keeps its own fresh temp VIBE_HOME, sets no token-store switch and copies no token file, and a new hard rule blocks a dispatch that forks the sign-in."
trigger_phrases:
  - "vibe shared keychain sign-in plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Vibe shared keychain sign-in

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS in the deep-loop runtime, ESM hook checks, TypeScript executor audit |
| **Framework** | None |
| **Storage** | Vibe's shared macOS Keychain entry `ai.mistral.vibe.oidc`, plus a fresh disposable `VIBE_HOME` per run |
| **Testing** | Vitest with stub `vibe` and `security` binaries, node test suite, typecheck |

### Overview
`vibe-account-home.cjs` becomes the shared keychain sign-in module: it resolves the operator home for the disposable-home guard, reads the keychain entry's presence with `security find-generic-password -s ai.mistral.vibe.oidc` without printing the secret, builds a child env with no token-store switch and no `MISTRAL_API_KEY`, and turns export errors into quota text. The pool registry keeps refusing Vibe. The fan-out runner, single-dispatch helper and single-executor iteration path all read the shared keychain sign-in and copy no token. A new hard rule blocks `VIBE_TOKEN_STORE=file` and `VIBE_TEST_DISABLE_KEYRING=1` on Vibe dispatches. A usage limit still ends the run with no rotation and no machine-wide run lock is added.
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
Shared keychain sign-in module plus the existing pool registry, helper, fan-out runner and iteration handler, with one new dispatch hard rule.

### Key Components
- **`vibe-account-home.cjs`**: resolves the operator home, checks the keychain entry via `security find-generic-password -s ai.mistral.vibe.oidc` with output discarded, fails closed with `sign in with vibe --setup`, builds the token-store-free Vibe env and reads an export error.
- **`quota-pool-registry.cjs`**: accepts `credentialEnv` or `dataHome` only and refuses `vibeHome`.
- **`quota-failover-run.cjs`**: runs `vibe` in the caller's disposable home on the keychain sign-in, ends a usage limit with a clear message and keeps OpenCode and pi pools untouched.
- **`fanout-run.cjs` and `dispatch-iteration.cjs`**: build a fresh `VIBE_HOME` with repo config and rendered hooks, check the keychain sign-in, set no token-store switch, drop `MISTRAL_API_KEY` and copy no token file.
- **`executor-audit.ts`**: denies inherited token-store switches for `cli-mistral-vibe` and keeps them out of `DISPATCH_ENV_KEYS`.
- **`hard-rules.json` and `dispatch-rule-checks.mjs`**: add `shared-keychain-sign-in`, which refuses `VIBE_TOKEN_STORE=file` and `VIBE_TEST_DISABLE_KEYRING=1`.

### Data Flow
A person signs in once with `vibe --setup`, which stores the OIDC grant in Vibe's macOS Keychain service `ai.mistral.vibe.oidc`. Each Vibe run gets a fresh disposable `VIBE_HOME` with the repo config and rendered hooks. Before the run the runner checks the keychain entry's presence and never prints its secret. The child runs with no `VIBE_TOKEN_STORE`, `VIBE_TEST_DISABLE_KEYRING`, `VIBE_CLI_OIDC_ENABLED` or `MISTRAL_API_KEY`. Vibe serializes refreshes across processes with a lock keyed to the OS user and keychain slot, not `VIBE_HOME`, and re-reads the stored token after taking the lock, so 20 or more concurrent runs share one sign-in safely. No token file is copied in or out and no copy-back lock exists. A missing keychain entry fails with an error ending `sign in with vibe --setup`. A usage-limit export ends the run with a clear message and rotates nothing.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `vibe-account-home.cjs` | File-token seeding, copy-back lock and file-store env | Update: keychain presence check, token-store-free env, operator home path | `tests/unit/vibe-account-home.vitest.ts` |
| `quota-failover-run.cjs` | Seeds run home and copies newer token back | Update: keychain check, no seed or copy-back, usage limit ends run | `tests/unit/quota-failover-run.vitest.ts` |
| `fanout-run.cjs` | Seeds every Vibe lineage and copies a token back | Update: builder checks keychain, no token env or copy-back | `tests/unit/fanout-run.vitest.ts` |
| `dispatch-iteration.cjs` | Seeds and copies back the single Vibe path | Update: no seed or copy-back, token switches dropped | `tests/unit/dispatch-iteration.vitest.ts` |
| `executor-audit.ts` | Allows token-store keys in dispatch env and inherits `VIBE_` prefix | Update: deny token-store switches and remove them from dispatch env | `tests/unit/executor-audit.vitest.ts` |
| `hard-rules.json` and `dispatch-rule-checks.mjs` | Seven Vibe hard rules | Update: add `shared-keychain-sign-in` | `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` |
| cli-mistral-vibe and deep-loop docs | Describe native file-mode sign-in | Update: keychain sign-in shared across concurrent runs, new hard rule, changelogs | doc validators and `check-documentation-drift.cjs` |

Env invariant: a Vibe run never holds `MISTRAL_API_KEY`, never sets `VIBE_TOKEN_STORE`, `VIBE_TEST_DISABLE_KEYRING` or `VIBE_CLI_OIDC_ENABLED`, copies no token file and always runs in its own fresh `VIBE_HOME` outside the checkout.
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
| Unit | Keychain presence check, missing sign-in error, token-store-free env, no seed or copy helpers | Vitest |
| Integration | Helper and fan-out keychain sign-in, no token env or copy, usage-limit end and pool registry exclusion | Vitest |
| Hook rule | New hard rule refuses `VIBE_TOKEN_STORE=file` and `VIBE_TEST_DISABLE_KEYRING=1` | node --test |
| Type safety | TypeScript runtime compiles | `npm run typecheck` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Shared Vibe keychain sign-in in `ai.mistral.vibe.oidc` | External | Green | A run fails closed with `sign in with vibe --setup` until a person signs in |
| Vibe 3.2.4 keychain store and cross-process refresh lock | External | Green | A different Vibe release would need the keychain contract rechecked |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A Vibe run fails to authenticate from the shared keychain sign-in, or a concurrent run sees a revoked grant.
- **Procedure**: Revert the code and docs commits. Run `vibe --setup` if the keychain entry is missing. The prior seeded file-token behavior returns only with a revert to the earlier commits, which is not recommended for concurrent runs.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup (keychain sign-in fact and test baseline) | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Commit and merge |
<!-- /ANCHOR:phase-deps -->

---
