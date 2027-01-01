---
title: "Implementation Plan: Phase 3: two-screen-test"
description: "Test the sk-design-improver mode against plain sk-code on two screens of the transcriber app. Four workers edit four clones. Blind judges and scripts give the verdicts."
trigger_phrases:
  - "two screen test plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: two-screen-test

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Swift and SwiftUI for the app under test. Node.js for the wiring record. Python for the contrast and pixel scripts. |
| **Framework** | The transcriber app, a Mac app in Swift at commit 9ad93b56d |
| **Storage** | None |
| **Testing** | The app's own screenshot test (filter ScreenshotReferenceRenderTests), `record.js --check`, a WCAG contrast script, pixel diffs and blind judges |

### Overview
Test the mode against plain `sk-code` on two screens of the transcriber app. The lead picks a weak screen (Insights) and a healthy screen (About) from the saved pictures and makes four clones. Four workers running Mistral 5 Flash at high edit one clone each. The prompts are the same except for the line that names the guidance. Blind judges compare the weak-screen versions. Scripts check wiring and contrast on all four versions.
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
Four clones, one worker each, then blind comparison.

### Key Components
- **The transcriber app at commit 9ad93b56d**: the test subject. A Mac app in Swift.
- **Four clones** (`src/insights-mode`, `src/insights-code`, `src/about-mode`, `src/about-code`): one edited version per arm.
- **Blind judges**: three per round, two rounds, Mistral 5 Flash max. They see shuffled screenshots without labels.
- **Measurement scripts**: `record.js` for wiring, `work/wcag.py` for contrast, `work/pixdiff.py` and `work/colorsearch.py` for pixel checks.

### Data Flow
The lead picks two screens and makes four clones. One worker per clone edits with the mode or with `sk-code`. The app's screenshot test draws all four versions. Judges compare shuffled pictures of the weak screen. Scripts check the wiring and the contrast of all four versions against the base.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup picks the screens, makes the clones and writes the prompts. Implementation runs the four workers and draws the versions. Verification runs the judges and the checks.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

The app's own screenshot test with filter ScreenshotReferenceRenderTests draws all four versions. `record.js --check` verifies the wiring of each version against the base record. `work/wcag.py` computes the contrast ratio of every changed text pair. Blind judges give the point 1 verdict in two rounds. The other tests of the app were not run.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

- The transcriber app at commit 9ad93b56d.
- Mistral 5 Flash at high for the four workers, through the Vibe CLI.
- Mistral 5 Flash max for the six judges.
- Node.js for `record.js`. Python for `work/wcag.py`, `work/pixdiff.py` and `work/colorsearch.py`.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

This phase changes no file in the repository. The four clones and the work scripts live outside the repo. Nothing is landed or pushed. There is nothing to roll back. The code of the mode stays on branch `worktrees/833-sk-design-improver` until the operator decides.
<!-- /ANCHOR:rollback -->

---

