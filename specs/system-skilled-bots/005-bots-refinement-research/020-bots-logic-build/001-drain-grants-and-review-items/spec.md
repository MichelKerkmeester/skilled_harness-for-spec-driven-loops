---
title: "Feature Specification: Phase 1: drain-grants-and-review-items"
description: "The drain dispatches a run that already spent its whole time budget again, a standing grant still answers for a run whose request tripped a high injection rule, a full memory still raises a proposal confirm will refuse, and a manual run approves a drifted definition without showing it. This phase closes those four silent paths."
trigger_phrases:
  - "drain grants and review items"
  - "phase 1 drain grants and review items"
  - "drain budget quarantine"
  - "grant injection warning"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: drain-grants-and-review-items

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 14 |
| **Predecessor** | None |
| **Successor** | 002-listener-credentials |
| **Handoff Criteria** | The four routes are pinned by tests and the runtime suite reports 0 failed in the build worktree |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the bots logic build, which lands the ranked fixes of the skilled integration research. It carries research ranks 1, 2, 8, 11, in build wave 1; effort S for each of the four, risk low.

**Scope Boundary**: The drain routing of failed runs, the grant check in the runner, the memory-proposal raising path and the manual-run drift approval. The injection scan stays audit-only and a manual run still approves.

**Dependencies**:
- None: wave 1, independent of every other phase

**Deliverables**:
- A table-driven `routeOutcome` test with one row per failed reason, and `maxDurationReached` routed to quarantine
- A per-bot opt-in for retrying a `timeout`, off by default
- Grants skipped for a run whose request carries a `high` injection warning
- A memory proposal raised only when memory has room and the fact is new
- A manual run over a drifted definition that prints the drifted files and records `approval-renewed-over-drift`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`NO_RETRY_FAILURES` in `request-drain.ts` holds four reasons, and every other `failed` reason returns `retry`, so a run that ended on `maxDurationReached` (dispatch.ts line 1053) is dispatched again within the three-attempt bound, often after it edited files. `decideApproval` reads only the kind and the grant, and `approval-ladder.ts` names no `injectionWarnings`, so text that tripped a `high` rule can steer a run into an action a standing grant approves unseen. The memory-proposal path never checks room against the 60-entry, 3,600-byte cap or compares the fact with what is stored or proposed. A manual run over a drifted definition re-approves it and records nothing that says so.

### Purpose
A run that spent its budget, a flagged request, a full memory and a drifted manual run each end visibly, never silently.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'const NO_RETRY_FAILURES' .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts
195:const NO_RETRY_FAILURES = new Set([RESULT_EVENT_UNRECORDED, 'decision-marker-empty', POSTCHECK_FAILED, STOPPED_BY_OPERATOR]);
$ rg -n "reason: 'maxDurationReached'" .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts
1053:      ? { clean: false, reason: 'maxDurationReached', detail: null, class: 'budget', runnerExit, stdout, stderr, elapsedMs, dispatched: true }
$ rg -c 'injectionWarnings' .skilled/skills/system-skilled-bots/runtime/lib/approval-ladder.ts
(no output, exit 1)
$ rg -n 'export const MEMORY_LIMITS' .skilled/skills/system-skilled-bots/runtime/lib/memory.ts
25:export const MEMORY_LIMITS = Object.freeze({ entries: 60, bytes: 3600, text: 400 });
$ rg -c 'approval-renewed-over-drift' .skilled/skills/system-skilled-bots/runtime/lib/runner.ts
(no output, exit 1)
```

Measured on `5bd376a5991`, 2026-12-12, from the checkout root. The two empty counts show that neither the approval ladder nor the runner knows the warning or the drift observation today.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Route `maxDurationReached` to quarantine in `routeOutcome`, and add a table-driven test with one row per failed reason dispatch and the runner can produce.
- Quarantine a `timeout` unless the bot opts in with a definition key (proposed `retry_timeout: true`, default off), which then retries under the existing bound.
- Skip any standing grant for a run whose request carries an injection warning of severity `high`, so the action falls back to asking.
- Before raising a memory-proposal item, refuse it when memory has no room or when the same fact is already stored or already proposed, with an observation naming the reason.
- When a manual run approves a drifted definition, print the drifted files on stderr and record an `approval-renewed-over-drift` observation.

### Out of Scope
- Making the injection scan refuse anything - it stays audit-only by an earlier decision; this phase only adds asks
- A stuck-loop judge - phase 011, which builds on this routing table
- Narrowing grants by target - phase 012

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$L/request-drain.ts` | Modify | Route maxDurationReached to quarantine; read the timeout opt-in |
| `$L/definition.ts`, `$K/assets/bot-template.txt` | Modify | The timeout retry opt-in key, default off, documented |
| `$L/runner.ts` | Modify | The grant guard on high warnings; the memory room and duplicate checks; the drift observation |
| `$L/approval.ts`, `$B` | Modify | The list of drifted files a manual run approves, printed by bots run |
| `$R/tests/request-queue.vitest.ts`, `runner.vitest.ts`, `memory.vitest.ts`, `approval.vitest.ts`, `cli-run.vitest.ts` | Modify | The routing table and the new cases |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | `routeOutcome` returns quarantine for `maxDurationReached`, and a table test holds one row per failed reason. | `npx vitest run --no-coverage tests/request-queue.vitest.ts -t 'routeOutcome'` prints 0 failed with a maxDurationReached row |
| REQ-002 | A `timeout` quarantines unless the bot opts in; an opted-in bot retries within the existing three attempts. | Two timeout rows in the same table, one per setting |
| REQ-003 | A granted kind asks when the run's request carries a `high` injection warning, and stays granted for a `low` or no warning. | `npx vitest run --no-coverage tests/runner.vitest.ts -t 'injection'` prints 0 failed |
| REQ-004 | A full memory, a stored fact or an already proposed fact raises no review item and records an observation with the reason. | `npx vitest run --no-coverage tests/runner.vitest.ts -t 'memory proposal'` prints 0 failed |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-005 | A manual run over drift prints the drifted files once on stderr and records `approval-renewed-over-drift`; a manual run with no drift prints nothing new. | `npx vitest run --no-coverage tests/cli-run.vitest.ts -t 'drift'` prints 0 failed |
| REQ-006 | The bot template documents the timeout opt-in, and every shipped recipe still passes the checker. | `node $K/scripts/bot-check.cjs .` prints no new failure |

The build checks these against `acceptance-criteria.md`, which the loop treats as this phase's evidence bar.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run --no-coverage tests/request-queue.vitest.ts -t 'routeOutcome'` prints 0 failed, and its table routes maxDurationReached to quarantine.
- **SC-002**: `npx vitest run --no-coverage` in `$R` prints 0 failed with the new runner cases for warnings, memory and drift.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The list of failed reasons dispatch and the runner can produce | A reason missed by the table routes by the default retry | Setup lists every reason from the code before the table is written, and the table fails on an unlisted reason. |
| Risk | A bot that relied on a timed-out retry stops being retried | Low | The opt-in key restores it per bot, and the quarantine is visible in status. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Does any operator bot rely on a timeout retry today? UNKNOWN until the build greps the repository bots for long `timeoutSeconds`; the opt-in covers it either way.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Source research**: `../../016-skilled-integration-research/research/research.md`, section 11, ranks 1, 2, 8, 11
