---
title: "Tasks: Phase 19: pages-in-the-packet"
description: "The tasks of phase 19 in order, each with the command that proves it."
trigger_phrases:
  - "pages in the packet tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 19: pages-in-the-packet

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

- [x] T001 Find every file that names a page. Verify: a search for `board--` in `.skilled` lists them.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Put the pages in the owner folder (`scripts/lib/guard.cjs`, `scripts/lib/store.cjs`, `scripts/board.cjs`). Verify: the `[names]` and `[links]` tests pass.
- [x] T003 Take the old pages along (`scripts/board.cjs`). Verify: the test `a build and a none take the page of this board out of the specs root` passes.
- [x] T004 Name the local page in `show`, `status` and the handover line. Verify: the `[show]` and `[publish]` tests pass.
- [x] T005 Leave the new names out of the loop runner (`system-deep-loop/deep-loop/scripts/loop.cjs`). Verify: its twelve board tests pass.
- [x] T006 Write the docs, catalog, playbook and changelogs. Verify: the changelog check prints `fail=0`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run the three board test files. Verify: 139 pass.
- [x] T008 Validate this folder while both pages stand in it. Verify: `RESULT: PASSED`.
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



