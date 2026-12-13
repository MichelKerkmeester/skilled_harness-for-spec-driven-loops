---
title: "Feature Specification: Phase 3: question-destination-intent"
description: "A question-tool answer binds the gate whenever its question mentions a spec folder, packet or documentation, so a menu-shaped answer to an unrelated question such as which folder to validate binds the session. Binding should need a question that asks where the work goes."
trigger_phrases:
  - "question destination intent"
  - "phase 3 question destination intent"
  - "question tool answer binds wrong"
  - "which spec folder should I validate binds"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: question-destination-intent

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/748-spec-gate-open-gaps-fixes` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 7 |
| **Predecessor** | 002-session-root-resolver |
| **Successor** | 004-detection-attempt-flag |
| **Handoff Criteria** | `validate.sh --strict` passes on this child and `spec-gate-core.test.mjs` exits 0 with the destination-intent tests |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Fix the open spec-gate gaps from the 005 research ranking specification. It fixes gap 4, ranked third in research section 11.

**Scope Boundary**: `bindQuestionToolAnswer` in `spec-gate-core.mjs` and its tests. The seven runtime readers in `question-tool-answers.mjs` stay as they are.

**Dependencies**:
- Research section 7 of `../../005-open-gaps-research/research/research.md`.

**Deliverables**:
- A destination-intent check on the question text, applied just before a bind or a skip is written.
- A fixture table of real recorded Gate 3 question wordings that must still bind, plus non-placement questions that must not.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`bindQuestionToolAnswer` rejects a question only when `SPEC_QUESTION_TEXT_REGEX` fails, and that regex matches any mention of a spec folder, packet, Gate 3 or documentation (`spec-gate-core.mjs:550`). The answer test checks shape only, so "Which spec folder should I validate?" answered `A) specs/x` binds the session to `specs/x`.

### Purpose
A question-tool answer binds or skips only when its question asks where the work, change or documentation goes, so an answer to any other folder question leaves the gate state unchanged.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node scratchpad/repro-gap4.mjs <worktree>/.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs
{"q":"Which spec folder should I validate?","accepted":true,"status":"satisfied","reason":null}
{"q":"Spec folder: Which one should I run the tests on?","accepted":true,"status":"satisfied","reason":null}
{"q":"Spec folder: Where should this change live?","accepted":true,"status":"satisfied","reason":null}
```
The first two bind today and must not. The third is a real placement question and must keep binding.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a destination-intent check on the question text (header plus question). It passes for a Gate 3 marker (`gate 3`, `SPEC FOLDER QUESTION`), for a `where` question about where the work goes, lives or is documented, and for a `which` or `what` spec folder or packet question that is bare (`Which spec folder?`) or uses a destination verb (live, go, hold, use, own, belong, land, document, record).
- Run it after the existing shape checks and just before the bind or skip write, so every existing rejection keeps its current reason. A failing question returns the new reason `not_destination_question`.
- Add tests: the validate and test-run questions leave state unchanged, and a table of real recorded Gate 3 wordings still binds.

### Out of Scope
- Live captured payloads per runtime - research section 7 asked for them, but all seven readers build the question text through one `pair()` function in `question-tool-answers.mjs`, so wording depends on the model and a wording table covers every runtime the same way.
- A verb denylist and exact matching against `GATE_3_QUESTION` - both eliminated in research section 7.
- Cursor answers - gap 5, blocked on evidence.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modify | Add the destination-intent check in `bindQuestionToolAnswer` |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modify | Add the non-placement and real-wording tests |
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` | Modify | Describe the destination rule instead of the topic-mention rule (added after review) |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | "Which spec folder should I validate?" and "Spec folder: Which one should I run the tests on?", each answered `A) <existing folder>`, return `accepted: false` with reason `not_destination_question` and leave the gate state unchanged. |
| REQ-002 | Every existing `bindQuestionToolAnswer` test keeps its expected status and reason. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | Each real recorded wording binds: "Spec folder: Where should it be documented?", "Spec folder: Where should the root-finding fix go?", "Which spec folder should hold it?", "Where should this close-out work be documented? (spec folder, required for file changes)", and "Spec folder: Where should this change live?". |
| REQ-004 | A `D) Skip` answer to a non-placement question does not record a skip. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The reproduction prints `accepted:false` for the first two questions and `accepted:true` for the third.
- **SC-002**: `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` reports 0 failures.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Seven runtime readers feed the shared binder | A too-strict check stops binding on every runtime at once | The real-wording table pins the forms models use today |
| Risk | A model asks a placement question in a form the check misses | Med | The answer is not lost: the gate stays open and the next mutation asks again |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: One regular-expression test on the question text, no I/O.

### Security
- **NFR-S01**: N/A: the change can only turn a bind into a rejection.

### Reliability
- **NFR-R01**: A question the check rejects leaves the gate state byte-identical.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty question already fails the spec-topic regex.
- Maximum input: a long question with a placement clause anywhere in it passes.
- Failure path: a rejected answer returns `not_destination_question` and writes nothing.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 5/25 | One check in one function, plus tests |
| Risk | 11/25 | Shared by seven answer readers |
| Research | 4/20 | Real wordings collected from decision records |
| **Total** | **20/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does a bare "Which spec folder?" count as a placement question? Decision: yes, existing tests bind it and models ask it that way.
<!-- /ANCHOR:questions -->
