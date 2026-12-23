---
title: "Feature Specification: Vibe shared keychain sign-in"
description: "Every Vibe dispatch keeps its own fresh temp VIBE_HOME with the repo config and rendered hooks and reads the shared macOS Keychain sign-in ai.mistral.vibe.oidc, which Vibe refreshes under a cross-process lock keyed to the OS user and keychain slot. Runs set no token-store switch, copy no token file and end a missing sign-in with sign in with vibe --setup."
trigger_phrases:
  - "vibe shared keychain sign-in"
  - "vibe native sign-in"
  - "ai.mistral.vibe.oidc"
  - "remove vibe account pools"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Vibe shared keychain sign-in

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
| **Phase** | 7 of 8 |
| **Predecessor** | 006-vibe-account-pools |
| **Successor** | 008-pool-removal |
| **Handoff Criteria** | The Vibe shared keychain sign-in suites pass, the hard rule refuses private token stores and the docs describe no file-token seed or Vibe pool |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of the quota and stall recovery specification.

**Scope Boundary**: Vibe sign-in and Vibe pool removal across the deep-loop runtime and the cli-mistral-vibe docs. OpenCode Go and pi pool logic stays unchanged.

**Dependencies**:
- The operator's sign-in in the macOS Keychain service `ai.mistral.vibe.oidc` from `vibe --setup`
- Vibe 3.2.4's default keychain store and its cross-process refresh lock keyed to the OS user and keychain slot
- Phase 005's single-dispatch helper and the shared Vibe sign-in module

**Deliverables**:
- Shared keychain sign-in for every Vibe dispatch, with no token env, no token copy and a clear missing-sign-in error ending `sign in with vibe --setup`
- The `shared-keychain-sign-in` hard rule and the cli-mistral-vibe hard-rule engine check
- Vibe entries removed from the quota pool registry and a usage limit ending the run with no rotation
- Updated cli-mistral-vibe and deep-loop docs, changelogs and this packet
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Vibe dispatches seeded a private copy of the native file token `~/.vibe/oidc_tokens.json` into each run's temp `VIBE_HOME` with `VIBE_TOKEN_STORE=file` and `VIBE_TEST_DISABLE_KEYRING=1`, then copied a newer token back. Mistral rotates refresh tokens, so two runs refreshing their own copies at once revoked the sign-in. The operator needs 20 or more concurrent Vibe runs from 10 or more parent sessions.

### Purpose
Every Vibe dispatch keeps its own fresh temp `VIBE_HOME` with the repo config and rendered hooks and reads Vibe's shared macOS Keychain sign-in `ai.mistral.vibe.oidc`. Vibe serializes refreshes across processes with a lock keyed to the OS user and keychain slot, not to `VIBE_HOME`, and re-reads the stored token after taking it, so concurrent runs share one sign-in safely. A usage limit still ends the run with a clear message and rotates no account.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'VIBE_TOKEN_STORE|VIBE_TEST_DISABLE_KEYRING|VIBE_CLI_OIDC_ENABLED|VIBE_NATIVE_HOME|seedVibeHome|copyBackIfNewer' .skilled/skills/system-deep-loop/runtime/scripts --glob '!tests/**'
scripts/lib/vibe-account-home.cjs lists the token env keys to strip and no seed or copy-back function remains
```
Before this change the runtime seeded `oidc_tokens.json` into each run home, set three file-store switches and copied a newer token back under a writer lock. After it the runtime sets none of those switches, copies no token file and reads the shared keychain sign-in. Six concurrent Vibe 3.2.4 runs in separate temp homes with no token env succeeded and wrote no token file.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Keep every Vibe run in its own fresh temp `VIBE_HOME` with the repo config and rendered hooks, reading the shared macOS Keychain sign-in `ai.mistral.vibe.oidc` and setting no `VIBE_TOKEN_STORE`, `VIBE_TEST_DISABLE_KEYRING`, `VIBE_CLI_OIDC_ENABLED` or `MISTRAL_API_KEY`.
- Stop seeding `oidc_tokens.json` and `auth_mechanism.json`, stop copying a token back, remove the copy-back lock and add no machine-wide run lock.
- Fail closed with an error ending `sign in with vibe --setup` when the keychain entry is missing, checked with `security find-generic-password -s ai.mistral.vibe.oidc` without printing the secret.
- Add the `shared-keychain-sign-in` hard rule and its check, blocking a Vibe dispatch that sets `VIBE_TOKEN_STORE=file` or `VIBE_TEST_DISABLE_KEYRING=1`.
- Remove Vibe from `quota-pool-registry.cjs`, the Vibe rows from the quota pools schema and docs, the `vibeHome` source and every `vibe-a` or `vibe-b` reference.
- End a Vibe usage limit with a clear message, no account rotation and no `quota_reroute` or `quota_account_exhausted` row.
- Update cli-mistral-vibe and deep-loop docs, playbooks, feature catalogs, scripts READMEs, `.env.example`, `ENV-REFERENCE.md` and skill changelogs at the patch version step.

### Out of Scope
- OpenCode Go and pi pool logic. It stays untouched.
- A second Vibe account, any account rotation or a machine-wide Vibe run lock.
- Changing Vibe's own sign-in implementation or token format.
- Adding Vibe entries to the operator's pool file. The Vibe entries are removed instead.
- A live Vibe call in this follow-up change.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/vibe-account-home.cjs` | Modify | Keychain presence check, token-store-free Vibe env, operator home path and export error text |
| `.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs` | Modify | Keychain sign-in Vibe path, no seed or copy-back, usage limit ends the run |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | Keychain sign-in check in the Vibe builder, no token env or copy-back |
| `.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs` | Modify | Single-executor Vibe path sets no token env and copies no token |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Modify | Drop inherited token-store switches and stop allowing them in dispatch env |
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/hard-rules.json` | Modify | Add the `shared-keychain-sign-in` rule |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs` | Modify | Implement the `shared-keychain-sign-in` check |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` | Modify | Rule cases and dedicated hard-rule test |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/{vibe-account-home,quota-failover-run,fanout-run,dispatch-iteration,executor-audit}.vitest.ts` | Modify | Keychain sign-in, no token env or copy, missing sign-in and filter cases |
| `.skilled/skills/system-deep-loop/runtime/tests/stress/cli-adapter/{cli-mistral-vibe.vitest.ts,fixtures/adapter-fixture.ts}` | Modify | Keychain fixture stub |
| cli-mistral-vibe and deep-loop docs, playbooks, feature catalogs, scripts READMEs, `.env.example`, `ENV-REFERENCE.md` and skill changelogs | Modify | Shared keychain sign-in across concurrent runs |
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
.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts
.skilled/skills/system-cli-orchestration/cli-mistral-vibe/hard-rules.json
.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Superseded by REQ-008: every Vibe dispatch once seeded its own fresh `VIBE_HOME` from the native home with file token copies, which concurrent runs no longer do. |
| REQ-002 | Superseded by REQ-008: a Vibe run once copied a newer token back to the native home under a writer lock, which is removed. |
| REQ-003 | Superseded by REQ-009: the missing sign-in error now ends `sign in with vibe --setup` and checks the keychain entry. |
| REQ-008 | Every Vibe dispatch keeps its own fresh temp `VIBE_HOME` with the repository config and rendered hooks, sets no `VIBE_TOKEN_STORE`, `VIBE_TEST_DISABLE_KEYRING`, `VIBE_CLI_OIDC_ENABLED` or `MISTRAL_API_KEY`, copies no token file in or out, and reads the shared macOS Keychain sign-in `ai.mistral.vibe.oidc`. Concurrent runs in separate temp homes share one sign-in safely and no machine-wide run lock is added. |
| REQ-009 | The missing sign-in check reads only the presence of the macOS Keychain entry `ai.mistral.vibe.oidc` with `security find-generic-password -s ai.mistral.vibe.oidc` and never prints the secret. It fails closed with an error ending `sign in with vibe --setup`, and a usage limit still ends the run without rotation. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The quota pool registry accepts `credentialEnv` or `dataHome` only, refuses a `vibeHome` entry, and leaves every `cli-mistral-vibe` lineage outside the pools so it never reroutes. |
| REQ-005 | A Vibe usage limit or 402 budget body ends the run or lineage with a clear message and non-zero status, with no account rotation and no `quota_reroute` or `quota_account_exhausted` row. |
| REQ-006 | Docs, playbooks, feature catalogs and changelogs describe the shared keychain sign-in and carry no Vibe pool, `vibeHome`, `~/.local/share/vibe-pools`, `vibe-a`/`vibe-b` or private file-token seeding guidance. |
| REQ-007 | OpenCode Go and pi pool logic and their tests stay unchanged. |
| REQ-010 | The cli-mistral-vibe hard rule `shared-keychain-sign-in` blocks a Vibe dispatch that sets `VIBE_TOKEN_STORE=file` or `VIBE_TEST_DISABLE_KEYRING=1` and its message says to drop them and use the keychain sign-in, because a private token copy forks the shared sign-in and revokes it for every other run. |
| REQ-011 | The cli-mistral-vibe docs, README, references, playbooks, feature catalogs, fallback-router catalog and playbook, scripts READMEs, `.env.example`, `ENV-REFERENCE.md` and the skill changelog entries at the patch version step describe the keychain sign-in shared across concurrent runs. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The six runtime vitest files (`vibe-account-home`, `quota-failover-run`, `fanout-run`, `dispatch-iteration`, `executor-audit`, stress `cli-mistral-vibe`) pass with no new failures against the recorded baseline, with fresh counts before and after recorded.
- **SC-002**: `npm run typecheck` exits 0 and `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` passes 60 of 60 with the new rule case.
- **SC-003**: No live Vibe call is made in this change. The keychain-sign-in behavior is proven by stub `security` and stub `vibe` tests, and the earlier six-run concurrency fact is recorded in the packet.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Vibe 3.2.4 default macOS Keychain store and its cross-process refresh lock | A Vibe release could change the keychain service or lock scope | The runner pins `vibe 3.2.4` and the presence check names `ai.mistral.vibe.oidc` |
| Risk | A dispatch copies the token into a private file store | Two runs refreshing private copies revoke the shared sign-in for every other run | The hard rule `shared-keychain-sign-in` blocks `VIBE_TOKEN_STORE=file` and `VIBE_TEST_DISABLE_KEYRING=1` |
| Risk | A parent shell exports a token-store switch or `MISTRAL_API_KEY` | A Vibe child inherits it and leaves the shared keychain sign-in | `nativeVibeEnv` strips the switches and the filter denies them for the kind |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The sign-in check runs one `security` presence probe per dispatch and copies no token file.
- **NFR-P02**: No account state file is read or written for a Vibe run and no machine-wide run lock is taken, so 20 or more concurrent runs share the keychain sign-in.

### Security
- **NFR-S01**: The presence probe runs `security find-generic-password -s ai.mistral.vibe.oidc` with output discarded and no `-w`, so no token value reaches a log or ledger row.
- **NFR-S02**: No Vibe pool id, home path or token value reaches the ledger, and no token file is written into a run home.

### Reliability
- **NFR-R01**: A missing keychain entry fails closed with an error ending `sign in with vibe --setup` before any child starts.
- **NFR-R02**: A usage limit still ends the run with a clear message and no rotation.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a Vibe run with no keychain sign-in stops with an error ending `sign in with vibe --setup`.
- Maximum input: a usage-limit export ends the run or lineage with a clear message and no rotation.
- Failure path: a non-limit Vibe failure stays final and is not treated as a usage limit.
- Concurrency path: 20 or more runs with separate temp `VIBE_HOME` folders share one keychain entry with no token file and no machine-wide lock.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 16/25 | Runtime scripts, one executor env filter, hard rule, hook engine, tests, docs and records |
| Risk | 15/25 | Shared credential lifetime across concurrent runs |
| Research | 4/20 | Vibe 3.2.4 keychain lock behavior was verified in source and six concurrent runs |
| **Total** | **35/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Answered 2026-12-19: the operator retired Vibe account pools and chose one account and no rotation. ADR-002 later moved the shared sign-in from seeded file tokens to the macOS Keychain.
- Answered 2026-12-19: the operator chose to remove the Vibe pool entries and all two-account docs rather than keep a compatibility path.
- Answered 2026-12-19: the operator needs 20 or more concurrent Vibe runs from 10 or more parent sessions, so private file token copies are removed and no machine-wide run lock is added.
<!-- /ANCHOR:questions -->

---
