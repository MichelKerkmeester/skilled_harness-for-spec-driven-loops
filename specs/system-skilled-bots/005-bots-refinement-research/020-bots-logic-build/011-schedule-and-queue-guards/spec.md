---
title: "Feature Specification: Phase 11: schedule-and-queue-guards"
description: "A digest that should fire at 09:00 still runs at 17:00 after a wake, a rare claim race can run one request twice, and a run that repeats the same tool error is never ended because stall_minutes fires only on silence. This phase adds an optional misfire policy, fixes the stale-sidecar race and adds an optional stuck-loop judge, each after a short design note."
trigger_phrases:
  - "schedule and queue guards"
  - "phase 11 schedule and queue guards"
  - "bot misfire policy catch_up"
  - "stale sidecar claim race"
  - "stuck loop judge"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 11: schedule-and-queue-guards

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 11 of 14 |
| **Predecessor** | 010-cli-contracts-and-status-reads |
| **Successor** | 012-grants-and-secrets |
| **Handoff Criteria** | Each of the three guards has its ADR and its test, and the runtime suite passes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 11** of the bots logic build, which lands the ranked fixes of the skilled integration research. It carries research ranks 17, 23, 24, in build wave 4; effort M, S and M, risk low, low and medium (false positives).

**Scope Boundary**: The slot accounting and fire path, the request queue's claim sidecars and the runner's output watch. Overlap, DST and lease liveness are already covered and untouched.

**Dependencies**:
- Wave 4: builds after the wave 3 merges; rank 24 needs 001's routing table (rank 1) for its no-retry reason.

**Deliverables**:
- An optional `catch_up` setting (`run`, `skip` or a maximum lateness) that refuses a stale fire by name
- A claimer that removes only its own sidecar and ages a sidecar-less claim from its claim time
- An optional stuck-loop judge that ends a run repeating one tool error under a reason the drain does not retry
- Three ADRs in this phase's decision-record.md, one per guard
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Lateness is classed and recorded but never acted on: no `catch_up` or misfire setting exists in definition.ts, runner.ts or slot-accounting.ts. In the queue, `writeOwner` deletes a dead holder's sidecar, a lost rename deletes the path it wrote, and a claim with no sidecar falls back to the file's mtime with a `CLAIM_GRACE_MS` of 5 minutes, so a rare interleaving can run one request twice. The runner has no stuck detector, and `stall_minutes` judges only silence.

### Purpose
Stale fires, double claims and error loops each end by a named rule instead of running on.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'catch_up|misfire' .skilled/skills/system-skilled-bots/runtime/lib/definition.ts .skilled/skills/system-skilled-bots/runtime/lib/runner.ts .skilled/skills/system-skilled-bots/runtime/lib/slot-accounting.ts
(no output, exit 1)
$ rg -n 'const CLAIM_GRACE_MS' .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts
91:const CLAIM_GRACE_MS = 5 * 60_000;
$ rg -c 'stuck|repeated-error' .skilled/skills/system-skilled-bots/runtime/lib/runner.ts
(no output, exit 1)
```

Measured on `5bd376a5991`, 2026-12-12, from the checkout root. The two empty searches show neither a misfire policy nor a stuck detector exists.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Write ADR-001 to ADR-003 in `decision-record.md` before any code: the misfire setting's shape and default, the claim fix, and the judge's rule and threshold.
- Add an optional `catch_up` key: `run` (today's behavior, the default), `skip`, or a maximum lateness in minutes; a stale fire is refused as `misfire-skipped`.
- Make the claimer delete only a sidecar it wrote, and age a sidecar-less claim from the claim time recorded in the claim, with a deterministic two-claimer test.
- Add an optional judge (proposed `stuck_repeats`) that ends a run after the same tool error repeats N times, with reason `stuck-repeating-error` in the drain's no-retry set.

### Out of Scope
- Overlap, DST and time-zone fixes - eliminated by the research; the lease and slot-lister tests cover them
- Turning the judge on by default - false positives are the risk; it stays opt-in

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$P/decision-record.md` | Create | ADR-001 to ADR-003 |
| `$L/definition.ts`, `$K/assets/bot-template.txt` | Modify | catch_up and the judge key |
| `$L/slot-accounting.ts`, `$L/runner.ts` | Modify | Refuse a stale fire by name; watch for repeated errors |
| `$L/request-queue.ts` | Modify | Own-sidecar removal; claim-time ageing |
| `$L/request-drain.ts` | Modify | stuck-repeating-error joins the no-retry set |
| `$R/tests/slot-accounting.vitest.ts`, `race.vitest.ts`, `runner-hardening.vitest.ts`, `request-queue.vitest.ts` | Modify | One case per guard |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | ADR-001 to ADR-003 exist before the code they govern. | `rg -c '^### ADR-00[123]' $P/decision-record.md` prints 3 |
| REQ-002 | With `catch_up: skip` or a lateness limit, a fire past its slot is refused as `misfire-skipped`; with no setting the fire runs as today. | `npx vitest run --no-coverage tests/slot-accounting.vitest.ts -t 'catch_up'` prints 0 failed |
| REQ-003 | Two claimers racing on a request whose dead holder left no sidecar run it once. | `npx vitest run --no-coverage tests/race.vitest.ts -t 'sidecar'` prints 0 failed |
| REQ-004 | With `stuck_repeats` set, a run whose child repeats one tool error that many times ends as `stuck-repeating-error`, and the drain quarantines it; an error whose text changes leaves the run alone. | `npx vitest run --no-coverage tests/runner-hardening.vitest.ts -t 'stuck'` prints 0 failed |

The build checks these against `acceptance-criteria.md`, which the loop treats as this phase's evidence bar.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Each guard has an ADR and a test that fails without it.
- **SC-002**: `npx vitest run --no-coverage` in `$R` prints 0 failed.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 001's routing table | The judge's reason has no row | Build after the wave 3 merges, which follow 001. |
| Risk | The judge ends a run that was legitimately retrying a flaky tool | Med | Opt-in only, a threshold in the ADR, and a test with an error that changes text between repeats. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Does the stale-sidecar race happen in practice? UNKNOWN; the deterministic two-claimer test settles whether the fix is needed, and the ADR records the result.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Source research**: `../../016-skilled-integration-research/research/research.md`, section 11, ranks 17, 23, 24
