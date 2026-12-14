---
title: "Feature Specification: Phase 3: run-cost-capture"
description: "Every run record writes costUsd null, so no spend is visible, and a Linux host moves Vibe onto metered billing from the first day. This phase reads usage from each executor's output into the run record before any executor moves to metered billing."
trigger_phrases:
  - "run cost capture"
  - "phase 3 run cost capture"
  - "run cost capture costUsd"
  - "executor usage parsing"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: run-cost-capture

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 15 |
| **Predecessor** | 002-headless-executor-logins |
| **Successor** | 004-linux-host-move |
| **Handoff Criteria** | Run records carry a reported or priced costUsd for every executor kind whose output reports usage, and null with a named reason otherwise |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the cloud hosting build, which moves system-skilled-bots onto one always-on Linux VM and gives it the push-and-PR output of the hosted coding agents. It plans recommendation rank 6 of the cloud hosting research (wave 1, effort M, risk Low).

**Scope Boundary**: Reading usage from executor output into the run record. No caps, no gateway and no display change.

**Dependencies**:
- None in code. It lands before 004 because a Linux host moves Vibe onto metered billing on day one.

**Deliverables**:
- A per-kind usage parser over recorded fixture output
- A dated price table for kinds that report tokens but no cost
- `budget.measured.costUsd` and `costSource` filled by the runner
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The runner writes `costUsd: null` and `costSource: null` for every executor kind, because no kind reports its spend to the runner yet. Off macOS, Vibe bills the Mistral API budget, and the API-key path for Claude bills per token, so the move to a Linux host starts metered spend with no number on any run record.

### Purpose
Each run record carries the spend its executor reported, or the spend priced from its reported tokens, or null with a named reason, before any executor moves to metered billing.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'costUsd: null' .skilled/skills/system-skilled-bots/runtime/lib/runner.ts
477:        costUsd: null,
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `lib/run-cost.ts` with one usage parser per executor kind over its machine-readable output, kept to the usage fields only.
- Take a reported USD figure as is (`costSource: "executor"`), for example the `total_cost_usd` of `claude -p --output-format json`.
- Price reported token counts with a dated table (`costSource: "tokens@<date>"`) when the output has tokens but no cost.
- Keep `costUsd` null with `costSource: "unreported"` for a kind with no usage, and `"unpriced:<model>"` for a model missing from the table; never write 0.

### Out of Scope
- Cost caps and stopping a run - phase 010 enforces `maxCostUsd` at the gateway.
- Live runs to learn each output format - they spend; fixtures come from the documented formats, and a kind whose format is unknown stays `unreported` (open question 4).
- Changing how `bots runs` prints cost - it already prints `cost -` for null and the number otherwise.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts | Create | Per-kind usage parsers and the dated price table |
| .skilled/skills/system-skilled-bots/runtime/lib/runner.ts | Modify | Fill `budget.measured.costUsd` and `costSource` |
| .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts | Modify | Hand the executor's final output to the parser |
| .skilled/skills/system-skilled-bots/runtime/tests/run-cost.vitest.ts | Create | Parser and pricing cases |
| .skilled/skills/system-skilled-bots/runtime/tests/fixtures/run-cost/ | Create | Recorded output per kind, usage fields only |
| .skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts | Modify | A record with a non-null cost |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Given a claude JSON fixture with `total_cost_usd` 0.0421, the run record holds `costUsd` 0.0421 and `costSource` `executor`. |
| REQ-002 | Given a codex JSON fixture with input and output token counts for a priced model, `costUsd` equals the tokens times the table rate rounded to 6 places, and `costSource` names the table date. |
| REQ-003 | A kind whose output carries no usage keeps `costUsd` null with `costSource` `unreported`, and no path writes 0 for an unknown cost. |
| REQ-004 | Records written before this phase still parse, and `bots runs` prints `cost -` for them. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | A model missing from the price table keeps `costUsd` null with `costSource` `unpriced:<model>`. |
| REQ-006 | The price table names its source URL and the date it was read. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A fixture run of each kind with documented usage output records a non-null `costUsd`.
- **SC-002**: No run record anywhere carries `costUsd: 0` for an unknown cost.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Which executors report usage in machine-readable output (open question 4) | Some kinds stay `unreported` | Fixtures from documented formats only; the operator may add a real capture later, and the gateway (010) measures spend for the API-key path |
| Risk | Prices drift after the table date | Low | The table is dated and the record names the date it priced with |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Parsing adds at most 50 ms to a run on the largest fixture, measured in the test.

### Security
- **NFR-S01**: Only usage numbers and the model name are kept from the output; no prompt or answer text reaches the record.

### Reliability
- **NFR-R01**: A parse error leaves `costUsd` null with `costSource` `parse-error` and never fails the run.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: Empty executor output: `costUsd` null, `costSource` `unreported`.
- Maximum input: Output with several usage events: the parser sums them for the run.
- Failure path: Malformed JSON: `costSource` `parse-error`, the run keeps its own exit.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | About 450 LOC over 6 files |
| Risk | 6/25 | Record field already exists; additive |
| Research | 7/20 | Each kind's usage format needs a documented source |
| **Total** | **23/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Which executor kinds report usage in machine-readable output? Partly UNKNOWN (open question 4): claude JSON and codex JSON are documented; T002 writes the known and unknown kinds in goal.md before any parser is written.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
