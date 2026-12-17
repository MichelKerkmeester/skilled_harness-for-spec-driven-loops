---
title: "Feature Specification: Phase 2: recovery-decider-and-retry-ladder"
description: "The fan-out pool requeues a retryable lineage at once with no delay, so a rate-limited worker that phase 001 makes retryable would hit the same limit straight away. No code decides between retrying later, rerouting, waiting for a known reset or failing."
trigger_phrases:
  - "recovery decider and retry ladder"
  - "phase 2 recovery decider and retry ladder"
  - "decideQuotaAction recovery verdict"
  - "quota retry ladder"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: recovery-decider-and-retry-ladder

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
| **Phase** | 2 of 4 |
| **Predecessor** | 001-quota-error-classes-and-reset-parse |
| **Successor** | 003-quota-pool-registry-and-account-switch |
| **Handoff Criteria** | `decideQuotaAction` returns a `reroute` verdict the pool can act on, and the pool delays retries by the verdict |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Recover deep-loop fan-out workers from provider quota and rate-limit stops specification.

**Scope Boundary**: One pure decider module and its wiring into the pool's retry path and the wait checkpoint. The registry that makes `reroute` possible is phase 003's.

**Dependencies**:
- Phase 001's `rate_limit` class and `reset_at` field
- `buildWaitCheckpoint` and `waitUntilCheckpointExpires` in `runtime/scripts/fanout-run.cjs` (lines 3045 and 3138)
- The retry path in `runtime/scripts/fanout-pool.cjs` (lines 930-950)

**Deliverables**:
- `scripts/lib/quota-recovery.cjs` exporting `decideQuotaAction(failureClass, resetAt, registry)`
- A delayed requeue in the pool and a bounded wait-until-reset through the wait checkpoint
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
In `fanout-pool.cjs` a failure with `retryable === true` is pushed back on the queue on the next line (line 935 in the measured output), and the only timers in the file are the lag ceiling and the post-exit watchdog (lines 808 and 1077). Once phase 001 makes rate limits retryable, the pool would spend its retries within seconds against the same limit. No code chooses between a later retry, another pool, a wait for a known reset or a final failure.

### Purpose
One pure decider picks the recovery action for every quota-family failure, and the pool and the wait checkpoint carry that action out.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'canRetry|queue.push\(index\)|setTimeout' .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs
808:      lagCeilingTimer = setTimeout(() => {
920:        queue.push(index);
930:      const canRetry = result.error.retryable === true && retryCount < maxRetries;
931:      if (canRetry) {
935:        queue.push(index);
1077:      postExitWatchdogTimer = setTimeout(() => {
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `decideQuotaAction(failureClass, resetAt, registry)` returning one of `retry_after_delay`, `reroute`, `wait_until_reset` or `fail`, with a reason.
- Use a 60 s, 5 min, 15 min delay ladder for `rate_limit` with no `reset_at`, capped per lineage per hour.
- Wait for a known `reset_at` through `buildWaitCheckpoint` and `waitUntilCheckpointExpires`, capped near 6 hours, then fail with the reset time in the reason.
- Return `fail` for every class other than `rate_limit` and `quota` (an auth failure lands in `exit` today), and for `quota` when the registry holds no separate-pool target, with a notify-only ledger row.
- Delay the pool's requeue by the verdict and write the verdict into the `retry_scheduled` event.

### Out of Scope
- Building the registry or choosing the reroute target - phase 003 owns it; until then the decider gets an empty registry and never returns `reroute`.
- Retrying `timeout`, `salvage_miss` and `artifact_miss` differently - their current immediate retry stays.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-recovery.cjs` | Create | Pure decider and ladder constants |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs` | Modify | Delay the requeue at the retry path and record the verdict |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | Run the wait-until-reset branch through the wait checkpoint |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-recovery.vitest.ts` | Create | One test per decision row |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `decideQuotaAction('rate_limit', null, emptyRegistry)` returns `retry_after_delay` with 60000, 300000 and 900000 ms on the first three attempts, and `fail` once the per-lineage hourly cap is hit. |
| REQ-002 | `decideQuotaAction` returns `wait_until_reset` when `reset_at` is under the 6-hour cap and `fail` naming the reset time when it is over. |
| REQ-003 | `exit`, `needs_input` and an unknown class return `fail` with no retry, and `quota` with an empty registry returns `fail` with reason `no separate pool`. |
| REQ-004 | The pool does not requeue a delayed lineage before its delay ends, proven with a fake clock in `fanout-pool.vitest.ts`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | `decideQuotaAction('quota', null, registryWithSeparatePool)` returns `reroute` naming the target, so phase 003 only supplies the registry. |
| REQ-006 | The `retry_scheduled` event carries `quota_action` and `delay_ms`. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run tests/unit/quota-recovery.vitest.ts tests/unit/fanout-pool.vitest.ts` from the runtime folder exits 0 with one passing case per decision row.
- **SC-002**: A fan-out lineage fed a scripted 429 shows `retry_scheduled` with `delay_ms: 60000` in its ledger instead of an immediate requeue.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 001's `rate_limit` class and `reset_at` | Without them every quota failure stays final | Phase 002 starts only after 001's handoff check passes |
| Risk | A long wait holds a pool slot for hours | Med | The 6-hour cap and the per-lineage hourly retry cap end the wait with a named reason |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The decider is pure and synchronous; a decision takes under 1 ms.
- **NFR-P02**: A delayed lineage frees its slot while it waits, so other lineages keep running.

### Security
- **NFR-S01**: The decider reads no environment and no credential.
- **NFR-S02**: N/A for data protection: the decider handles class names and timestamps only.

### Reliability
- **NFR-R01**: A wait survives a runner restart through the existing wait checkpoint file.
- **NFR-R02**: Every quota-family failure ends in one of four named verdicts; none falls through.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `reset_at` null and an empty registry give the delay ladder for `rate_limit` and `fail` for `quota`.
- Maximum input: a `reset_at` 7 hours out returns `fail` with the reset time in the reason.
- Failure path: an unknown failure class returns `fail` with reason `unknown class`.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | One new module, two modified runners, one new test file |
| Risk | 14/25 | Changes retry timing in the shared pool |
| Research | 5/20 | Ladder values come from the Hapimatic review |
| **Total** | **31/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Is a per-lineage cap of 3 delayed retries per hour right for the overnight runs? Decision for the plan: yes, revisit after phase 004's ledger read.
<!-- /ANCHOR:questions -->

---
