---
title: "Feature Specification: Phase 2: bots-runtime-fixes"
description: "A bridged bots run re-claimed by another host starts from zero spend, so its cap can be spent once per host, and two run-state writes ignore a state-service failure. Six smaller defects sit beside them."
trigger_phrases:
  - "bots runtime fixes"
  - "phase 2 bots runtime fixes"
  - "bridge spend mirror on renew"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: bots-runtime-fixes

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
| **Phase** | 2 of 4 |
| **Predecessor** | 001-deep-loop-runtime-fixes |
| **Successor** | 003-spec-kit-validator-fixes |
| **Handoff Criteria** | Every acceptance row is Met, the bots suites pass with at least 242 tests, and `validate.sh --strict` prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Remediate the confirmed cross-phase deep review findings specification.

**Scope Boundary**: The bots runtime findings P1-3, P1-4 and P2-8 to P2-13 of `../../review-synthesis.md` §3, in `.skilled/skills/system-skilled-bots/runtime/` and `.skilled/bin/bots.cjs`.

**Dependencies**:
- The review synthesis, which cites each finding at file:line.
- The operator's answer "Mirror spend on renew (Recommended)" for P1-3, given 2026-12-19 over "Park re-claimed runs" and "Defer P1-3".
- DeepSeek Flash max workers through the quota failover helper, as in phase 1.

**Deliverables**:
- Code fixes in the bridge, gateway, state service, runner and sandbox, each with a test that fails before the fix.
- Four comment and constant corrections that make the code say what it does.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bridge starts every claimed ready run as a fresh run, so the gateway keys its spend ledger by a new run id on the host that runs it. When a host loses its lease mid-run, another host re-claims the same ready run and starts from an empty ledger, so the declared cap can be spent once per host. Two run-state writes in the runner check only for a fenced lease and carry on when the state service fails, leaving no record that names the run's worktree. Six smaller defects sit beside these: a sandbox fast-forward that checks the commit but not the branch, a shared spend write whose refusal is dropped, a JSDoc that misstates a return type, a lease term defined twice, and two comments that say the opposite of what the code does.

### Purpose
Every confirmed bots runtime finding is fixed, and each behavior fix is held by a test.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/{gateway,bridge,shared-lease,lease-heartbeat,runner,runner-hardening,sandbox,spend-window,channel-list-alignment}.vitest.ts
Test Files  9 passed (9)
     Tests  242 passed | 4 skipped (246)

$ cd .skilled/skills/system-skilled-bots/runtime && npm run typecheck
> ../../system-spec-kit/node_modules/.bin/tsc --noEmit --composite false -p tsconfig.json
(no output, exit 0, measured after the fixes)
```
A bare `npx tsc` finds no compiler in this package. The `typecheck` script in `package.json` runs the compiler that `system-spec-kit` installs.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Key a bridged run's gateway ledger by its ready-run id, send that ledger's spend with each lease renewal, store the highest value on the ready row, and raise a re-claiming host's ledger to it before the run starts.
- Read `ready-` ledgers in the spend reader, and count only the spend a host made itself, so the cross-host spend window never counts a carried amount twice.
- Refuse a run whose resumed-tree or new-tree run-state write fails, as the first write already does.
- Check the host branch as well as the host commit before a sandbox fast-forward.
- Pause the spend window closed when the shared spend write-back is refused.
- Correct the `writeRunStateFile` JSDoc, define the lease term once, and fix the request-drain and `bots.cjs` comments.

### Out of Scope
- Spend made between a host's last renewal and its lost lease. That host's final report is fenced, so the overshoot stays bounded by one renewal interval of calls.
- Queued requests and direct runs, which already share a request-keyed or run-keyed ledger on one host.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/lib/gateway.ts` | Modify | Optional route `ledgerKey`; raise a ledger's spend floor; read `ready-` ledgers net of carried spend |
| `.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts` | Modify | Resolve and dedupe `ready-` ledger entries |
| `.skilled/skills/system-skilled-bots/runtime/lib/bridge.ts` | Modify | Pass the ready-run ledger key, seed it from the claim, send spend on renew |
| `.skilled/skills/system-skilled-bots/runtime/state-service/server.ts` | Modify | Store the highest renewed spend per ready run, return it with a claim; import the lease term |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modify | Thread `ledgerKey` to the route; refuse failed tree writes; pause on a refused spend write; JSDoc |
| `.skilled/skills/system-skilled-bots/runtime/lib/sandbox.ts` | Modify | Branch check before the host fast-forward |
| `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts`, `.skilled/bin/bots.cjs` | Modify | Comment corrections |
| `.skilled/skills/system-skilled-bots/runtime/tests/*.vitest.ts` | Modify | One test per behavior fix |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/lib/gateway.ts
.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts
.skilled/skills/system-skilled-bots/runtime/lib/bridge.ts
.skilled/skills/system-skilled-bots/runtime/state-service/server.ts
.skilled/skills/system-skilled-bots/runtime/lib/runner.ts
.skilled/skills/system-skilled-bots/runtime/lib/sandbox.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A bridged run draws on the gateway ledger keyed `ready-<readyId>`. Each lease renewal sends that ledger's settled spend, the state service keeps the highest value it has seen for the ready run, and a claim returns it. A host that claims the run raises its local ledger's spend to at least that value before the run starts, so a request capped at $0.01 that spent $0.008 on host A is refused on host B once host B adds more than $0.002. The spend reader accepts `ready-` ledgers and reports a ledger's spend minus what was carried into it. |
| REQ-002 | When `writeRunStateFile` returns `{failed}` at the resumed-tree or the new-tree call site, the run settles the unused tree and ends with a `state-service-unavailable` refusal record, as the first call site does. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | `applyHostBundle` refuses the fast-forward when the host's current branch is not `expected.branch`, or when `expected.branch` is null and the host is not on a detached HEAD. |
| REQ-004 | A refused shared spend write-back makes the spend window evaluate with `otherHosts: null`, so the bot pauses closed as it does when the list cannot be read. |
| REQ-005 | The `writeRunStateFile` JSDoc names the three results it returns. `SHARED_LEASE_TERM_MS` is defined once and imported where else it is used. The request-drain and `bots.cjs` comments describe the retry and the channel-list read as the code does them. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Each of REQ-001 to REQ-004 has a vitest case that fails with its fix reverted and passes with it applied.
- **SC-002**: The nine bots suites of the Measured Behavior block pass with at least 242 tests and no failure.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | An older state service rejects the new `spentUsd` field on renew | High: every renewal would fail and fence the run | The field is optional and the service ignores an absent one; the bridge test runs against the real server module |
| Risk | A type error passes vitest, which strips types without checking them | Med | `npm run typecheck` runs the `system-spec-kit` compiler over the package, and each worker diff is read in full |
| Risk | The ready-row column is missing in an existing database | Med | The service adds the column at start when it is absent, and a test opens a database made without it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Sending spend adds one small field to the renewal the bridge already sends, and one read of the local ledger file per renewal.

### Security
- **NFR-S01**: The state service accepts only a finite, non-negative `spentUsd`, and a lower value never lowers the stored one.

### Reliability
- **NFR-R01**: The nine bots suites stay green.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a renewal with no `spentUsd` leaves the stored value unchanged.
- Maximum input: a stored value above the local ledger raises the floor once, and a local ledger already above it is left alone.
- Failure path: a renewal the service fences still stops the run as it does today, whatever spend it carried.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 14/25 | Seven files, about 250 lines with tests |
| Risk | 14/25 | Spend caps, cross-host leases and git fast-forwards |
| Research | 6/20 | The sites are cited by the synthesis; P1-3 needed a design choice |
| **Total** | **34/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The P1-3 design was answered "Mirror spend on renew" on 2026-12-19.
<!-- /ANCHOR:questions -->
