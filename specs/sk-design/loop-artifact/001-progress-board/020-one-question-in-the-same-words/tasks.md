---
title: "Tasks: Phase 20: one-question-in-the-same-words"
description: "The tasks of phase 20 in order, each with the command that proves it."
trigger_phrases:
  - "one question in the same words tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 20: one-question-in-the-same-words

<!-- SPECKIT_LEVEL: 1 -->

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

- [x] T001 Run the 13 scenarios and find the cause of each failure. Verify: each of the 7 failures has a named cause.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Let `ask` print the question and take `request` (`scripts/board.cjs`). Verify: the `[ask]` tests pass.
- [x] T003 Ask first after plain words (`.skilled/commands/design/board.md`). Verify: the file stays under 2,000 bytes.
- [x] T004 Seed `AGENTS.md` in the six plain scenarios and a numbered folder in `save-refresh`. Verify: the playbook validator prints `PASS`.
- [x] T005 Repair `loop.test.cjs` and `generate-context-board-refresh.vitest.ts`. Verify: both pass.
- [x] T006 Write the docs, catalog and changelog. Verify: the changelog check prints `fail=0`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run the changed scenarios as real sessions. Verify: the table in `implementation-summary.md`.
- [x] T008 Validate this folder. Verify: `RESULT: PASSED`.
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



