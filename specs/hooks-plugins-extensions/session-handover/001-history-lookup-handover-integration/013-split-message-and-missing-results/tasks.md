---
title: "Tasks: Read a Claude session whose tool results arrive in the middle of a message, and mark a call that has no result"
description: "Ordered tasks and checks for the split message and missing result fix."
trigger_phrases:
  - "split message and missing results tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Read a Claude session whose tool results arrive in the middle of a message, and mark a call that has no result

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

- [x] T001 Reproduce the refusal (`.skilled/hooks/shared/session-readers/claude.mjs`). Verify: the survey prints `INCOMPLETE_TOOL_RESULTS: 66` for the code on main.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Join the lines of one message id (`.skilled/hooks/shared/session-readers/claude.mjs`). Verify: `node --test .skilled/hooks/shared/tests/session-readers/claude.test.mjs` exits 0.
- [x] T003 Accept a call without a result (`.skilled/hooks/shared/session-readers/project.mjs`). Verify: `node --test .skilled/hooks/shared/tests/session-readers/project.test.mjs` exits 0.
- [x] T004 Keep the turn and name the call (`.skilled/hooks/session-handover/history/lib/history.ts`). Verify: `npm test` in the history folder prints `141 passed`.
- [x] T005 Update the docs (`.skilled/hooks/session-handover/history/README.md`). Verify: `git grep -c INCOMPLETE_TOOL_RESULTS -- .skilled` prints nothing.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Run the reader suite (`.skilled/hooks/shared/tests/session-readers/`). Verify: `node --test` prints `pass 81` and `fail 0`.
- [x] T007 Build the history package (`.skilled/hooks/session-handover/history/package.json`). Verify: `npm run build` exits 0.
- [x] T008 Survey every stored session (`.skilled/hooks/shared/session-readers/claude.mjs`). Verify: the survey prints `ok: 889` after.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The survey reads 889 of 892 sessions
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

- [x] CHK-001 [P0] The refusal is reproduced on stored sessions, see `spec.md` Measured Behavior
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run build` in the history folder exits 0
- [x] CHK-011 [P1] The regenerated declaration maps match a strict compile
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] The reader suite passes 81 of 81
- [x] CHK-021 [P0] The history suite passes 141 of 141
- [x] CHK-022 [P1] Repeated, orphan and mismatched results are still refused by a test
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No credential, key or transcript text is added to a tracked file
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Both READMEs state the rule
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Scripts live in `scratch/` or the session scratchpad only
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 5 | 5/5 |
| P1 Items | 4 | 4/4 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-23
<!-- /ANCHOR:summary -->

---



