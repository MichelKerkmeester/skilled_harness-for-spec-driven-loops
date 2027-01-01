---
title: "Feature Specification: Phase 5: move-into-frontend"
description: "Three requests that ask to improve a screen make the compiled route answer defer, so no design guidance loads. This phase moves the useful parts of the sk-design-improver mode into sk-code-frontend."
trigger_phrases:
  - "move into frontend"
  - "phase 5 move into frontend"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 5: move-into-frontend

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2027-01-01 |
| **Branch** | `worktrees/833-sk-design-improver` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 6 |
| **Predecessor** | 004-improve-and-retest |
| **Successor** | 006-project-code-hubs |
| **Handoff Criteria** | The change is on main, so a project can pin that commit |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the Move the useful improver parts into sk-code-frontend and give two projects a code hub specification.

**Scope Boundary**: This phase changes the sk-code skill hub and its sk-code-frontend packet. The two project repositories belong to the next phase.

**Dependencies**:
- The route work order needs the reference and guide files from the content and mobile work orders
- The route work order needs the lost-control script from the script work order
- The generated files need the repository generators

**Deliverables**:
- The two references and the three mobile guides in sk-code-frontend
- The lost-control script with its tests
- Four router intents with their words in the three places that must agree
- Four playbook scenarios
- Versions, changelogs, generated files and the compiled routing of sk-code
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The separate mode sk-design-improver failed both About retests. The operator chose on 2027-01-01 to move its useful parts into sk-code-frontend. Today the requests "improve the design of the About page in the app", "make the About screen look better and less generic" and "which spacing and colour should the About page use" make the compiled route answer `defer`, so no design guidance loads. The requests "fix the visual hierarchy of the About page" and "redesign the settings page" do load guidance today.

### Purpose
Move the useful parts of the failed mode into sk-code-frontend so that a request to improve an existing screen loads design guidance.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node .skilled/bin/compiled-route.cjs --hub sk-code --prompt "improve the design of the About page in the app"
{"hubId":"sk-code","action":"defer","selectionKind":null,"targets":[],"effectivePolicyHash":"3f8f22c30d99209b6606f330808a55dcf3e755c789fb70a3f43e9d728b0acddc","generation":2}
```

The Problem Statement quotes the `"action":"defer"` line above as its evidence: the route loads no design guidance for this request.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add the two references `improve-existing-screen.md` and `generic-design-signs.md` to sk-code-frontend
- Add the three mobile guides `mobile-swift.md`, `mobile-react-native-expo.md` and `mobile-android.md`
- Add the small lost-control script with its tests
- Add four router intents with their words in the three places that must agree
- Add four playbook scenarios
- Update the versions and the changelogs
- Regenerate the generated files and the compiled routing of sk-code

### Out of Scope
- The mode sk-design-improver and its command - the operator took it out on 2027-01-01
- The detector and the page probe - the detector was to go and the new script replaces the old check
- The two project repositories - the next phase turns their code skills into parent hubs
- Any promise that an agent leaves a good screen alone - both About retests showed that written rules do not stop the edits

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/sk-code/sk-code-frontend/references/improve-existing-screen.md` | Create | The order of work for improving an existing screen |
| `.skilled/skills/sk-code/sk-code-frontend/references/generic-design-signs.md` | Create | The signs of generic design with their reasons and fixes |
| `.skilled/skills/sk-code/sk-code-frontend/references/mobile-swift.md` | Create | The Swift screen review |
| `.skilled/skills/sk-code/sk-code-frontend/references/mobile-react-native-expo.md` | Create | The React Native and Expo screen review |
| `.skilled/skills/sk-code/sk-code-frontend/references/mobile-android.md` | Create | The Android screen review |
| `.skilled/skills/sk-code/sk-code-frontend/assets/scripts/check-lost-controls.cjs` | Create | The lost-control check with its tests |
| `.skilled/skills/sk-code/sk-code-frontend/ROUTER.md` | Modify | Four new intents with weight 4 |
| `.skilled/skills/sk-code/ROUTER.md` and `hub-router.json` | Modify | The same words in the two hub places |
| `.skilled/skills/sk-code/sk-code-frontend/SKILL.md` and `README.md` | Modify | The new files, the script and the counts |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/` | Create | Four new scenarios |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/manual-testing-playbook.md` | Modify | The registration and the counts |
| `.skilled/skills/sk-code/sk-code-frontend/changelog/v1.4.0.0.md` | Create | The changelog for sk-code-frontend 1.4.0.0 |
| `.skilled/skills/sk-code/changelog/v3.12.22.0.md` | Create | The changelog for sk-code 3.12.22.0 |
| Generated files such as `leaf-manifest.json` | Modify | Regenerated with the repository generators |
| `.skilled/bin/lib/compiled-routing/` | Modify | The compiled routing manifest |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/sk-code/sk-code-frontend/ROUTER.md
.skilled/skills/sk-code/ROUTER.md
.skilled/skills/sk-code/hub-router.json
.skilled/skills/sk-code/sk-code-frontend/references/improve-existing-screen.md
.skilled/skills/sk-code/sk-code-frontend/references/generic-design-signs.md
.skilled/skills/sk-code/sk-code-frontend/references/mobile-swift.md
.skilled/skills/sk-code/sk-code-frontend/references/mobile-react-native-expo.md
.skilled/skills/sk-code/sk-code-frontend/references/mobile-android.md
.skilled/skills/sk-code/sk-code-frontend/assets/scripts/check-lost-controls.cjs
.skilled/skills/sk-code/sk-code-frontend/assets/scripts/tests/check-lost-controls.test.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Each of the three failing requests routes to sk-code-frontend and loads improve-existing-screen.md | The compiled route for "improve the design of the About page in the app", "make the About screen look better and less generic" and "which spacing and colour should the About page use" names sk-code-frontend and lists references/improve-existing-screen.md |
| REQ-002 | The two working requests still route to sk-code-frontend and load web-visual-hierarchy.md | The compiled route for "fix the visual hierarchy of the About page" and "redesign the settings page" still names sk-code-frontend and lists references/web-visual-hierarchy.md |
| REQ-003 | Three unrelated requests still route nowhere near it | "improve the design of the database schema", "make the parser function less generic" and "improve the design of the retry queue" name no sk-code-frontend target |
| REQ-004 | The router words agree in the three places | `node .skilled/skills/sk-code/sk-code-skilled/assets/scripts/verify-router-sync.cjs` prints 5/5 |
| REQ-005 | The lost-control script tells a lost control from a moved one | `node check-lost-controls.cjs --base <ref>` exits 2 when a control is lost and exits 0 when a control only moved |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-006 | The playbook validator passes with 15 scenarios | The validator named in sk-code-frontend/SKILL.md exits 0 and counts 15 scenarios |
| REQ-007 | No detector rule id remains in the moved files | A grep for the old rule ids over the five new reference files prints nothing |
| REQ-008 | The full advisor and doctor suites pass once before landing | Both suites print fail 0 in one run before the landing |
| REQ-009 | Landing goes through sk-git finish | The change lands with the sk-git finish command and sits on main |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The three failing requests load improve-existing-screen.md through sk-code-frontend and the two working requests still load web-visual-hierarchy.md
- **SC-002**: verify-router-sync.cjs prints 5/5 and the playbook validator passes with 15 scenarios
- **SC-003**: The lost-control script exits 2 on a lost control and exits 0 on a control that only moved
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The reference and guide files from the content and mobile work orders | The routing points at files that do not exist yet | Land the routing after those files exist |
| Dependency | The repository generators for the generated files | Generated files drift from their sources | Run the generators and never edit generated files by hand |
| Risk | The routing loads guidance for requests that are not about a screen | Unrelated requests reach sk-code-frontend | REQ-003 keeps the three unrelated requests away from it |
| Risk | No check can promise that an agent leaves a good screen alone | An agent may still edit a healthy screen | The guides say a healthy screen is said to be healthy and that only accepted offers are made |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Should the old record.js check stay? Decision: no. It needs the 970 KB detector file to run and the detector was to go, so a small own script that compares with git replaces it. It sees fewer kinds of controls than the old one.
<!-- /ANCHOR:questions -->

---
