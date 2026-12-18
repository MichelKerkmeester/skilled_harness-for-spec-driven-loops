---
title: "Feature Specification: Automatic OpenCode Go account failover for single dispatches and fan-out"
description: "Only fan-out lineages switch OpenCode Go accounts, once each and with no memory of a spent account, while a single opencode or pi dispatch stays on the spent account. One shared helper and one shared exhausted-account file make every caller move to the next account with quota left."
trigger_phrases:
  - "account failover dispatch"
  - "automatic opencode go account failover for single dispatches"
  - "quota failover run"
  - "opencode go usage limit switch account"
  - "pi agent folder per account"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Automatic OpenCode Go account failover for single dispatches and fan-out

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 5 |
| **Predecessor** | 004-stall-watchdog-evidence-check |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
On 2026-12-17 the Barter OpenCode Go account hit its monthly limit while the second account still had quota, and a session dispatching `opencode run` directly could not move to it. Only a fan-out lineage switches accounts, once, and each new lineage spends one failed call on the spent account first. pi keeps its key in `~/.pi/agent/auth.json`, so it has no account switch at all.

### Purpose
Every OpenCode Go call, fan-out or single, opencode or pi, runs on the first account with quota left and skips an account any caller already found spent.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ pi -p "say ok" --model opencode-go/deepseek-v4.1-flash --mode text --offline </dev/null
429: {"type":"GoUsageLimitError","message":"OpenCode Go usage limit reached (monthly, resets in 16d 16h). ..."}
$ OPENCODE_API_KEY=sk-bogus-probe pi -p "say ok" --model opencode-go/deepseek-v4.1-flash --mode text --offline </dev/null
429: {"type":"GoUsageLimitError","message":"OpenCode Go usage limit reached (monthly, resets in 16d 16h). ..."}
$ PI_CODING_AGENT_DIR=<folder with a bogus opencode-go key> pi -p "say ok" --model opencode-go/deepseek-v4.1-flash --mode text --offline </dev/null
401: {"type":"authentication_error","message":"Invalid credential"}
```
pi ignores an env key and reads the key in its agent folder, so a per-account agent folder switches pi's account.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a shared exhausted-account file that every fan-out run and single dispatch reads and writes, holding each spent account until the stated reset, a printed `resets in` time or six hours.
- Start a fan-out lineage on the first pool whose account is not marked, or on the first pool when every account is marked, mark the account on a `quota` failure and never reroute onto a marked account.
- Add `scripts/quota-failover-run.cjs`, which runs one `opencode` or `pi` call on the first unmarked account and retries on the next after a usage-limit reply. When every account is marked, the one whose hold ends first gets a single try, because a mark can be stale.
- Serve `cli-pi` lineages and pi calls from a `pi-agent/auth.json` in each account's data home, with the operator's other pi files linked in.
- Point the cli-opencode and cli-pi dispatch docs at the helper, and amend `cli-opencode/SKILL.md` §3, which forbids a packet-local wrapper, to name the shared helper.

### Out of Scope
- Writing the second account's pi key - the operator supplies it, and the helper never reads or prints a key value.
- Retrying a call that fails part-way on its limit without repeating its output - the helper streams output as it arrives, so a retry follows what was already printed.
- Chains longer than one fan-out reroute - the router keeps its one-hop rule, and the start-of-lineage skip covers two accounts.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-account-state.cjs` | Create | Shared exhausted-account marks and holds |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-pool-registry.cjs` | Modify | Skip marked accounts, mark on failure, serve pi from `pi-agent`, pin a lineage's pool at dispatch |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs` | Modify | Call an `onQuotaExhausted` hook before any reroute |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | Share the state file and mark the account, writing a `quota_account_exhausted` row |
| `.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs` | Create | Single-dispatch failover for opencode and pi |
| `.skilled/skills/system-deep-loop/runtime/tests/_support/no-default-quota-pools.ts` | Modify | Keep test state in memory |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-account-state.vitest.ts` | Create | State tests |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-failover-run.vitest.ts` | Create | Helper tests with stub binaries |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/{quota-pool-registry,fanout-pool,fanout-run}.vitest.ts` | Modify | Registry, hook and ledger-row cases |
| `.skilled/skills/system-deep-loop/runtime/{feature-catalog/executor/fallback-router.md,scripts/README.md,scripts/lib/README.md,tests/_support/README.md}` | Modify | Describe what runs |
| `.skilled/skills/system-cli-orchestration/cli-opencode/{SKILL.md,references/providers-and-models.md}` | Modify | Name the helper for single dispatches |
| `.skilled/skills/system-cli-orchestration/cli-pi/references/providers-and-models.md` | Modify | Name the helper for pi dispatches |
| `.skilled/skills/system-deep-loop/runtime/{feature-catalog/fanout/fanout-run.md,manual-testing-playbook/executor/fallback-router.md}` | Modify | Describe quota recovery in the fan-out entry and add the account-switch steps to DLR-003 (operator asked after the command alignment check, 2026-12-17) |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs
.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-account-state.cjs
.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-pool-registry.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `quota-failover-run.cjs opencode run -m <pooled model> ...` whose first account replies with a usage limit exits 0 with the second account's answer, and a second call starts on the second account. |
| REQ-002 | Every opencode attempt on a data-home pool runs with `--standalone`, that pool's `XDG_DATA_HOME` and no `OPENCODE_API_KEY`. |
| REQ-003 | A fan-out lineage whose `quota` failure marks its account still reroutes from that account, and a `quota_account_exhausted` row names the pool. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | A pi call or `cli-pi` lineage on a pool runs with `PI_CODING_AGENT_DIR` set to that account's `pi-agent` folder, and the helper reads a usage limit from pi's stderr even on exit 0. |
| REQ-005 | A non-limit failure is not retried, a model no pool declares runs unchanged and a test run never reads or writes the operator's state file. |
| REQ-006 | The cli-opencode and cli-pi dispatch docs name the helper, and the catalog describes the shared marks. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run tests/unit/quota-failover-run.vitest.ts tests/unit/quota-account-state.vitest.ts tests/unit/quota-pool-registry.vitest.ts` from the runtime folder exits 0.
- **SC-002**: A live call through the helper, with the spent Barter account listed first, prints `ok` from the second account and exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The operator's pi key for the second account | pi failover has no second account until it is written | The helper runs pi unchanged when no pool holds a `pi-agent/auth.json` |
| Risk | Marking an account changes where an unmoved lineage resolves, so a reroute starts from the wrong pool | High | The lineage keeps the pool it was dispatched on, and the fan-out reroute test asserts the move from the first pool |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: A marked account costs no call until its hold ends.
- **NFR-P02**: The helper adds one registry build per call, no network call.

### Security
- **NFR-S01**: The state file names accounts by data-home path or env name, never a credential value, and is written mode 0600.
- **NFR-S02**: A pi account folder links every operator pi file except `auth.json`, so one account's key never replaces another's.

### Reliability
- **NFR-R01**: A missing or damaged state file reads as no marks.
- **NFR-R02**: When every account is marked, the one whose hold ends first gets one try, since a mark can be stale.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no pools file or no pool for the model runs the CLI unchanged with the caller's env.
- Maximum input: every account spent ends with exit 1 and `no account with quota left for <model>`.
- Failure path: a non-limit failure such as `Model unavailable` returns its own exit code with no retry.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 13/25 | Two new modules, three runtime changes, four test files, six docs |
| Risk | 15/25 | Credential env at dispatch and shared state across processes |
| Research | 8/20 | pi's key source measured with two probes |
| **Total** | **36/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Answered 2026-12-17: the operator chose a shared helper in the repo over a personal shim or fan-out-only work, this child folder, worktree 726, and pi failover with a second key the operator provides.
<!-- /ANCHOR:questions -->

---
