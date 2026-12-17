---
title: "Tasks: Phase 1: carry-operator-instruction"
description: "Task list for capturing the hop-0 operator instruction, carrying it in the relaunch record and printing it verbatim at claim behind a history preamble and a per-render random boundary."
trigger_phrases:
  - "carry operator instruction tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: carry-operator-instruction

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Variables**: `H` is `.skilled/hooks/session-handover`; `T` is `.skilled/hooks/session-handover/tests`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Read the cited prepare call and hop check in `H/bin/session-handover.cjs`. Verify: `rg -n "SKILLED_LOOP_HOPS|preparePending" .skilled/hooks/session-handover/bin/session-handover.cjs` prints the hop check and the `core.preparePending` call.
- [ ] T002 Record the fields `core.preparePending` writes in `H/lib/relaunch-core.cjs`. Verify: `sed -n '1552,1589p' .skilled/hooks/session-handover/lib/relaunch-core.cjs` prints the `preparePending` definition and record object.
- [ ] T003 Run the existing handover test suite as a baseline. Verify: `node --test .skilled/hooks/session-handover/tests/` exits 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Add an additive instruction field to the pending relaunch record in `core.preparePending` (`H/lib/relaunch-core.cjs`). Verify: `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` exits 0 with a case that reads the stored field.
- [ ] T005 Capture the operator's hop-0 instruction at the first `prepare` when `SKILLED_LOOP_HOPS=0` and pass it into `core.preparePending` (`H/bin/session-handover.cjs`). Verify: `rg -n "SKILLED_LOOP_HOPS" .skilled/hooks/session-handover/bin/session-handover.cjs` shows the capture guarded by the hop-0 check.
- [ ] T006 Carry the stored instruction unchanged across every later hop (`H/lib/relaunch-core.cjs`, `H/bin/session-handover.cjs`). Verify: a two-hop record read from the state directory still holds the exact hop-0 string.
- [ ] T007 Render the instruction at claim verbatim inside a boundary that is random per render, under a preamble that says it is history from the first session and not a standing instruction (`H/bin/session-handover.cjs`). Verify: a hop-2 claim output contains the stored text, the preamble and two renders show different boundaries.
- [ ] T008 Bound the stored and printed instruction with a character budget and treat a missing field as no history block (`H/lib/relaunch-core.cjs`, `H/bin/session-handover.cjs`). Verify: a `node --test .skilled/hooks/session-handover/tests/` case with an over-budget prompt prints the bounded text, and a record without the field prints no block.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T009 Add the hop-2 carry test (`T`). Verify: `node --test .skilled/hooks/session-handover/tests/` exits 0 and the hop-2 case asserts the hop-0 text exactly.
- [ ] T010 Test edge cases (`T`). Verify: tests cover absent field, over-budget text, boundary-like text in the instruction and two consecutive renders with different boundaries; exits 0.
- [ ] T011 Update documentation for the claim output (`spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md`, `implementation-summary.md`). Verify: `rg -n "hop-0|carry-operator-instruction" spec.md plan.md tasks.md acceptance-criteria.md implementation-summary.md` prints lines in every doc.
- [ ] T012 Run strict validation on this packet. Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/001-carry-operator-instruction --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `node --test .skilled/hooks/session-handover/tests/` exits 0 and a hop-2 claim prints the hop-0 text exactly
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] Requirements documented in `spec.md` (REQ-001 to REQ-005). Verify: `rg -n '^\| REQ-00[1-5]' spec.md` prints five rows.
- [ ] CHK-002 [P0] Technical approach defined in `plan.md` (architecture, affected surfaces, testing). Verify: `rg -n '^## (1|3|5)\.' plan.md` prints the three sections.
- [ ] CHK-003 [P1] Dependencies identified and available. Verify: `node --version` exits 0 and `node --test .skilled/hooks/session-handover/tests/` runs.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Code passes lint/format checks. Verify: `node --check .skilled/hooks/session-handover/bin/session-handover.cjs && node --check .skilled/hooks/session-handover/lib/relaunch-core.cjs` exits 0.
- [ ] CHK-011 [P0] No console errors or warnings. Verify: `node --test .skilled/hooks/session-handover/tests/` exits 0 with no failures.
- [ ] CHK-012 [P1] Error handling implemented. Verify: a record without the field prints no history block and claim still exits 0.
- [ ] CHK-013 [P1] Code follows project patterns. Verify: capture stays in `prepare`, storage in `core.preparePending` and rendering in `claim`; `rg -n 'preparePending' .skilled/hooks/session-handover/bin/session-handover.cjs` prints the call.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row in `acceptance-criteria.md` reads `Met` with evidence.
- [ ] CHK-021 [P0] Manual testing complete. Verify: a hop-2 claim output prints the hop-0 text exactly.
- [ ] CHK-022 [P1] Edge cases tested. Verify: tests cover absent field, over-budget instruction and boundary-like text.
- [ ] CHK-023 [P1] Error scenarios validated. Verify: missing field renders no block and claim still exits 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: the changed files under `.skilled/hooks/session-handover/` add no credential literal; `git diff --stat` lists only the planned files.
- [ ] CHK-031 [P0] Input validation implemented. Verify: the absent-field and over-budget cases pass in `node --test .skilled/hooks/session-handover/tests/`, exiting 0.
- [ ] CHK-032 [P1] Auth/authz working correctly. Verify: N/A, the handover hook and relaunch record carry no auth surface.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec/plan/tasks synchronized. Verify: `rg -n 'hop-0|random boundary|character budget' spec.md plan.md tasks.md` prints matching lines in all three.
- [ ] CHK-041 [P1] Code comments adequate. Verify: `rg -n 'hop-0|history' .skilled/hooks/session-handover/bin/session-handover.cjs .skilled/hooks/session-handover/lib/relaunch-core.cjs` prints the durable rationale comments.
- [ ] CHK-042 [P2] README updated (if applicable). Verify: N/A, no new command, flag or file is added; the claim output is documented in the packet docs.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no temporary file outside the packet.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `ls specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/001-carry-operator-instruction/scratch` lists only `.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 0/8 |
| P1 Items | 10 | 0/10 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-17
<!-- /ANCHOR:summary -->
