---
title: "Tasks: A resumed bot reads newer memory"
description: "The ordered tasks of this phase, each with its check."
trigger_phrases:
  - "resumed bot reads newer memory tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: A resumed bot reads newer memory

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

- [x] T001 Write the failing test: a fact stored after the question (`.skilled/skills/system-skilled-bots/backend/tests/resume.vitest.ts`). Verify: the new test fails because the fact is missing.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Write the swap function with its tests (`.skilled/skills/system-skilled-bots/backend/lib/memory.ts`). Verify: `npx vitest run tests/memory.vitest.ts` exits 0.
- [x] T003 Read the files and swap the blocks for a resumed run (`.skilled/skills/system-skilled-bots/backend/lib/runner.ts`). Verify: `npx vitest run tests/resume.vitest.ts` exits 0.
- [x] T004 Keep the stored facts when the prompt gets too long and record it (`.skilled/skills/system-skilled-bots/backend/lib/runner.ts`). Verify: the limit test exits 0.
- [x] T005 Hold the withdrawal after a changed AGENTS.md in a test (`.skilled/skills/system-skilled-bots/backend/tests/resume.vitest.ts`). Verify: the test reads `approval-changed`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Run the whole backend suite on macOS and on Linux (`.skilled/skills/system-skilled-bots/backend`). Verify: `npx vitest run` exits 0 on both.
- [x] T007 Update the user guide, the feature catalog and the playbook (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`). Verify: each names the new behavior.
- [x] T008 Write the changelog entry (`.skilled/skills/system-skilled-bots/changelog/`). Verify: the commit hook accepts it.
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



