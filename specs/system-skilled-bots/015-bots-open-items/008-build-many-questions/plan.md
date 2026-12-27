---
title: "Implementation Plan: Build several questions in one bot run"
description: "The plan of phase 005 in packages with no shared files. The batch shape is frozen, so the copies run at the same time and the lead merges them. Tests run once at the end."
trigger_phrases:
  - "build many questions plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Build several questions in one bot run

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript and Node and Rust for the app |
| **Framework** | The bots runtime. No new npm package |
| **Storage** | Needs-you item files with two new optional fields |
| **Testing** | vitest and cargo test in the batch run at the end |

### Overview
The plan of phase 005 in packages with no shared files. The batch shape is frozen, so the copies run at the same time and the lead merges them. Tests run once at the end.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented Evidence: `spec.md` holds the problem and the scope.
- [x] Success criteria measurable Evidence: `spec.md` and `acceptance-criteria.md` name them with a check each.
- [x] Dependencies identified Evidence: section 6 of this file names them.
- [x] The operator approved the build of this phase on 2026-12-26 with "Build both (Recommended)" Evidence: the approval is quoted in this line.

### Definition of Done
- [x] All acceptance criteria met Evidence: every row of `acceptance-criteria.md` reads Met.
- [x] The batch run of tests at the end passes on the merged tree Evidence: commit 815baa40888 passed 6563 tests on the Mac without the two files that start a real Chrome, and 6547 on Linux with them, 0 failed, `specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing/scratch/final-batch.txt`.
- [x] Docs updated (spec/plan/tasks) Evidence: `spec.md`, `plan.md`, `tasks.md` and `implementation-summary.md` state the same on 2026-12-27.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Readers first on the frozen shape. The protocol package lands last before the docs.

### Key Components
- **`questions` and `answers`**: new optional fields on the stored item
- **`questionsOf` and `answersOf`**: the only sanctioned reads of a batch
- **`batchSecretTexts`**: the one helper that lists every text a secret check reads

### Data Flow
The bot prints one block per question. The runner parks the blocks as one item. The operator answers on the tab screen and reviews and submits once. The answer path writes the whole set and enqueues one resume.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

- **Runtime lib**: `needs-you.ts` and `dispatch.ts` and `runner.ts` and `answer.ts` and the channel modules carry the batch.
- **Payloads and CLI**: `question-facts.ts` and `timeline.ts` and `.skilled/bin/bots.cjs` carry per question facts and the `--answers` form.
- **App**: the model and card state and drawing and keys packages carry the tab screen.
- **Factory**: the feeder and the person verbs and the publisher read and answer a batch.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup freezes the shape from `plan-questions.md` and the package file lists. Implementation builds packages P1 and P3 and P4 and P5 and P6 and P7 and P9 in copies at the same time and P2 in its copy with landing after P7 and P9. Verification runs the type check and the one test batch at the end on the merged tree.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state. Package P8 writes the docs last. The separate stage two packet of the plan stays out of this phase.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Parser and parking and stored validation and answering and payloads | vitest |
| App | Card state and frames and answer flow | cargo test |
| Channel and factory | Printed questions and secret withholding and the factory verb | vitest |

The operator word of 2026-12-26 holds for this phase. Tests run once at the end in one batch on the merged tree. No test runs inside a package copy.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The plan of phase 005 | Internal | Green | No frozen shape for the copies |
| The landings of the current bots work | Internal | Green per the operator approval of 2026-12-26 | The build starts on a moving base |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A batch parks half or a secret slips through
- **Procedure**: Revert the package commits of this phase and keep legacy items untouched
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

- P1 first on the frozen shape.
- P3 and P4 after P1.
- P5 after P4 and P6 after P5.
- P7 after P1 and P4.
- P9 after P1 and P3.
- P2 built in its copy at the same time and landed after P7 and P9.
- P8 last after P2 and P3 and P6 and P7 and P9.
<!-- /ANCHOR:phase-deps -->
