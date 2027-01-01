---
title: "Feature Specification: Phase 2: build-improver-mode"
description: "Build sk-design-improver for web and mobile screens, with the unslop detector, a page probe and a fresh-eyes review."
trigger_phrases:
  - "build improver mode"
  - "phase 2 build improver mode"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: build-improver-mode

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
| **Phase** | 2 of 3 |
| **Predecessor** | 001-research-merge-unslop-anything-and |
| **Successor** | 003-two-screen-test |
| **Handoff Criteria** | The mode is reachable by routing and its checks pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the sk-design-improver packet.

**Scope Boundary**: the mode, its scripts, its routing and the matching rules in `sk-code-frontend`.

**Dependencies**:
- The recommendation in `../001-research-merge-unslop-anything-and/research/research.md`, as changed by the operator decisions in section 3.

**Deliverables**:
- The mode, the command `/design:improve` and its tests.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Someone who asks to make an existing web or mobile screen look less generic reaches `sk-code`, which has rules but no fixed way to diagnose, fix and check the screen. The hub has no mode for it.

### Purpose
Give sk-design one mode that finds and fixes weak design in web, React Native, Expo, Swift and native Android screens.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node scripts/detect.js --json <each sk-design mode>, number of findings
diagram 86, md-generator 34, loop-artifact 25, chart 1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### Operator Decisions (2027-01-01)
These replace the matching parts of the research recommendation.

- The list of generic-design signs lives in `sk-code-frontend` and in the new mode.
- The mode supports a fresh-eyes check by a sub-agent.
- The detector with its `scan` command and the page probe are included.
- The wiring record is included.
- Mobile apps are covered, with React Native and Expo, Swift and native Android first.

### In Scope
- Build the mode with a diagnose, agree, fix, check and report workflow.
- Keep one sign list in two places: identical files, and a test that fails when they differ.
- Ship `detect.js` at version 4.1.0 from commit cb36b17 with its MIT notice, with only issue numbers removed from its comments, and call it through `scan`.
- Ship `dom-probe.js` from the same version and commit with its MIT notice, with only issue numbers removed from its comments. Without a browser the report says "not checked".
- Ship `record.js` from the same version and commit with its MIT notice, with only issue numbers removed from its comments. It saves every link, field and handler before an edit and lists what went missing after it.
- Write mobile guides for the three first stacks, in our own words.
- Allow this mode to start one reviewer that sees only the result and the product description. Without sub-agents the report says that no fresh look happened.
- Add the review vocabulary for numbers, live indicators, keyboard use and zoom.

### Out of Scope
- Charts, diagrams and boards - their own guides prescribe styles that the detector flags, so `scan` refuses those folders.
- Flutter, Ionic and other stacks - the detector reads them, but they get no guide.
- Styles, scores, saved visits, the edit hook and the GitHub action - left out of the first version.
- Apple's guideline pages - the MIT License does not cover them.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/sk-design/sk-design-improver/` | Create | The mode, its guides, the three scripts, notices and tests |
| `.skilled/skills/sk-design/` | Modify | Hub text, registry, router and metadata |
| `.skilled/skills/sk-code/sk-code-frontend/references/` | Modify | The sign list and its link from H39 |
| `.skilled/skills/sk-code/graph-metadata.json` | Modify | Phrases that move to the new mode |
| `.skilled/commands/design/improve.md` | Create | The command, with its runtime mirrors |
| `.skilled/agents/design.md` | Modify | The improve path, with its mirrors |
<!-- /ANCHOR:scope -->


---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Improve requests for web and mobile screens reach the mode | The routing replay sends a web, an Expo, a Swift and an Android request to `sk-design-improver` |
| REQ-002 | A plain UI code review still reaches `sk-code` | The replay of "review the UI code of the login page" returns `sk-code` |
| REQ-003 | The two sign lists cannot drift | The test passes on equal files and fails after a one-word change in either |
| REQ-004 | The detector works on all first stacks | One weak fixture each for web, React Native, Swift and Android gives a finding, and one clean fixture each gives none |
| REQ-005 | No Apple guideline text is added | `git ls-files` lists no file from `references/hig/` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-006 | The page probe reports a known overflow | A fixture page in a Linux container returns the overflow, and a run without a browser reports "not checked" |
| REQ-008 | The wiring record reports a lost control | After a fixture loses one link, `record.js --check` names that link and exits 2 |
| REQ-007 | The fresh-eyes reviewer gets no edit history | The reviewer brief holds only the result, the product description and the criteria |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `/design:improve` runs from diagnosis to report on one web and one mobile fixture.
- **SC-002**: The parent hub gate and the routing replay pass.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | A browser for the page probe | No measured overflow or target sizes | Run it in a Linux container and report "not checked" otherwise |
| Risk | False alarms from the detector | Needless edits | Treat a hit as a lead, read the code first and keep a list of accepted exceptions |
| Risk | The copied detector ages | New signs are missed | Pin the version and replace the whole file on an update, then remove the issue numbers from its comments again |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---

