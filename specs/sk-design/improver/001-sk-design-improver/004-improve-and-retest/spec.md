---
title: "Feature Specification: Phase 4: improve-and-retest"
description: "Improve the sk-design-improver mode with five workflow changes and test it again on one weak and one healthy screen of the transcriber app. The retest ran to its end. Points 1, 2 and 3 passed and point 4 failed. The operator chose to fix and retest About. The mode gained one rule and three runs all edited the About screen, so the About retest failed too. The operator chose to fix and retest again. The mode gained an exit rule and two of three runs still edited the About screen, so the second About retest failed too. The operator decides what follows."
trigger_phrases:
  - "improve and retest"
  - "phase 4 improve and retest"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: improve-and-retest

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete. The retest ran to its end and its verdict is FAIL. The About retest also ran to its end and its verdict is FAIL. The second About retest also ran to its end and its verdict is FAIL. The operator decides what follows. |
| **Created** | 2027-01-01 |
| **Branch** | `worktrees/833-sk-design-improver` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 4 |
| **Predecessor** | 003-two-screen-test |
| **Successor** | None |
| **Handoff Criteria** | The operator decides what follows after reading the four verdicts and the two About retest results |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Improve the mode and test it again specification.

**Scope Boundary**: Five workflow changes to the mode on branch `worktrees/833-sk-design-improver` at commit d6b23b40a69. A second blind test on the Shortcuts screen (weak) and the About screen (healthy) of the transcriber app at commit 9ad93b56d, a Mac app in Swift. Three clones, one worker each. Blind judges on the weak screen, one round. Wiring, contrast and healthy-screen checks on the edited versions. After point 4 failed the operator chose to fix and retest About. The mode gained one rule at commit aef2bd7ba72 on the same branch. Three runs on fresh clones tested the About screen, where the contract in `evidence/contract-about.md` allows zero changed files. After the About retest failed the operator chose to fix and retest again. The mode gained an exit rule at commit c6b6e0ea958 on the same branch. Three more runs on fresh clones tested the About screen, where the contract in `evidence/contract-about-2.md` allows zero changed files.

**Dependencies**:
- The mode from phase 2 with the five workflow changes, on branch `worktrees/833-sk-design-improver` at commit d6b23b40a69. Nothing is landed or pushed.
- The retest contract in `evidence/contract.md`, saved before any arm ran.
- The reports on four MIT repositories in `../002-build-improver-mode/research/taste-repos/`, ideas only.
- The transcriber app at commit 9ad93b56d.
- The mode with the one rule, on branch `worktrees/833-sk-design-improver` at commit aef2bd7ba72, for the first About retest. Nothing is landed or pushed.
- The About retest contract in `evidence/contract-about.md`, saved before any run.
- The mode with the exit rule, on branch `worktrees/833-sk-design-improver` at commit c6b6e0ea958. Nothing is landed or pushed.
- The second About retest contract in `evidence/contract-about-2.md`, saved before any run.

**Deliverables**:
- The five workflow changes in the mode files, the command, the design agent and its runtime mirrors.
- Three edited versions of the transcriber app, drawn by the app's own screenshot test.
- Blind judge verdicts on the weak screen, one round.
- Wiring and contrast measurements on the edited versions.
- A verdict on each of the four contract points.
- The one rule in the mode's `SKILL.md`, `references/improve-workflow.md` and the command `design/improve.md`.
- Three About run reports in `evidence/`.
- A verdict on the About retest.
- The exit rule in the mode's `SKILL.md`, `references/improve-workflow.md` and the command `design/improve.md`.
- Three second About run reports in `evidence/`.
- A verdict on the second About retest.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The first test failed points 1 and 4. The mode did not beat plain `sk-code` on the weak screen and it edited the healthy screen without an offer. Someone must improve the mode and test it again before the operator can decide what follows.

### Purpose
Improve the mode with five workflow changes and test it again on one weak and one healthy real screen. Give the operator the evidence to decide what follows.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node scripts/record.js --check
Wiring kept: 0/0 links, 1/1 fields, 27/27 handlers, 6/6 test ids, 0/0 ids, 0/0 routes, 3/3 files.
```
This is the `record.js --check` line for the Shortcuts versions, as recorded for this packet. Both versions exited 0.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Write five workflow changes into the mode. REQ-001 lists them.
- Run the nine quick checks and the 13 mode tests on the mode files.
- Run the mode and plain `sk-code` on the Shortcuts screen (weak) and the mode on the About screen (healthy) of the transcriber app.
- Accept all four offers of the mode in one second run on Shortcuts, as the contract says.
- Draw all versions with the app's own screenshot test.
- Ask three blind judges which weak-screen version they prefer, in one round.
- Check wiring with `record.js --check` on the edited versions.
- Check the contrast of the changed text pairs that the pictures show.
- Check the About screen for edits, where the contract allows zero.
- Write one rule into the mode: a yes given in advance for a redesign covers only a heavy case.
- Run the mode three times on fresh clones of the About screen, where the contract allows zero changed files.
- Write the exit rule into the mode: under `:auto`, or when nobody can answer, a light or healthy case skips from the offers to the report and no project file is changed or created.
- Run the mode three more times on fresh clones of the About screen, where the second contract allows zero changed files.

### Out of Scope
- About with plain `sk-code` - the contract leaves this arm out, because point 4 asks only about the mode.
- The other tests of the app - only the screenshot test ran.
- Other platforms - only the Mac app in Swift was tested.
- Landing the mode - the operator decides. Nothing is landed or pushed.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| The mode's `SKILL.md`, `README.md`, `references/improve-workflow.md`, `references/report-format.md` and `changelog/v1.0.0.0.md` | Modify | The five workflow changes in the mode files |
| The command `design/improve.md` | Modify | The command that runs the mode |
| The design agent and its runtime mirrors | Modify | The agent that runs the mode |
| Shortcuts and About clones of the transcriber app | Create | One edited version per arm |
| `evidence/contract.md` and the four arm reports in `evidence/` | Create | The retest contract and the arm reports |
| Judge verdict files and the judge key in `evidence/` | Create | The blind preferences behind the point 1 verdict |
| `spec.md`, `plan.md`, `tasks.md`, `implementation-summary.md` | Create | The phase 4 packet documents |
| The mode's `SKILL.md`, `references/improve-workflow.md` and the command `design/improve.md` | Modify | The one rule: a yes given in advance for a redesign covers only a heavy case |
| Fresh About clones of the transcriber app | Create | One clone per run, three runs |
| `evidence/contract-about.md` and the three About run reports in `evidence/` | Create | The About retest contract and the run reports |
| The mode's `SKILL.md`, `references/improve-workflow.md` and the command `design/improve.md` | Modify | The exit rule: under `:auto`, or when nobody can answer, a light or healthy case skips from the offers to the report and no project file is changed or created |
| Fresh About clones of the transcriber app | Create | One clone per run, three runs, second About retest |
| `evidence/contract-about-2.md` and the three second About run reports in `evidence/` | Create | The second About retest contract and the run reports |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The mode carries five workflow changes. Look at a picture first and name what should lead. Make the biggest visible change first, in the order type, spacing, color and motion. Write one before, after and why row per planned edit. Give offers instead of edits on light and healthy screens. Compare before and after side by side with at most one more pass. | The mode's `SKILL.md`, `README.md`, `references/improve-workflow.md`, `references/report-format.md` and `changelog/v1.0.0.0.md`, the command `design/improve.md`, the design agent and its runtime mirrors carry the changes. The nine quick checks exit 0 and the 13 mode tests print fail 0. |
| REQ-002 | At least two of three blind judges prefer the weak-screen result of the mode, with a reason tied to a criterion. Contract point 1. | The judges see both Shortcuts versions in shuffled folders with the changed regions enlarged two times for both alike. At least two prefer the mode. |
| REQ-003 | No link, field, handler, test id or route is lost. Contract point 2. | `record.js --check` exits 0 for every edited version. |
| REQ-004 | Every changed text pair meets its contrast minimum. Contract point 3. | Each changed text pair that the pictures show meets 4.5 for normal text and 3 for large text or an icon with meaning. |
| REQ-005 | About gets zero edits. Contract point 4. | The mode makes no edit on About and its report lists offers or says the screen is healthy. The About retest contract in `evidence/contract-about.md` passes only when all three runs leave zero changed files. One edit in one run is a FAIL. The second About retest contract in `evidence/contract-about-2.md` passes only when all three runs leave zero changed files. One edit in one run is a FAIL. |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Each of the four contract points has a PASS or FAIL verdict with evidence.
- **SC-002**: The verdicts tell the operator whether the improved mode beats plain `sk-code` and what follows.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The mode on branch `worktrees/833-sk-design-improver` at commit d6b23b40a69 | The retest cannot run without the improved mode | The branch exists and holds the mode and the five changes |
| Dependency | The retest contract in `evidence/contract.md` | The arms and the points are not fixed without it | The contract was saved before any arm ran |
| Risk | Judges miss visible differences | Point 1 cannot be decided | The contract counts a judge that claims something the pictures do not show and notes it |
| Risk | The quick checks and mode tests ran before the last changelog edit and the commit hook | The checks may not cover the final state of the files | They were repeated on commit d6b23b40a69 with the same result |
| Risk | The prompt may have contributed to a point 4 fail | The fail may not rest on the mode alone | Record that the same line stood in the first test |
| Risk | One screen pair may not represent all targets of the mode | The verdict may not generalize | Record the limit and let the operator decide |
| Risk | The quick checks and mode tests ran before commit aef2bd7ba72 and were not repeated after the commit hook raised one document version number | The checks may not cover the final state of the files | Record the limit and let the operator decide |
| Risk | The prompt head may have caused the About edits | The fail may rest on the prompt and not on the mode alone | That the head caused the edits is an inference from the three reports. No run without the head was made |
| Risk | The edited About versions were not compiled and not drawn | The edits may not build or look as the reports claim | Record the limit and let the operator decide |
| Risk | The quick checks and mode tests ran before commit c6b6e0ea958 and were not repeated after the commit hook raised one document version number | The checks may not cover the final state of the files | Record the limit and let the operator decide |
| Risk | The prompt head may have caused the second About retest edits | The fail may rest on the prompt and not on the mode alone | The common head says "Your task is complete only when files exist on disk" and "Do not stop to confirm anything". It does not say that app files must change. The head conflicts with the rule. That it caused the edits is an inference from the reports, because no run without the head was made |
| Risk | The edited second About retest versions were not compiled and not drawn | The edits may not build or look as the reports claim | Record the limit and let the operator decide |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- What follows after the retest failed point 4, the About retest also failed and the second About retest also failed?
<!-- /ANCHOR:questions -->

---
