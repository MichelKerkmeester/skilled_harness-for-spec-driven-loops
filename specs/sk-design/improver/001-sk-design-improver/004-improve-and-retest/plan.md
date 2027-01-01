---
title: "Implementation Plan: Phase 4: improve-and-retest"
description: "Improve the sk-design-improver mode with five workflow changes and test it again on two screens of the transcriber app. Three workers edit three clones. Blind judges and scripts give the verdicts. After point 4 failed the operator chose to fix and retest About. One rule was added and three runs tested About, where the contract allows zero changed files. After the About retest failed the operator chose to fix and retest again. An exit rule was added and three more runs tested About, where the second contract allows zero changed files."
trigger_phrases:
  - "improve and retest plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: improve-and-retest

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown for the mode files. Swift and SwiftUI for the app under test. Node.js for the wiring record. |
| **Framework** | The sk-design-improver mode on branch `worktrees/833-sk-design-improver`. The transcriber app, a Mac app in Swift at commit 9ad93b56d. |
| **Storage** | None |
| **Testing** | Nine quick checks and 13 mode tests for the mode files. The app's own screenshot test, `record.js --check`, a contrast measurement on the drawn pictures and blind judges for the retest. |

### Overview
Improve the mode with five workflow changes after the first test failed points 1 and 4. Test it again on the Shortcuts screen (weak) and the About screen (healthy) of the transcriber app. Three workers running Mistral 5 Flash at high edit three clones with the prompt of the first test. The person accepts all offers in one second run on Shortcuts. Blind judges compare the weak-screen versions in one round. Scripts check wiring and contrast. After point 4 failed the operator chose to fix and retest About. A worker running Mistral 5 Flash wrote one rule into the mode: a yes given in advance for a redesign covers only a heavy case. Three runs with Mistral 5 Flash at high ran on fresh clones of the About screen. The prompt had no yes in advance for a redesign. The contract in `evidence/contract-about.md` allows zero changed files over the three runs. After the About retest failed the operator chose to fix and retest again. A worker running Mistral 5 Flash wrote an exit rule into the mode: under `:auto`, or when nobody can answer, a light or healthy case skips from the offers to the report and no project file is changed or created. General worker instructions never count as acceptance. Three more runs with Mistral 5 Flash at high ran on fresh clones of the About screen, with the same prompt as the first About retest, common worker text included. The contract in `evidence/contract-about-2.md` allows zero changed files over the three runs.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met (each check ran and has a verdict, also when the verdict is FAIL)
- [x] The four contract points each have a PASS or FAIL verdict with evidence in `implementation-summary.md`
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Five workflow changes, then three clones and a blind comparison. After point 4 failed, one rule and three About runs. After the About retest failed, an exit rule and three more About runs.

### Key Components
- **The mode files**: `SKILL.md`, `README.md`, `references/improve-workflow.md`, `references/report-format.md` and `changelog/v1.0.0.0.md`, the command `design/improve.md`, the design agent and its runtime mirrors. They carry the five workflow changes.
- **Three clones of the transcriber app**: one edited version per arm. Shortcuts with the mode, Shortcuts with plain `sk-code` and About with the mode.
- **Blind judges**: three, one round, Mistral 5 Flash max. They see shuffled pictures with the changed regions enlarged two times for both alike.
- **Measurement scripts**: `record.js` for wiring and a contrast measurement on the drawn pictures.
- **The one rule**: the mode's `SKILL.md`, `references/improve-workflow.md` and the command `design/improve.md` carry it. A yes given in advance for a redesign covers only a heavy case.
- **Three fresh About clones**: one per run, of the transcriber app at commit 9ad93b56d.
- **The exit rule**: the mode's `SKILL.md`, `references/improve-workflow.md` and the command `design/improve.md` carry it. Under `:auto`, or when nobody can answer, a light or healthy case skips from the offers to the report and no project file is changed or created.
- **Three more fresh About clones**: one per run, of the transcriber app at commit 9ad93b56d, second About retest.

### Data Flow
The lead writes the five changes into the mode files and saves the contract before any arm runs. One worker per clone edits with the mode or with `sk-code`. The person accepts all four offers in one second run on Shortcuts. The app's screenshot test draws all versions. Judges compare shuffled pictures of the weak screen. Scripts check the wiring and the contrast of the edited versions against the base. After point 4 failed the lead saved the About retest contract in `evidence/contract-about.md` before any run. A worker wrote the one rule, the lead reviewed it and the commit is aef2bd7ba72. Three runs on fresh clones tested About. The edited versions were not compiled and not drawn. After the About retest failed the lead saved the second About retest contract in `evidence/contract-about-2.md` before any run. A worker wrote the exit rule, the lead reviewed it and the commit is c6b6e0ea958. Three more runs on fresh clones tested About. The edited versions were not compiled and not drawn.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup writes the five changes, runs the mode checks and saves the contract. Implementation runs the three arms and draws the versions. Verification runs the judges and the checks. A later round writes the one rule, runs the mode checks and saves the About retest contract before any run. It runs the three About runs and gives the verdict. A further round writes the exit rule, runs the mode checks and saves the second About retest contract before any run. It runs the three more About runs and gives the verdict.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Nine quick checks and 13 mode tests check the mode files. They were repeated on commit d6b23b40a69 with the same result. The app's own screenshot test draws all versions. `record.js --check` verifies the wiring of each edited version. A contrast measurement checks the changed text pairs that the pictures show. Three blind judges give the point 1 verdict in one round. The other tests of the app were not run. For the About retest the nine quick checks exited 0 and 13 mode tests passed, fail 0, before commit aef2bd7ba72. The commit hook then raised one document version number and the checks were not repeated after it. Three runs test About, where the contract allows zero changed files. The edited About versions were not compiled and not drawn. For the second About retest the nine quick checks exited 0 and 13 mode tests passed, fail 0, before commit c6b6e0ea958. The commit hook then raised one document version number and the checks were not repeated after it. Three more runs test About, where the second contract allows zero changed files. The edited second About retest versions were not compiled and not drawn.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

- The transcriber app at commit 9ad93b56d.
- Mistral 5 Flash at high for the three workers.
- Mistral 5 Flash max for the three judges.
- Node.js for `record.js`.
- The mode with the one rule on branch `worktrees/833-sk-design-improver` at commit aef2bd7ba72, for the first About retest.
- The mode with the exit rule on branch `worktrees/833-sk-design-improver` at commit c6b6e0ea958.
- The reports on four MIT repositories in `../002-build-improver-mode/research/taste-repos/`, ideas only.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Nothing is landed or pushed. The mode changes sit on branch `worktrees/833-sk-design-improver` at commit c6b6e0ea958. Revert commit d6b23b40a69 to roll back the five changes, commit aef2bd7ba72 to roll back the one rule and commit c6b6e0ea958 to roll back the exit rule. The operator decides what follows.
<!-- /ANCHOR:rollback -->

---
