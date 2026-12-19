---
title: "Feature Specification: Vibe account pools with automatic quota failover"
description: "Account failover covers OpenCode Go accounts only, so a Vibe run whose signed-in account hits its usage limit stays failed while a second signed-in account has quota. Pool homes that each hold one file-mode Vibe sign-in let fan-out lineages and single dispatches move to the next account."
trigger_phrases:
  - "vibe account pools"
  - "vibe multi-account oauth pools"
  - "vibe quota failover"
  - "vibeHome quota pool"
  - "two vibe accounts failover"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Vibe account pools with automatic quota failover

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Superseded by 007-vibe-native-sign-in |
| **Created** | 2026-12-18 |
| **Branch** | `worktrees/782-vibe-account-pools` |
| **Parent Spec** | ../spec.md |
| **Phase** | 6 of 6 |
| **Predecessor** | 005-account-failover-dispatch |
| **Successor** | None |
| **Handoff Criteria** | The quota, registry and fan-out suites pass and one live pooled Vibe call answers |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6** of the quota and stall recovery specification.

**Scope Boundary**: Vibe accounts in the existing quota pools, for fan-out lineages and the single-dispatch helper. The single-executor path of `/deep:review` and `/deep:research` stays out, as it is for every executor kind.

**Dependencies**:
- Phase 005's shared exhausted-account marks and `quota-failover-run.cjs`
- Two Vibe accounts the operator signed in once, each in its own file-mode home

**Deliverables**:
- A `vibeHome` pool source in the registry, a `vibe` executor in the helper and the seed and copy-back in the fan-out runner
- The cli-mistral-vibe setup guide and the deep-loop docs that name the new source
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The quota pools hold OpenCode Go accounts only, so a Vibe run whose signed-in account reports its usage limit fails while the operator's second Vibe account still has quota. On macOS Vibe keeps its sign-in in one keychain slot for the whole user, so a second `VIBE_HOME` alone cannot hold a second account, and the registry refuses a pool that names a Vibe home.

### Purpose
A Vibe call, fan-out or single, runs on the first signed-in account with quota left and moves to the next one when Vibe reports a usage limit.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node -e "<build the registry from ~/.local/share/opencode-pools/quota-pools.json with a vibeHome entry added>"   # on main
MAIN REFUSES: quotaPools vibe-a-flash (entry 4): name exactly one of credentialEnv or dataHome
```
The registry on main has no Vibe source, so declaring a Vibe pool stops every fan-out run that reads the file, OpenCode pools included.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a third pool source, `vibeHome`, that serves only `cli-mistral-vibe` lineages, refuses a home with no `oidc_tokens.json` before any dispatch and prints the sign-in command.
- Seed a run's own `VIBE_HOME` with the pool account's sign-in before each attempt, copy a refreshed sign-in back after it and run with the file token store, no keychain fallback and no `MISTRAL_API_KEY`.
- Read a Vibe refusal from the attempt's own `export.json`, so a `usage_limit` or `billing_denied` code, a 402 status or a `billing_*_exhausted` type counts as a quota failure.
- Add a `vibe` executor to `quota-failover-run.cjs` for single dispatches.
- Name the pools in the cli-mistral-vibe docs as an option when set up, with a setup guide, and describe the source in the deep-loop docs.

### Out of Scope
- Pools for the single-executor path (`dispatch-iteration.cjs`) - it reads no pools for any executor kind, so this is a separate change for all kinds.
- Adding the Vibe entries to the operator's live pools file - a runner from before this change refuses the whole file, so the entries go in once every checkout that reads it carries the change.
- A Vibe-side API for switching accounts - Vibe has none, so the account is its token file.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/vibe-account-home.cjs` | Create | Seed, copy-back, pooled env and export error text |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-pool-registry.cjs` | Modify | `vibeHome` source, start check, grant and account key |
| `.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs` | Modify | `vibe` executor with seed, copy-back and export read |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | Seed and copy-back per attempt, export error joined to quota detection only when this attempt wrote it |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/cli-guards.cjs` | Modify | 402 and `billing_*` quota patterns |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/{quota-failover-run,quota-pool-registry,fanout-run}.vitest.ts` | Modify | Vibe cases |
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/{SKILL.md,references/providers-and-models.md}` | Modify | Name the option and add the setup guide |
| `.skilled/skills/system-deep-loop/runtime/{scripts/README.md,scripts/lib/README.md,feature-catalog/executor/fallback-router.md,manual-testing-playbook/executor/fallback-router.md}` | Modify | Describe the Vibe source |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-deep-loop/runtime/scripts/lib/vibe-account-home.cjs
.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-pool-registry.cjs
.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs
.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A fan-out `cli-mistral-vibe` lineage whose first account writes a `usage_limit` export writes a `quota_reroute` row with grant id `vibe-home:<pool id>`, and its second attempt runs on the second account. |
| REQ-002 | Every pooled Vibe attempt runs with `VIBE_TOKEN_STORE=file`, `VIBE_TEST_DISABLE_KEYRING=1`, `VIBE_CLI_OIDC_ENABLED=1` and no `MISTRAL_API_KEY`. |
| REQ-003 | A run that refreshed its sign-in leaves the later `expires_at` in its pool home, written atomically at mode 0600. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | `quota-failover-run.cjs vibe` moves a call on a usage limit or a 402 budget body, does not retry a non-limit failure and refuses without the caller's own `VIBE_HOME`. |
| REQ-005 | A pool home with no `oidc_tokens.json` stops the run before any lineage starts and prints the sign-in command. |
| REQ-006 | An export record older than the attempt never counts as that attempt's refusal. |
| REQ-007 | The cli-mistral-vibe docs name the pools as an option when set up and carry the setup steps, and the deep-loop docs describe the source. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run tests/unit/quota-failover-run.vitest.ts tests/unit/quota-pool-registry.vitest.ts tests/unit/cli-guards-quota-classes.vitest.ts` and `npx vitest run tests/unit/fanout-run.vitest.ts -t "quota pool"` from the runtime folder exit 0.
- **SC-002**: A live call through `quota-failover-run.cjs vibe` on the operator's first pool account answers and exit 0, and that pool home then holds the refreshed sign-in.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `VIBE_TEST_DISABLE_KEYRING`, a switch with a test name in Vibe's source | A Vibe release could drop it, and a home with no token file would then read the keychain account | The runner pins `vibe 3.2.4`, and the start check refuses a pool home with no token file |
| Risk | A runner from before this change reads the same pools file | High: it refuses the whole file, OpenCode pools included | The live file stays unchanged until merge, and the setup guide says so |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Seeding copies two small files per attempt and makes no network call.
- **NFR-P02**: A marked Vibe account costs no call until its hold ends, as for OpenCode accounts.

### Security
- **NFR-S01**: Token files are copied, never read into logs or ledger rows, and written mode 0600 by rename.
- **NFR-S02**: The ledger names a Vibe account by pool id, never by path or token.

### Reliability
- **NFR-R01**: A copy-back failure warns on stderr and never fails the lineage.
- **NFR-R02**: A copy-back only replaces a pool's token file with a later `expires_at`.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a model no pool declares runs Vibe unchanged with the caller's env.
- Maximum input: every Vibe account spent ends the lineage with the router's `no separate-pool fallback configured` reason.
- Failure path: a rerouted attempt that crashes without writing an export fails as a plain failure, not as a second quota refusal.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 13/25 | One new module, four runtime changes, three test files, six docs |
| Risk | 16/25 | Credential files copied between homes and a shared pools file |
| Research | 10/20 | Vibe's token store, keychain fallback and export error shape read from its source and a recorded 402 export |
| **Total** | **39/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Answered 2026-12-18: the operator asked to fix the open ends, to name the pools in cli-mistral-vibe like cli-opencode and cli-pi when set up on the machine, and to document the two-account setup as a user and AI guide.
- Answered 2026-12-18: the operator approved adding the Vibe pools to the live pools file with a backup. The entries wait for the merge, because the registry on main refuses them.
<!-- /ANCHOR:questions -->

---
