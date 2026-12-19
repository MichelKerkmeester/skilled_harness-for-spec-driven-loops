---
title: "Feature Specification: Phase 1: carry-operator-instruction"
description: "After one or more hops the operator's original instruction survives only as the agent's paraphrase in the handoff note, and History Lookup works for 30 minutes after a claim. This phase captures the hop-0 instruction once in the relaunch record, carries it unchanged across every hop and prints it verbatim at claim behind a per-render random boundary and a history preamble, bounded by a character budget."
trigger_phrases:
  - "carry operator instruction"
  - "phase 1 carry operator instruction"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: carry-operator-instruction

<!-- SPECKIT_LEVEL: 2 -->

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `scaffold/001-carry-operator-instruction` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 4 |
| **Predecessor** | None |
| **Successor** | 002-decide-arm-truth-table |
| **Handoff Criteria** | A hop-2 claim prints the hop-0 text exactly |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Plan, research and build the Hapimatic-derived hand-over and orchestration improvements a second review kept specification.

**Scope Boundary**: Only the hop-0 operator instruction capture, carry and claim rendering. The arm-decision truth table and the two research questions belong to sibling phases.

**Dependencies**:
- The existing `prepare` and `claim` paths plus the relaunch record written by `core.preparePending` in `.skilled/hooks/session-handover/`.

**Deliverables**:
- Capture the operator's hop-0 instruction once at the first `prepare` when `SKILLED_LOOP_HOPS=0`.
- Carry the captured instruction unchanged across every later hop, on the note that outlives a relaunch.
- Print the instruction verbatim at claim inside a per-render random boundary, under a history preamble, bounded by a character budget.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
After one or more hops, the operator's original instruction survives only as the agent's paraphrase in the handoff note, and History Lookup works only for 30 minutes after a claim. Nothing in `.skilled/hooks/session-handover/lib` or `.skilled/hooks/session-handover/bin` stores the hop-0 prompt, a session's first message after hop 1 is the claim seed rather than the operator, and transcripts mix seeds and hook text into the user role.

### Purpose
Every hop claim prints the operator's own hop-0 instruction verbatim, framed as history from the first session rather than a standing instruction, bounded by a character budget.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node .skilled/hooks/session-handover/bin/session-handover.cjs claim <note> --session <receiver>
## Goal
Finish the carry.
## Done
Captured the instruction.
## Remaining work
Print it at claim.
## In-flight state
Running workers: none

Operator instruction from hop 0, quoted as history from the first session and not a standing instruction:
<<< OPERATOR HOP-0 HISTORY 01ce7e4482ee4c18aeadb935945fda3e >>>
Build the hand-over carry, and keep my wording intact.

Second line: it must survive the hop.
<<< END OPERATOR HOP-0 HISTORY 01ce7e4482ee4c18aeadb935945fda3e >>>

When the remaining work is done, run `... complete <note>` to close this note.

$ node --test .skilled/hooks/session-handover/tests/*.test.cjs
ℹ tests 1067
ℹ pass 1067
ℹ fail 0
```
The claim render above is a real run. The baseline before any edit was 1054 cases with 0 failures,
so the 13 added cases account for the whole delta; `implementation-summary.md` records both runs.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Capture the operator's hop-0 instruction once at the first `prepare` when `SKILLED_LOOP_HOPS=0`, into the relaunch record `core.preparePending` creates.
- Carry the captured instruction unchanged across every later hop.
- Print the instruction verbatim at claim inside a boundary that is random per render, under a preamble that says it is history from the first session and not a standing instruction.
- Bound the stored and printed instruction with a character budget.

### Out of Scope
- Copying Hapimatic code - Hapimatic is AGPL-3.0, so this phase borrows only the design and never copies code.
- The arm-time decision truth table and the two research questions - sibling phases 002, 003 and 004 own them.
- Replacing History Lookup - the existing lookup stays for the 30 minutes after a claim; this phase only stores the hop-0 text.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/session-handover/bin/session-handover.cjs` | Modify | Capture the hop-0 instruction at the first `prepare` and render the history block at claim. |
| `.skilled/hooks/session-handover/lib/relaunch-core.cjs` | Modify | Add the instruction field to `core.preparePending` and carry it unchanged in the relaunch record. |
| `.skilled/hooks/session-handover/tests/` | Modify | Add the hop-2 claim test that prints the hop-0 text exactly. |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | At the first `prepare` when `SKILLED_LOOP_HOPS=0`, capture the operator's hop-0 instruction once and store it in the relaunch record created by `core.preparePending`. |
| REQ-002 | Carry the stored instruction unchanged across every later hop. |
| REQ-003 | At claim, print the stored instruction verbatim inside a boundary that is random per render, under a preamble that says it is history from the first session and not a standing instruction. |
| REQ-004 | Bound the stored and printed instruction with a character budget. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | A test proves that a hop-2 claim still prints the hop-0 text exactly. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A hop-2 claim prints the hop-0 operator instruction exactly, character for character.
- **SC-002**: Each claim render uses a different boundary and carries the preamble that marks the text as history from the first session, not a standing instruction.
- **SC-003**: An over-budget instruction is bounded to the character budget before it is stored or printed.
- **SC-004**: The handover test suite passes with the hop-2 carry test included and this packet passes strict validation.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The existing `prepare`, `claim` and `core.preparePending` flow in `.skilled/hooks/session-handover/` | Without it no prepare captures the instruction and no claim prints it | Keep the capture in the existing prepare path and the render in the existing claim path. |
| Risk | The printed hop-0 text is read by the next session as a standing instruction | High | Put it under a preamble that says it is history from the first session and not a standing instruction, inside a boundary random per render. |
| Risk | A later session reads its first user message as the operator's prompt | Med | Capture only at the first `prepare` when `SKILLED_LOOP_HOPS=0`, because after hop 1 that message is the claim seed and transcripts mix seeds and hook text into the user role. |
| Risk | An unbounded instruction bloats the relaunch record and every claim | Med | Bound it with a character budget. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: Claim renders the stored instruction from the note frontmatter it already reads (`printOperatorHistory` in `bin/session-handover.cjs`); no new command or round trip is added.
- **NFR-P02**: The stored and printed instruction stays within one fixed character budget.

### Security
- **NFR-S01**: Only the operator's hop-0 instruction is stored; claim seeds and hook text are not captured because capture happens at the first `prepare` when `SKILLED_LOOP_HOPS=0`.
- **NFR-S02**: The claim render presents the stored text as history data inside a boundary random per render, never as a standing instruction.

### Reliability
- **NFR-R01**: Every later hop carries the stored instruction unchanged.
- **NFR-R02**: A missing instruction renders no history block rather than failing the claim.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: when no hop-0 instruction was captured, claim prints no history block.
- Maximum input: an instruction longer than the character budget is bounded before it is stored or printed.
- Failure path: a relaunch record without the instruction field is read as having no hop-0 instruction, so claim continues without the history block.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | Two session-handover source files plus the test suite, one record field and one claim render path. |
| Risk | 8/25 | The relaunch record and claim output change; no auth or API surface. |
| Research | 4/20 | The design is fixed in the facts; the implementer reads the cited Hapimatic render model and handoff rules. |
| **Total** | **20/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- What character budget applies to the stored instruction? Decision: pick one fixed limit at implementation and test it.
- What boundary form separates the history block? Decision: generate a random boundary per claim render.
<!-- /ANCHOR:questions -->
