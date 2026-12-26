---
title: "Feature Specification: Build several questions in one bot run"
description: "A bot parks after one question, so the operator answers, waits and answers again. This phase builds the batch from the plan of phase 005 with up to 8 questions in one parked item and one reviewed submit."
trigger_phrases:
  - "build many questions"
  - "build many questions spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Build several questions in one bot run

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-26 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 8 of 9 |
| **Predecessor** | 007-loop-build-and-landing |
| **Successor** | 009-build-message-to-running-bot |
| **Handoff Criteria** | One parked item holds up to 8 questions, answers land in one write with one resume request and the single question screen stays as today |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 8** of the Bots open items specification.

**Scope Boundary**: The build of `plan-questions.md` from phase 005 at stage one. Approvals inside a batch stay out.

**Dependencies**:
- The plan of phase 005 with its operator choices of 2026-12-26
- The frozen batch shape so the packages can be built in copies at the same time

**Deliverables**:
- The batch protocol with whole or nothing parking
- One reviewed batch submit in the app and the CLI form
- Channel and factory reads of a batch item
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bot prompt holds the operator to one question per parked run. The parser takes the first marker and the runner parks one item with one question. Every further question costs a full run of answer and resume and a new stop.

### Purpose
A bot asks up to 8 questions in one stop. The operator answers them on one tab screen with one review and sends the whole set once.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'The first marker' .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts
1141: * Read the decision marker from a child's final answer text. The first marker
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Park one marker block per question as one item with stable ids `q1` through `q8`.
- Store batch questions and batch answers with legacy records derived on read.
- Answer a batch in the CLI and the app and the factory verb with one `--answers` form.
- Show one tab per question and a Submit review tab with clickable tabs and clickable answers and a keys footer.
- Check every question text and option label and sub answer and note for stored secrets at all five places of the plan.

### Out of Scope
- Stage two approvals inside a batch - it needs its own packet and its own yes
- Option previews and multi pick markers - Choice 3 of the plan leaves them out of version 1
- A push and paid live runs - the operator word of 2026-12-26 excludes them

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts` | Modify | Stored batch fields and validation and derived views and the secret text helper |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modify | The plural parser and the prompt instruction |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modify | Parking of a whole batch and the stage one approval ban |
| `.skilled/skills/system-skilled-bots/runtime/lib/answer.ts` | Modify | The batch answer input with one write and one resume enqueue |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/` | Modify | The tab screen and the review submit |
| `.skilled/bin/bots.cjs` | Modify | The `--answers` option and payload pass through |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts
.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts
.skilled/skills/system-skilled-bots/runtime/lib/runner.ts
.skilled/skills/system-skilled-bots/runtime/lib/answer.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Two decision blocks park as one item with questions `q1` and `q2` in print order |
| REQ-002 | A malformed block refuses the whole output with nothing parked and no later block dropped |
| REQ-003 | Stage one refuses a batch with an approval verdict including a no args action named block |
| REQ-004 | A batch answer writes once and enqueues exactly one resume request |
| REQ-005 | A secret in any part of a batch refuses at the five places of the plan including a value split over two parts |
| REQ-006 | Legacy records read through the derived views with no rewrite of the state folder |
| REQ-007 | The app screen shows tabs and a review and a footer with clickable tabs and clickable answers |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-008 | Chat and terminal and factory print every question of a batch |
| REQ-009 | The single question path keeps its current screen and its current tests |
| REQ-010 | The guides name the marker blocks and the review submit and the channel limits as built |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A stub child with two blocks parks one item with two questions.
- **SC-002**: One batch submit stores every sub answer and one resume request.
- **SC-003**: The batch tests and the single question tests pass in the one test run at the end.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | An older binary reads a batch item | Med | Its validator refuses the item and the bot stays held |
| Risk | A secret hides in a later question | High | One helper returns every batch text and all five places use it |
| Dependency | The frozen batch shape of the plan | Parallel copies drift apart | The lead merges the copies against the plan of phase 005 |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The secret helper reads each batch text once per check place.

### Security
- **NFR-S01**: No batch refusal names a secret value.
- **NFR-S02**: No partial batch parks and no partial answer writes.

### Reliability
- **NFR-R01**: Legacy items keep their current answer and resume behaviour.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty question in any block gives the empty result for the whole output.
- Maximum input: eight questions park and a ninth block refuses the whole output with the cap named.
- Failure path: prose between blocks refuses the whole output as args-invalid with the block number named.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 20/25 | Nine packages over the runtime and the app and the factory |
| Risk | 20/25 | Answer path and secret checks and stored shape |
| Research | 5/20 | The plan of phase 005 settles the shape |
| **Total** | **45/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. Choice 1 caps a batch at 8 with clickable tabs and a footer. Choice 3 adds one description line per option. The other recommendations of the plan stand.
<!-- /ANCHOR:questions -->

---
