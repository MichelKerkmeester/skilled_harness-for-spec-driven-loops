---
title: "Feature Specification: Phase 1: wave 1 expansive review of work since 2026-12-17"
description: "Expanded deep review of every phase built on main since 2026-12-17T00:00, checking shipped code and docs against each phase's spec and acceptance criteria."
trigger_phrases:
  - "review wave 1 expansive review"
  - "cross phase deep review wave 1"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: wave 1 expansive review of work since 2026-12-17

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-18 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 3 |
| **Predecessor** | None |
| **Successor** | 002-review-wave-2-targeted-follow |
| **Handoff Criteria** | The fan-out run reaches synthesis and every worker finding is confirmed or dropped by the orchestrator |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the cross-phase deep review. It runs `/deep:review` as an expansive fan-out on `cli-mistral-vibe` with the `mistral-5-flash` alias, through the pooled Vibe accounts.

**Scope Boundary**: the phases and code listed in section 3, as committed on `main` between `cd900322f37` (the last commit before 2026-12-17T00:00) and `58f3c34bde9`. Files touched only by trigger-index rebuilds or last-active-child pointer rebases are out of scope.

**Dependencies**:
- `vibe 3.2.4` on PATH and the signed-in pool homes `vibe-a` and `vibe-b`
- `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` for the lineages

**Deliverables**:
- `review/` state and `review/review-report.md` from the run
- An orchestrator verification pass over every finding, recorded in the parent synthesis
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
About thirty phases across bots, spec-kit, session handover, the deep-loop runtime, CLI rosters and the skill advisor shipped on `main` in one day. Each closed with its own checks, but no review has compared what shipped with what each spec and acceptance table claims, or looked for bugs one phase introduced in code another phase also touched.

### Purpose
Every phase in scope gets a correctness, security, traceability and maintainability pass, and every confirmed defect is ranked with a file:line and a failure scenario.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ git log --since=2026-12-17T00:00 --format='%h' 58f3c34bde9 | wc -l
236
$ git log --since=2026-12-17T00:00 --format='%h' 58f3c34bde9 | tail -1
204092b0ee4   (parent cd900322f37)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Review the bots phases under `specs/system-skilled-bots/005-bots-refinement-research/`: `025-hapimatic-core-research`, `026-hapimatic-recs-build` (001-005), `027-safety-layer-fixes`, `028-test-suite-slimming`, `029-test-suite-slimming-pass-2`, `022-cloud-hosting-build` (013, 014, 015), `024-omega-recs-build` (007, 011, 012), `019-one-screen-redesign/008-docs-and-pictures` and `021-messaging-channels-build/018-channel-list-alignment`, with the code under `.skilled/skills/system-skilled-bots/` they changed.
- Review the spec-kit phases `specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings` (001-005), `009-command-only-spec-gate/008-deep-loop-phased-folder` and `specs/system-speckit/runtime-and-release/008-v4-2-2-0-release-notes-priority`, with the code under `.skilled/skills/system-spec-kit/`, `.skilled/hooks/`, `.skilled/commands/` and the v4.2.2.0 changelog they changed.
- Review `specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons` (001-004) and the code under `.skilled/hooks/session-handover/`.
- Review `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery` (001-006) and the code under `.skilled/skills/system-deep-loop/runtime/`.
- Review `specs/system-cli-orchestration/model-rosters/012`, `013` and `014`, `runtime-lifecycle/003-cli-hermes-deprecation/004-residue-and-machine-cleanup`, the retired Devin, Cursor and DSH removal in `specs/z_other/011-deprecated-cli-remnant-removal`, and `specs/system-skilled-advisor/codebase-conformance/002-advisor-test-drift/004-vitest-suites-green-on-main` with the advisor alignment commits `b818b6137e2` and `cad1f2273b2`.

### Out of Scope
- Fixing any finding - this review reports only
- Commits that only rebuild the trigger index or rebase last-active-child pointers - they are generated metadata

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `specs/system-deep-loop/review-lineage/006-cross-phase-deep-review/001-review-wave-1-expansive-review/review/` | Create | Run state, iterations and review report |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Every in-scope phase is reviewed by at least one iteration | Each seeded frontier node reaches `answered` or is named as a coverage gap in the synthesis |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | Every kept finding is confirmed by the orchestrator at its cited line | The synthesis lists only findings whose file:line was opened and read |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `review/review-report.md` exists and the run's state log records at least one iteration per lineage.
- **SC-002**: The parent synthesis ranks confirmed findings P0, P1 and P2 with file:line and a failure scenario.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Vibe account usage limits | A lineage stops mid-run | The fan-out reads the vibe-a and vibe-b pools and moves a run to vibe-b on a usage limit |
| Risk | Other live sessions write to the shared checkout during the run | Write containment attributes their files to a lineage | The default preserve remedy keeps their bytes, and the synthesis ignores containment advisories for files this run did not touch |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->
