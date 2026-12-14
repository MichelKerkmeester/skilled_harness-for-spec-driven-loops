---
title: "Feature Specification: Phase 4: detection-attempt-flag"
description: "Candidate-packet detection runs only while the Gate 3 notice is undelivered, and the no-dialog runtimes mark it delivered on the classify turn, so OpenCode, Vibe and headless Pi never auto-bind the one packet a worktree changed. Detection should run once per open gate, independent of the delivery marker."
trigger_phrases:
  - "detection attempt flag"
  - "phase 4 detection attempt flag"
  - "deferral runtimes skip detection"
  - "classify-deferral blocks auto-bind"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: detection-attempt-flag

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
| **Phase** | 4 of 7 |
| **Predecessor** | 003-question-destination-intent |
| **Successor** | 005-report-provenance-adapters |
| **Handoff Criteria** | `validate.sh --strict` passes on this child and `spec-gate-core.test.mjs` exits 0 with the deferral-detection tests |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Fix the open spec-gate gaps from the 005 research ranking specification. It fixes gap 2, ranked fourth in research section 11, and lands after child 002 as research section 13 requires.

**Scope Boundary**: The detection branch in `evaluateMutation` in `spec-gate-core.mjs` and its tests. No adapter changes.

**Dependencies**:
- Research section 5 of `../../005-open-gaps-research/research/research.md`.
- Child 002 committed, because it settles the root the gate state lives under.

**Deliverables**:
- A per-open-gate detection attempt field, so detection runs on the first eligible non-bash mutation whatever the delivery marker says, and never twice for the same open gate.
- Tests that drive the `classify-deferral` marker and then assert auto-bind, plus a no-candidate case that runs detection once.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Detection runs only while `undelivered` is true, `!gate3DeliveryMarker(state) || gate3EmissionAlwaysOn(environment)` (`spec-gate-core.mjs:2538`). The no-dialog adapters call `recordGate3NoticeDelivered` with channel `classify-deferral` on the classify turn (Vibe `spec-gate-classify.mjs:77`, Pi `spec-gate-classify.ts:66`, and the OpenCode plugin), so the first mutation finds the marker set and never calls `detectCandidatePacket()`. One marker does two jobs: it stops the notice repeating, and it gates detection.

### Purpose
On every runtime, the first eligible write in a linked worktree with exactly one changed packet auto-binds that packet, and a failed attempt never runs again for the same open gate.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "const undelivered = " .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs
2538:    const undelivered = !gate3DeliveryMarker(state) || gate3EmissionAlwaysOn(environment);

$ rg -n "classify-deferral" .vibe/plugins/repo-guards/spec-gate-classify.mjs .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts
.vibe/plugins/repo-guards/spec-gate-classify.mjs:77:  core.recordGate3NoticeDelivered({ sessionID, projectDir, env, channel: 'classify-deferral' });
.skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts:66:            channel: "classify-deferral",
```
The new deferral test is run against the pre-change core as the red proof, recorded in `implementation-summary.md`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a `detectionAttemptedForAskedAtMs` field to the gate state. Detection runs on a non-bash mutation when the notice is undelivered or when that field differs from the current `askedAtMs`, and it writes the field whether or not it binds.
- Keep the delivery marker for notice repetition only.
- Add tests: a `classify-deferral` marker then a Write auto-binds the one changed packet; with no candidate, the second Write does not run detection again and the deferral is not duplicated.

### Out of Scope
- Deleting the `undelivered` conjunct - research section 5 shows it would run up to about 2.5 seconds of git on every write.
- Dropping the `isLinkedWorktree` conjunct - a requirement change, not this gap.
- Adapter edits, and Cursor, Devin and DSH - removed by another packet.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modify | Separate the detection attempt from the delivery marker |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modify | Deferral and no-candidate tests |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | In a linked worktree with one changed packet, after `recordGate3NoticeDelivered({ channel: 'classify-deferral' })` on an open gate, the first Write returns `autoBound: true` and binds that packet with source `detected`. |
| REQ-002 | With no candidate, the first Write records the attempt, and a packet that appears before the second Write is not bound by it. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | The deferral marker is not duplicated: `questionDeliveredCount` is unchanged by the two Writes. |
| REQ-004 | The existing detection tests and the whole suite pass with no new failure. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The deferral test fails against the pre-change core and passes after.
- **SC-002**: `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` reports 0 failures.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The persisted gate-state shape is read by every adapter | An unknown field could confuse a reader | The field is additive and the readers ignore unknown keys |
| Risk | Detection costs up to 1,500 ms plus the 1,000 ms worktree check | Med | It runs at most once per open gate, keyed to `askedAtMs` |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Detection runs at most once per open gate on every runtime.

### Security
- **NFR-S01**: N/A: detection keeps its existing in-root and symlink checks.

### Reliability
- **NFR-R01**: A failed state write leaves the mutation decision unchanged and fails open as today.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a state with no `askedAtMs` skips detection once the notice is delivered, since a bind needs a finite `askedAtMs`. The one writer of an open state always sets it.
- Maximum input: many writes on an open gate run detection only on the first.
- Failure path: a detection that throws records the attempt and falls through to the notice path.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 6/25 | One branch and one state field, plus tests |
| Risk | 11/25 | Shared persisted state shape |
| Research | 4/20 | Research done; the reopen reset is decided here |
| **Total** | **21/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does a gate that reopens for new work get a fresh detection attempt? Decision: yes, the field stores the `askedAtMs` it was taken for, so a new open gate attempts once again.
<!-- /ANCHOR:questions -->
