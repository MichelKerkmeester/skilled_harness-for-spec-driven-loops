---
title: "Feature Specification: Phase 8: pool-removal"
description: "The Vibe account pools left the code in phase 007, but the cli-mistral-vibe docs still explained Vibe by the pools it no longer has and one registry comment still described a Vibe pool home. This phase removes that wording."
trigger_phrases:
  - "pool removal"
  - "phase 8 pool removal"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 8: pool-removal

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/818-vibe-pool-leftovers` |
| **Parent Spec** | ../spec.md |
| **Phase** | 8 of 8 |
| **Predecessor** | 007-vibe-native-sign-in |
| **Successor** | None |
| **Handoff Criteria** | The search in REQ-001 prints nothing and the quota and Vibe sign-in suites pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 8** of the quota and stall recovery specification.

**Scope Boundary**: Vibe pool wording in the cli-mistral-vibe docs and its catalog entry, plus one comment. No behavior changes.

**Dependencies**:
- Phase 007, which removed the Vibe pool source from the runtime

**Deliverables**:
- Vibe docs that describe one sign-in without naming pools, a second account or rotation
- A registry comment that matches what the code checks
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The Vibe account pools left the code in phase 007, but the cli-mistral-vibe docs still explained Vibe by the pools it no longer has and one registry comment still described a Vibe pool home. This phase removes that wording. A reader could take the leftover wording as a sign that Vibe pools still exist or can be configured.

### Purpose
The Vibe docs describe the one shared sign-in and nothing about account pools.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Before the change, six lines in these files held the wording and one more sat in the registry comment. After it:
```text
$ rg -n -i 'rotat|second account|pool config|switching account' .skilled/skills/system-cli-orchestration/cli-mistral-vibe .skilled/skills/system-cli-orchestration/feature-catalog/mistral-vibe-dispatch-mode -g '!**/changelog/**'
(no output, exit 1)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Remove pool, second account and rotation wording from the cli-mistral-vibe docs and its feature catalog entry.
- Correct the `checkDataHome` comment in `quota-pool-registry.cjs`.
- Move the retired Vibe pool homes and the old pool file that listed them out of `~/.local/share` to the Trash.

### Out of Scope
- OpenCode Go account pools - the operator chose to keep that account switching.
- Released changelogs and phases 006 and 007 - they record what was true when written.
- The runtime's usage-limit messages - they are behavior, and this phase changes none.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/SKILL.md` | Modify | Drop the two rotation phrases |
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/references/providers-and-models.md` | Modify | Drop the pool, second account and account switch wording |
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/references/cli-reference.md` | Modify | Say a usage limit ends the run |
| `.skilled/skills/system-cli-orchestration/feature-catalog/mistral-vibe-dispatch-mode/mistral-vibe-dispatch-mode.md` | Modify | Drop the rotation phrase |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-pool-registry.cjs` | Modify | Drop the Vibe home clause from one doc comment |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The Vibe docs name no pool, second account or rotation | The search in Measured Behavior prints nothing and exits 1 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | Runtime behavior is unchanged | The quota pool, failover and Vibe sign-in suites pass and the registry diff touches a comment only |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The search in Measured Behavior prints nothing.
- **SC-002**: The three unit suites report 50 passed tests.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 007's shared keychain sign-in | The docs would be wrong without it | The Vibe sign-in suite covers it |
| Risk | A reader no longer learns what a usage limit does | Low | Each doc still says that a usage limit ends the run |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


