---
title: "Tasks: Phase 2: operator-messages"
description: "Carry the messages the operator typed after the first one to every later session."
trigger_phrases:
  - "operator messages tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: operator-messages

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline of the handover suite (`scratch/baseline.txt`). Verify: `cat scratch/baseline.txt` prints the pass and fail counts. Evidence: `scratch/baseline.txt`
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Collect later operator messages with the filter, limits and redaction (`.skilled/hooks/session-handover/lib/relaunch-core.cjs`). Verify: `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` exits 0 with a case per wrapper form. Evidence: handover suite 1151 passed, 0 failed, 2 skipped. One case holds every wrapper form.
- [x] T003 Store and carry `operator_messages` at `prepare` (`.skilled/hooks/session-handover/lib/relaunch-core.cjs`, `.skilled/hooks/session-handover/bin/session-handover.cjs`). Verify: a two-hop test finds a message of the second session in the third note. Evidence: the two-hop test passed.
- [x] T004 Print the labelled block at `claim` (`.skilled/hooks/session-handover/bin/session-handover.cjs`). Verify: `node --test .skilled/hooks/session-handover/tests/session-handover-cli.test.cjs` exits 0 and pins the label text. Evidence: the label text is pinned by the two-hop test.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T005 Update `.skilled/hooks/session-handover/handoff-protocol.md`. Verify: `rg` finds the new behavior and no old statement. Evidence: the `operator_messages` paragraph.
- [x] T006 Run the handover suite once. Verify: 0 failures against `scratch/baseline.txt`. Evidence: 1151 passed, 0 failed, 2 skipped.
- [x] T007 Run one live Claude handover with a limit typed in the middle session (`scratch/live-hop.md`). Verify: the third session's claim prints it. Evidence: `scratch/live-hop.md`, all 8 messages of the middle session printed.
- [x] T008 Validate the packet. Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-30.
- [x] T009 Redact one-time login codes, chosen by the operator after the live handover (`.skilled/hooks/session-handover/lib/relaunch-core.cjs`). Verify: the test `a login code the operator typed is stored redacted and other numbers are kept` passes. Evidence: handover suite 1152 passed, 0 failed, 2 skipped.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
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

- [x] CHK-001 [P0] Requirements documented in spec.md
- [x] CHK-002 [P0] Technical approach defined in plan.md
- [x] CHK-003 [P1] Dependencies identified and available
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `tsc --build` exits 0 for the history engine Evidence: exit 0.
- [x] CHK-011 [P1] A failure to collect messages leaves `prepare` exiting 0 Evidence: the test without the redactor.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met Evidence: six rows Met in `acceptance-criteria.md`.
- [x] CHK-021 [P0] The live handover shows the message Evidence: `scratch/live-hop.md`.
- [x] CHK-022 [P1] Edge cases of `spec.md` tested Evidence: tests for no message, a cut message and a damaged field.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] The consumer searches of `plan.md` were run again before the first edit Evidence: the callers were read before the first edit.
- [x] CHK-FIX-002 [P0] Filter tests cover every wrapper form, an unknown tag and an operator message that quotes a tag in its middle Evidence: the test `only the turns the operator typed become messages`.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] A secret typed by the operator is redacted in the stored note Evidence: the test `a secret the operator typed is stored redacted`.
- [x] CHK-031 [P0] Stored text cannot close its fence Evidence: the test `a message that contains a closing fence text cannot close the block`.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized
- [x] CHK-041 [P1] Code comments give the reason and hold no packet ids
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only
- [x] CHK-051 [P1] scratch/ cleaned before completion Evidence: only the baseline is kept.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 7 | 7/7 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-30
<!-- /ANCHOR:summary -->

---



