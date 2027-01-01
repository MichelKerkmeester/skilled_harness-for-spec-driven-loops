---
title: "Feature Specification: Phase 1: research-merge-unslop-anything-and"
description: "Research on merging unslop-anything and apple-design-skill into one new sk-design mode called sk-design-improver."
trigger_phrases:
  - "research merge unslop anything and"
  - "phase 1 research merge unslop anything"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: research-merge-unslop-anything-and

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2027-01-01 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 3 |
| **Predecessor** | None |
| **Successor** | 002-build-improver-mode |
| **Handoff Criteria** | `research/research.md` answers the six questions and names what to build first |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the sk-design-improver packet.

**Scope Boundary**: research only. No skill, command or agent file changes.

**Dependencies**:
- Offline copies of both external projects in `external/`, which git ignores.

**Deliverables**:
- `research/research.md` with a recommendation, and two follow-up phases.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Two external skills each help an agent find and fix weak interface design. The sk-design hub has no mode for that job, and its rules say that reviewing a screen belongs to `sk-code`. Copying both skills in would bring double ownership, a 975,628-byte detector and text that the MIT License does not cover.

### Purpose
Decide what sk-design-improver owns, what it takes from both projects and how to prove that it improves a real screen.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ wc -c < external/unslop-anything/skills/unslop-anything/scripts/detect.js
  975628
$ ls research/lineages/*/iterations/iteration-*.md | wc -l
      10
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Read both projects and the current sk-design, sk-code-frontend and design agent files.
- Run five research iterations on each of the two models the operator named.
- Check the load-bearing claims against the files and write one recommendation.

### Out of Scope
- Building the mode - phase 2 owns it.
- Testing the mode on a real screen - phase 3 owns it.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `research/research.md` | Create | The synthesis and recommendation |
| `research/lineages/` | Create | The evidence trail of both workers |
<!-- /ANCHOR:scope -->


---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Five iterations run on each named model | `ls research/lineages/*/iterations/iteration-*.md` lists ten files |
| REQ-002 | The synthesis answers the six questions of the topic | `research/research.md` names questions a to f in its sections |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | No Apple guideline text is tracked | `git ls-files external` prints nothing |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Every repository line cited in `research/research.md` exists and says what the page claims.
- **SC-002**: The recommendation names a test that could reject the mode.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The two external copies | The cited external lines cannot be read after a clean checkout | Clone the named commits again |
| Risk | Workers cite from memory | A wrong claim enters the recommendation | The lead checked the load-bearing claims and lists the corrected ones |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Which real screens should phase 3 use?

### Research Findings

<!-- BEGIN GENERATED: deep-research/spec-findings -->
- Build the mode as workflow text first, without a new script.
- The mode owns the procedure and the evidence. `sk-code-frontend` keeps every design rule and receives the missing tells.
- Skip `detect.js`, `record.js` and `contrast.mjs`. The chart mode already holds working contrast code.
- Never commit Apple's guideline pages.
- Improve requests route to `sk-code` today, so the build must move some phrases and replay them.
- Ship the mode only if it beats plain `sk-code` in a blind two-screen test.

Source: `research/research.md`
<!-- END GENERATED: deep-research/spec-findings -->
<!-- /ANCHOR:questions -->

---


