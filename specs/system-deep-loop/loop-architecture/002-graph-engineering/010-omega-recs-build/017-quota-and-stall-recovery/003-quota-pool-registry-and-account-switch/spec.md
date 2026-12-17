---
title: "Feature Specification: Phase 3: quota-pool-registry-and-account-switch"
description: "The fallback router can route a failed model to a separate quota pool, but nothing outside its tests calls it and no registry of pools exists, while its catalog entry calls it shipped behavior. A lineage that exhausts one OpenCode Go subscription cannot move to the second one."
trigger_phrases:
  - "quota pool registry and account switch"
  - "phase 3 quota pool registry and account switch"
  - "resolveFallback runtime caller"
  - "opencode go two accounts"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: quota-pool-registry-and-account-switch

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 4 |
| **Predecessor** | 002-recovery-decider-and-retry-ladder |
| **Successor** | 004-stall-watchdog-evidence-check |
| **Handoff Criteria** | A `quota` failure on one OpenCode Go pool reroutes to the other through `resolveFallback`, and the catalog and README describe what runs |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Recover deep-loop fan-out workers from provider quota and rate-limit stops specification.

**Scope Boundary**: A registry, the first runtime caller of `resolveFallback`, the per-pool OpenCode data home that switches accounts, and the doc corrections.

**Dependencies**:
- Phase 002's `reroute` verdict
- `resolveFallback` and `ModelProfile.quota_pool` in `runtime/lib/deep-loop/fallback-router.ts` (lines 47-60 and 357)
- The credential grant in `runtime/scripts/fanout-run.cjs` (lines 5826-5832), which strips every credential a lineage's `envGrant` does not name

**Deliverables**:
- `scripts/lib/quota-pool-registry.cjs` building a `ModelRegistry` from executor config
- One runtime caller of `resolveFallback` on the `reroute` verdict
- Two OpenCode Go `quota_pool` values with an explicit, audited credential grant each
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The measured search finds `resolveFallback` and `createFallbackRouter` only in `fallback-router.ts` and two test files, so the router never runs in a real fan-out. No registry of quota pools exists, so phase 002's decider would always get an empty one and never reroute. `feature-catalog/executor/fallback-router.md` §2 still says "Treat this as shipped behavior", and `lib/deep-loop/README.md:43` says the file "Routes execution to the configured fallback executor".

### Purpose
A lineage that exhausts one quota pool moves to a separate approved pool with only that pool's credential, and the docs say what actually runs.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -l 'resolveFallback|createFallbackRouter' .skilled .opencode
.skilled/skills/system-deep-loop/runtime/lib/deep-loop/fallback-router.ts
.skilled/skills/system-deep-loop/runtime/tests/unit/executor-provenance-mismatch.vitest.ts
.skilled/skills/system-deep-loop/runtime/tests/unit/fallback-router.vitest.ts
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Create a quota-pool registry that turns executor config entries into `ModelProfile` rows with `quota_pool` and `fallback_target`.
- Call `resolveFallback` on phase 002's `reroute` verdict and requeue the lineage on the target with the target's grant.
- Model the two OpenCode Go subscriptions as two `quota_pool` values, each with an explicit `envGrant` naming only its own credential key.
- Correct the catalog §2 claim and the README row to say what runs after this phase.
- Load the operator's default pools file when a run's config names no `quotaPools` (operator asked 2026-12-17 after the second account was logged in).
- Count a credential row in a data home's `opencode/opencode.db` as a login, and keep pools to `cli-opencode` lineages so a default file cannot touch other kinds.

### Out of Scope
- Logging the OpenCode Go accounts in - the operator logs in once per data home, or a login is exported from the background service and imported there with `opencode --standalone auth import`; the runner refuses a pool whose data home holds no login.
- Same-pool fallback - `resolveFallback` rejects it by design (line 400), and this phase keeps that rule.
- Cross-provider reroute (for example OpenCode Go to DeepSeek direct) - not asked for, and it changes the model, which the caller-approved set guards.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-pool-registry.cjs` | Create | Build the registry from executor config |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | Call `resolveFallback` on `reroute` and apply the target's grant |
| `.skilled/skills/system-deep-loop/runtime/feature-catalog/executor/fallback-router.md` | Modify | State the runtime caller and its limits |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/README.md` | Modify | Correct the `fallback-router.ts` row |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-pool-registry.vitest.ts` | Create | Registry, reroute and grant tests |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts` | Modify | End-to-end reroute, single-pool failure and missing-login refusal through the runner (added in build) |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-recovery.cjs` | Modify | Word the single-pool refusal as the router does (added in build, for REQ-003) |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs` | Modify | Keep a reason string the reroute hook returns (added in build, for REQ-003) |
| `.skilled/skills/system-deep-loop/runtime/tests/_support/no-default-quota-pools.ts` | Create | Turn the default pools file off for every test and its children (for REQ-006) |
| `.skilled/skills/system-deep-loop/runtime/vitest.config.ts` | Modify | Register that setup file (for REQ-006) |
| `.skilled/skills/system-deep-loop/runtime/tests/_support/README.md` | Modify | Describe that setup file (for REQ-006) |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | After the change, the measured `rg -l` prints at least one file under `runtime/scripts/` besides the router and its tests. |
| REQ-002 | A `quota` failure on pool A with pool B configured requeues the lineage on pool B, and the dispatch env holds pool B's credential key and not pool A's. |
| REQ-003 | With no second pool configured, the lineage fails with the router's `no separate-pool fallback` reason. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | `fallback-router.md` §2 and `README.md:43` name the runtime caller and drop the unbacked shipped claim. |
| REQ-005 | Each reroute writes a ledger row naming both pools and the grant id, never the credential value. |
| REQ-006 | A run whose config names no `quotaPools` reads the default pools file, an empty `DEEP_LOOP_QUOTA_POOLS_FILE` turns it off, and a test run never reads the operator's file. |
| REQ-007 | A data home whose `opencode/opencode.db` holds a credential row counts as logged in, and pools never claim a lineage of a kind other than `cli-opencode`. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run tests/unit/quota-pool-registry.vitest.ts tests/unit/fallback-router.vitest.ts` from the runtime folder exits 0.
- **SC-002**: The measured `rg -l` lists `scripts/fanout-run.cjs` or `scripts/lib/quota-pool-registry.cjs`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The operator's answer on how OpenCode Go accounts switch | Without it the grant key names are guesses | REQ-002 is tested with fixture keys; the real names land after the answer |
| Risk | A reroute hands pool A's credential to the pool B lineage | High | The grant filter at `fanout-run.cjs:5829` keeps only named keys, and a test asserts pool A's key is absent |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The registry builds once per run, not per lineage.
- **NFR-P02**: N/A for throughput: a reroute happens at most once per quota failure.

### Security
- **NFR-S01**: Each pool names exactly one credential source, an env key or a data home, and its grant id is written on the `quota_reroute` row.
- **NFR-S02**: No credential value reaches a ledger, log or test snapshot.

### Reliability
- **NFR-R01**: A broken registry entry fails the run at start with the bad entry named, using `validateFallbackGraph`.
- **NFR-R02**: A reroute chain stops after one hop per lineage, so two exhausted pools cannot loop.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no registry entries means every `quota` failure fails, as today.
- Maximum input: both pools exhausted ends in `fail` naming both pools after one hop.
- Failure path: a target not in the caller-approved model set is rejected with the router's `unapproved substitution` reason.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | One new module, one runner change, two doc fixes, one test file |
| Risk | 16/25 | Touches credential handling at dispatch |
| Research | 10/20 | Account switch mechanism is still unknown |
| **Total** | **38/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Answered 2026-12-17: the operator switches OpenCode Go accounts by a manual login swap today and asked for a more efficient way (recorded in `../004-stall-watchdog-evidence-check/decision-record.md`).
- Probe result 2026-12-17, OpenCode v2.5.1: `opencode run` without `--standalone` hands the call to the background service, which keeps its own credential, so a client-side key change proves nothing. With `--standalone`, which the fan-out dispatch passes, a fake key in `$XDG_DATA_HOME/opencode/auth.json` and no `OPENCODE_API_KEY` failed with `Error: Invalid credential`. The same fake file plus a real `OPENCODE_API_KEY` answered, so an inherited env key rescues the call. A pool is therefore one data home with its own login, and a data-home pool's child holds no provider key at all. The operator's real `auth.json` was never touched.
- Finding 2026-12-17, OpenCode v2.5.1: `opencode auth login` without `--standalone` hands the login to the background service, which stores it in the credential table of `~/.local/share/opencode/opencode.db`, so a login run under a pool's `XDG_DATA_HOME` leaves that data home empty. A `--standalone` client keeps its logins in `<data home>/opencode/opencode.db`, not `auth.json`. Exporting one credential with `opencode auth export opencode` and piping it into `XDG_DATA_HOME=<home> opencode --standalone auth import` puts exactly that account in the home. With `OPENCODE_API_KEY` unset, each home answered `ok` on `opencode-go/deepseek-v4.1-flash` and `opencode-go/muse-ember-1.1`, and an empty home failed with `Model unavailable`, so an OpenCode OAuth login authorizes OpenCode Go models.
<!-- /ANCHOR:questions -->

---
