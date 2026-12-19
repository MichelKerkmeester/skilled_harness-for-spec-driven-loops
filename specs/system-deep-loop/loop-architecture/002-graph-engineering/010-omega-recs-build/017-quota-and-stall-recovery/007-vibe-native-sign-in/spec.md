---
title: "Feature Specification: Vibe native file-mode sign-in"
description: "The operator retired the Vibe account pools and signs in natively with VIBE_TOKEN_STORE=file vibe --setup, which writes ~/.vibe/oidc_tokens.json and ~/.vibe/auth_mechanism.json. Every Vibe dispatch now seeds its own fresh VIBE_HOME from that one native home, copies a newer token back and ends a usage limit with no account rotation."
trigger_phrases:
  - "vibe native sign-in"
  - "vibe file-mode sign-in"
  - "VIBE_NATIVE_HOME"
  - "remove vibe account pools"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Vibe native file-mode sign-in

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-19 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 7 of 7 |
| **Predecessor** | 006-vibe-account-pools |
| **Successor** | None |
| **Handoff Criteria** | The Vibe native sign-in suites pass, the live mistral-5-flash dispatch finishes and the docs describe no Vibe pool |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of the quota and stall recovery specification.

**Scope Boundary**: Vibe sign-in and Vibe pool removal across the deep-loop runtime and the cli-mistral-vibe docs. OpenCode Go and pi pool logic stays unchanged.

**Dependencies**:
- The operator's native sign-in in `~/.vibe` from `VIBE_TOKEN_STORE=file vibe --setup`
- Phase 005's single-dispatch helper and Phase 006's seed and copy-back module

**Deliverables**:
- Native seeding, file-store env and copy-back for every Vibe dispatch, with a clear missing-sign-in error
- Vibe entries removed from the quota pool registry and a usage limit ending the run with no rotation
- Updated cli-mistral-vibe and deep-loop docs, changelogs and this packet
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Phase 006 added Vibe account pools with a `vibeHome` source, a second signed-in Vibe account and automatic failover between the two. The operator retired those pools and now signs in natively with `VIBE_TOKEN_STORE=file vibe --setup`, which writes `~/.vibe/oidc_tokens.json` and `~/.vibe/auth_mechanism.json`. The pool registry, the pool docs and the two-account rotation still describe and implement the retired model, and a fresh Vibe dispatch home receives no sign-in from the native home.

### Purpose
Every Vibe dispatch runs on the operator's one native account by seeding its own fresh `VIBE_HOME` from `~/.vibe` and copying a newer token back. A usage limit ends the run with a clear message and rotates no account.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i 'vibeHome|vibe-pools|vibe-a|vibe-b|pooledVibeEnv' .skilled
script/lib/quota-pool-registry.cjs, quota-failover-run.cjs, fanout-run.cjs, docs
```
Before this change the repo carried pool registry validation, a `vibeHome` grant, a two-account reroute and the two-account setup guide. After it those references are gone and the native sign-in replaces them.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Seed every Vibe run home from `~/.vibe` (overridable only by `VIBE_NATIVE_HOME` for tests) with `oidc_tokens.json` and `auth_mechanism.json`, run with `VIBE_TOKEN_STORE=file`, `VIBE_TEST_DISABLE_KEYRING=1`, `VIBE_CLI_OIDC_ENABLED=1` and no `MISTRAL_API_KEY`.
- Copy a newer token back to the native home after the run under the writer lock and clear the run home sign-in.
- Fail closed with `sign in with: VIBE_TOKEN_STORE=file vibe --setup` when the native sign-in is missing.
- Remove Vibe from `quota-pool-registry.cjs`, the Vibe rows from the quota pools schema and docs, the `vibeHome` source and every `vibe-a` or `vibe-b` reference.
- End a Vibe usage limit with a clear message, no account rotation and no `quota_reroute` or `quota_account_exhausted` row.
- Update the cli-mistral-vibe and deep-loop docs, playbooks, feature catalogs and changelogs.

### Out of Scope
- OpenCode Go and pi pool logic. It stays untouched.
- A second Vibe account or any account rotation.
- Changing Vibe's own sign-in implementation or token format.
- Adding Vibe entries to the operator's pool file. The Vibe entries are removed instead.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/vibe-account-home.cjs` | Modify | Native home resolver, seed, copy-back, file-store env and export error text |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-pool-registry.cjs` | Modify | Remove the Vibe source, kind and grant |
| `.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs` | Modify | Native Vibe path, usage limit ends the run |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | Seed and copy back every Vibe lineage, usage limit ends the lineage |
| `.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs` | Modify | Seed and copy back the single-executor Vibe path |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Modify | Allow the file-store dispatch env keys and stop injecting the keychain key |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/{vibe-account-home,quota-pool-registry,quota-failover-run,fanout-run}.vitest.ts` | Modify | Native sign-in and usage-limit cases |
| `.skilled/skills/system-deep-loop/runtime/tests/stress/cli-adapter/cli-mistral-vibe.vitest.ts` | Modify | Native sign-in fixture |
| cli-mistral-vibe docs, deep-loop docs, feature catalogs and changelogs | Modify | Native sign-in and pool removal |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-deep-loop/runtime/scripts/lib/vibe-account-home.cjs
.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-pool-registry.cjs
.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs
.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs
.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Every Vibe dispatch seeds its own fresh `VIBE_HOME` from the native home (`~/.vibe` or `VIBE_NATIVE_HOME`) by copying `oidc_tokens.json` and `auth_mechanism.json`, then runs with `VIBE_TOKEN_STORE=file`, `VIBE_TEST_DISABLE_KEYRING=1`, `VIBE_CLI_OIDC_ENABLED=1` and no `MISTRAL_API_KEY`. |
| REQ-002 | After a Vibe run, a token file with a later `expires_at` is copied back to the native home atomically at mode 0600 under the writer lock, and an older token never replaces it. |
| REQ-003 | A missing native sign-in fails closed with a clear error that names `sign in with: VIBE_TOKEN_STORE=file vibe --setup`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The quota pool registry accepts `credentialEnv` or `dataHome` only, refuses a `vibeHome` entry, and leaves every `cli-mistral-vibe` lineage outside the pools so it never reroutes. |
| REQ-005 | A Vibe usage limit or 402 budget body ends the run or lineage with a clear message and non-zero status, with no account rotation and no `quota_reroute` or `quota_account_exhausted` row. |
| REQ-006 | Docs, playbooks, feature catalogs and changelogs describe the native sign-in and carry no Vibe pool, `vibeHome`, `~/.local/share/vibe-pools` or `vibe-a`/`vibe-b` guidance. |
| REQ-007 | OpenCode Go and pi pool logic and their tests stay unchanged. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The five runtime vitest files (`quota-pool-registry`, `quota-failover-run`, `fanout-run`, `vibe-account-home`, stress `cli-mistral-vibe`) pass with no new failures against the recorded baseline.
- **SC-002**: The six node test suites named in the packet brief pass with no new failures against the recorded baseline.
- **SC-003**: One live `quota-failover-run.cjs vibe` dispatch on `mistral-5-flash` answers, exits 0 and its `export.json` records `exit_code` 0 and `outcome` `finished`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `VIBE_TEST_DISABLE_KEYRING`, a switch with a test name in Vibe's source | A Vibe release could drop it and a home with no token file would read the keychain account | The runner pins `vibe 3.2.4` and every run seeds the token file |
| Risk | Parallel Vibe lineages copy a refreshed token back to one native home | A stale run token could overwrite a newer grant | The copy-back compares `expires_at` under the existing writer lock |
| Risk | Native home removed mid-run | Copy-back would recreate an empty native home and lose the sign-in | Copy-back throws when the native home is missing and the caller warns without changing the run outcome |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Seeding copies two small files per run and makes no network call.
- **NFR-P02**: No account state file is read or written for a Vibe run.

### Security
- **NFR-S01**: Token files are copied, never read into logs or ledger rows, and written mode 0600 by rename.
- **NFR-S02**: No Vibe pool id, home path or token value reaches the ledger.

### Reliability
- **NFR-R01**: A copy-back failure warns on stderr and never fails the run.
- **NFR-R02**: A copy-back only replaces the native token file with a later `expires_at`.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a Vibe run with no native sign-in stops with the `VIBE_TOKEN_STORE=file vibe --setup` error.
- Maximum input: a usage-limit export ends the run or lineage with a clear message and no rotation.
- Failure path: a non-limit Vibe failure stays final and is not treated as a usage limit.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 14/25 | Five runtime files, one executor env filter, tests, docs and records |
| Risk | 15/25 | Credential files copied between the native home and run homes |
| Research | 6/20 | Vibe's file token store and export error shape were already read in Phase 006 |
| **Total** | **35/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Answered 2026-12-19: the operator retired Vibe account pools and chose that every Vibe run seeds from `~/.vibe` by default, with one account and no rotation.
- Answered 2026-12-19: the operator chose to remove the Vibe pool entries and all two-account docs rather than keep a compatibility path.
<!-- /ANCHOR:questions -->

---
