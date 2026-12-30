---
title: "Tasks: Phase 3: single-recovery-instruction"
description: "Give a compacted Claude or Pi session one resume instruction instead of two."
trigger_phrases:
  - "single recovery instruction tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: single-recovery-instruction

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

- [x] T001 Record the baseline of the spec-kit hook suites (`scratch/baseline.txt`). Verify: `cat scratch/baseline.txt` prints the pass and fail counts. Evidence: `scratch/baseline.txt`
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Leave out the resume line when the handover points to an open note (`.skilled/skills/system-spec-kit/runtime/hooks/claude/session-prime.ts`). Verify: hook tests pass with and without an open note. Evidence: `hook-session-start.vitest.ts` passed with and without an open note.
- [x] T003 Do the same on Pi (`.skilled/skills/system-spec-kit/runtime/hooks/pi/session-compact-context.ts`). Verify: its test file exits 0. Evidence: `compaction-adapters.vitest.ts` passed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T004 Run the spec-kit hook suites once. Verify: 0 failures against `scratch/baseline.txt`. Evidence: spec-kit hook suites 41 passed, 0 failed, 2 skipped.
- [x] T005 Validate the packet. Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed Evidence: the built hook was run with and without an open note.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

