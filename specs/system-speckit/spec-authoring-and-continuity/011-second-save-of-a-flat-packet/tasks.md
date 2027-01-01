---
title: "Tasks: Second save of a packet directly under specs"
description: "The tasks of this repair in order, each with the command that proves it."
trigger_phrases:
  - "second save of a flat packet tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Second save of a packet directly under specs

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

- [x] T001 Reproduce the fault on a packet directly under `specs/`. Verify: the second full-auto save prints `MEMORY_003`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Write the test case first (`.skilled/skills/system-spec-kit/runtime/tests/thin-continuity-record.vitest.ts`). Verify: it fails with the old pattern.
- [x] T003 Widen the pattern (`.skilled/skills/system-spec-kit/runtime/lib/continuity/thin-continuity-record.ts`). Verify: the test file prints 40 passed.
- [x] T004 Seed the short name (`.skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/building/save-refresh.md`). Verify: the playbook validator prints `PASS`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T005 Build the runtime and save twice. Verify: both saves exit 0.
- [x] T006 Run `save-refresh` as a real session. Verify: the runner prints `PASS 1/1`.
- [x] T007 Validate this folder. Verify: `RESULT: PASSED`.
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



