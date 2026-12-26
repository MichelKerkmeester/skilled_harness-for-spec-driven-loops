---
title: "Feature Specification: Loop, build and landing"
description: "The build of phases 001 to 007 is large enough for many workers at once, and a worker's own word is no proof. This phase holds the loop that builds, reviews and lands it, with a check per step that can fail."
trigger_phrases:
  - "loop build and landing"
  - "loop build and landing spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Loop, build and landing

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-26 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 9 of 9 |
| **Predecessor** | 008-ovh-server-test |
| **Successor** | None |
| **Handoff Criteria** | `loop.cjs status` prints `"stop":"done"` and no open item |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 9** of the Bots server hosting specification.

**Scope Boundary**: The loop contract, its checker and the record of its run. The product changes belong to the phases that own them.

**Dependencies**:
- The documents and goals of the phases before this one
- The worker route `opencode-go/muse-ember-1.1#max` through OpenCode

**Deliverables**:
- `goal.md`, `loop.md` and `items.json`
- `loop-state.jsonl`, one line per step that ran
- `check-item.cjs`, the checker of this loop and of the loop in packet 015
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The build of phases 001 to 007 touches files that several phases share. Workers side by side are fast, but they overwrite each other in one tree and report success that nobody checked. A list of tasks in a chat is lost at the next session.

### Purpose
Every work order is built apart, judged by a second worker and landed one at a time, and each step leaves proof that a later session can read.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ ls specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing/items.json
ls: specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing/items.json: No such file or directory

$ worker route, one smoke run from inside a worker copy on 2026-12-26
exit 0, copy left clean
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Run ten work orders at the same time, each in its own copy of the repository.
- Let a second run of the worker model read each finished copy and count its faults by severity.
- Land the accepted copies one at a time on `main` in this folder, in this order on shared files: `setup-steps.ts` by disk, serve and image-rt, `bots.cjs` by backup, serve and image-rt and `INSTALL-GUIDE.md` by disk, access, backup and image.
- Check each step with one program that also proves that the new tests fail on the old code.

### Out of Scope
- A push, a release or a run with a paid bot model - each needs its own yes of the operator
- Work outside the phases of this packet - a finding outside goes into the report, not into the change

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing/items.json` | Create | Per work order the allowed paths, the test names and the texts that must stand in the result |
| `specs/system-skilled-bots/014-bots-server-hosting/009-loop-build-and-landing/check-item.cjs` | Create | The one checker of both loops |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | No worker result lands without a build check, a review without P0 and P1 and a landing check | `loop-state.jsonl` holds a verified build, review and land row per work order |
| REQ-002 | The checker fails for a missing test, a test that also passes on the old code and a file outside the allowed paths | `node --test` on `check-item.test.cjs` exits 0 |
| REQ-003 | A second model judged the checks before round one | `loop-state.jsonl` holds a `verify_review` row with the verdict `pass` before the first work row |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | A stop keeps its reason | `loop.cjs status` prints `stop` and `reason`, and open items stand in `implementation-summary.md` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `loop.cjs status` prints `"stop":"done"` for this folder.
- **SC-002**: Each landed change can be traced to its copy, its review and its check.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | Two workers change one file | Med | The landing order above, and the later one is merged by hand and tested again |
| Risk | The machine is slow with many workers and the queue for whole suites is long | Med | Workers run only the test files they touched. Whole suites run once at the end |
| Dependency | The OpenCode Go plan | Its limit stops all workers | The finished copies stay on disk and the loop goes on from its log |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None. The operator chose the round cap, the start and the landing place on 2026-12-26.
<!-- /ANCHOR:questions -->
