---
title: "Feature Specification: Phase 2: wave 2 targeted follow-up review"
description: "Second review wave aimed at the gaps wave 1 left: Vibe pool concurrency and account failover, the bots test slimming and fail-closed sweep, the session-handover arming refactor, and the CLI roster and retired-CLI removal."
trigger_phrases:
  - "review wave 2 targeted follow"
  - "cross phase deep review wave 2"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: wave 2 targeted follow-up review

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
| **Phase** | 2 of 3 |
| **Predecessor** | 001-review-wave-1-expansive-review |
| **Successor** | 003-review-wave-3-uncovered-phases |
| **Handoff Criteria** | Each of the four nodes is answered or named as a gap, and every finding is confirmed or dropped by the orchestrator |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the cross-phase deep review. Wave 1 converged on two of its lineages before they read the lead's steering file, and its fourth lineage ran too slowly to reach the CLI and advisor node. This wave reviews exactly those gaps, one node per lineage, on the same executor and pooled accounts.

**Scope Boundary**: the same commit range and scope file as wave 1 (`cd900322f37..58f3c34bde9`), narrowed to the four questions in section 3.

**Dependencies**:
- Wave 1 results in `../001-review-wave-1-expansive-review/review/`

**Deliverables**:
- `review/` state and `review/review-report.md`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Wave 1 gave the deep-loop quota and stall recovery work about four passes that never examined the Vibe account pools under concurrent lineages or the single-dispatch failover helper. It did not confirm that the bots test slimming kept every guarded behavior, did not compare the session-handover arming refactor with the old logic row by row, and did not review the CLI rosters, the retired-CLI removal or the advisor fixes.

### Purpose
Close those four gaps with evidence-backed findings or a clean result.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
wave 1 lineages: m5-1 11 iterations, m5-2 8, m5-3 8 (converged); m5-4 2 iterations after 50 minutes
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Review Vibe pool seeding and copy-back under concurrent lineages, the exhausted-account state file, `quota-failover-run.cjs` retry rules and the locked `opencode.db` wait in `.skilled/skills/system-deep-loop/runtime/scripts/`.
- Review the bots test slimming in phases 028 and 029 for removed assertions with no surviving test, and the eleven fail-closed paths of commit `46e4e824de3` for sibling call sites that still fail open.
- Compare the session-handover arming decision before and after commit `cbd3687cc6b`, and check the carried operator instruction of commit `48b783b0096`.
- Review the CLI roster rows (GPT-6.3 Astra, GPT-6.2 Sol, Muse Ember 1.1, Mistral 5 Flash), live references left by the retired Devin, Cursor and DSH removal, and the advisor routing fixes `b818b6137e2` and `cad1f2273b2`.

### Out of Scope
- Fixing any finding - this review reports only
- Phases wave 1 already covered with four or more passes - re-reviewing them would repeat work

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `specs/system-deep-loop/review-lineage/006-cross-phase-deep-review/002-review-wave-2-targeted-follow/review/` | Create | Run state, iterations and review report |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Each of the four nodes gets at least one evidence-bearing iteration | The node store shows each node answered, or the synthesis names it as a gap |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | Every kept finding is confirmed by the orchestrator at its cited line | The parent synthesis lists only confirmed findings |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `review/review-report.md` exists for this wave.
- **SC-002**: The parent synthesis states for each of the four gaps whether it closed clean or with findings.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Vibe pooled accounts | A spent account stops a lineage | The pools move a run to vibe-b on a usage limit |
| Risk | Wave 1's last lineage still runs beside this wave | Five concurrent lineages on one account | Each lineage owns its own folder, and sibling run folders are exempt from each other's write containment while locked |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->
