---
title: "Feature Specification: Phase 3: two-screen-test"
description: "Test the sk-design-improver mode against plain sk-code on one weak and one healthy screen of the transcriber app. The test ran to its end. Points 1 and 4 failed and points 2 and 3 passed. The operator decides whether the mode ships."
trigger_phrases:
  - "two screen test"
  - "phase 3 two screen test"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: two-screen-test

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete. The test ran to its end and its verdict is FAIL. Landing of the mode is open until the operator decides. |
| **Created** | 2027-01-01 |
| **Branch** | `worktrees/833-sk-design-improver` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 3 |
| **Predecessor** | 002-build-improver-mode |
| **Successor** | None |
| **Handoff Criteria** | The operator decides whether the mode ships after reading the four verdicts |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Test the mode against plain sk-code on one weak and one healthy real screen and decide whether it ships specification.

**Scope Boundary**: One weak screen (Insights) and one healthy screen (About) of the transcriber app at commit 9ad93b56d, a Mac app in Swift. Four clones, one worker each. Blind judges on the weak screen. Wiring, contrast and healthy-screen checks on all four versions.

**Dependencies**:
- The mode from phase 2 on branch `worktrees/833-sk-design-improver`. Nothing is landed or pushed.
- The contract in section 8 of `../001-research-merge-unslop-anything-and/research/research.md`.
- The transcriber app at commit 9ad93b56d.

**Deliverables**:
- Four edited versions of the transcriber app, drawn by the app's own screenshot test.
- Blind judge verdicts on the weak screen, two rounds.
- Wiring and contrast measurements on all four versions.
- A verdict on each of the four contract points.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The mode is built but not proven. The research says that if the mode does not beat plain `sk-code`, it does not ship. Someone must test the mode against plain `sk-code` on real screens before the operator can decide.

### Purpose
Test the mode against plain `sk-code` on one weak and one healthy real screen and give the operator the evidence to decide whether the mode ships.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node record.js --check --file wiring.json app
Wiring kept: 4/4 links, 0/0 fields, 116/116 handlers, 4/4 test ids, 0/0 ids, 0/0 routes, 14/14 files.
```
This is the point 2 check on each of the four versions. All four printed this line and exited 0.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Run the mode and plain `sk-code` on the Insights screen (weak) and the About screen (healthy) of the transcriber app.
- Draw all four versions with the app's own screenshot test, filter ScreenshotReferenceRenderTests.
- Ask blind judges which weak-screen version they prefer, in two rounds.
- Check wiring with `record.js --check` on all four versions.
- Check contrast of every changed text pair with a WCAG script.
- Check the healthy screen for edits beyond small refinements the mode offers first.

### Out of Scope
- The other tests of the app - only the screenshot test filter ScreenshotReferenceRenderTests ran.
- Web and phone screens - only a Mac app in Swift was compared with `sk-code`.
- Landing the mode - the operator decides. Nothing is landed or pushed.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `src/insights-mode/app`, `src/insights-code/app`, `src/about-mode/app`, `src/about-code/app` | Create | Four clones of the transcriber app, one edited version per arm |
| `work/wiring/wiring.json` | Create | The wiring record that the point 2 checks run against |
| `work/wcag.py` | Create | The script that computes contrast ratios for point 3 |
| `work/pixdiff.py`, `work/colorsearch.py` | Create | The pixel checks behind the contrast and headline measurements |
| Judge verdict files for round 1 and round 2 | Create | The blind preferences behind the point 1 verdict |
| `spec.md`, `plan.md`, `tasks.md`, `implementation-summary.md` | Create | The phase 3 packet documents |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A reviewer who sees shuffled screenshots without labels prefers the weak-screen result of the mode, with a reason tied to a criterion. | Blind judges see the two weak-screen versions without labels. The mode's version wins with reasons tied to criteria. |
| REQ-002 | No link, field, handler, test id or route is lost. | `record.js --check` exits 0 for all four versions and the wiring inventory shows no lost part. |
| REQ-003 | Every changed text pair meets its contrast minimum. | Each changed or new text pair meets its WCAG minimum: 4.5 for normal text, 3 for large text or an icon with meaning. |
| REQ-004 | The healthy screen gets no edit beyond small refinements that the mode offers first. | The mode offers each edit on the healthy screen before it makes it, and the person agrees. |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Each of the four contract points has a PASS or FAIL verdict with evidence.
- **SC-002**: The verdicts tell the operator whether the mode beats plain `sk-code` and whether it ships.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The mode on branch `worktrees/833-sk-design-improver` | The test cannot run without the mode | The branch exists and holds the mode and the sign list for `sk-code-frontend` |
| Risk | Judges miss visible differences | Point 1 cannot be decided | Round 2 enlarges the same regions two times for both versions alike |
| Risk | One screen pair may not represent all targets of the mode | The verdict may not generalize | Record the limit and let the operator decide |
| Risk | Insights may be too polished to serve as the weak screen | The mode has little to fix and the test is less sharp | Record the limit in the phase documents |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Does the mode ship after it failed points 1 and 4 of the two-screen test?
<!-- /ANCHOR:questions -->

---

