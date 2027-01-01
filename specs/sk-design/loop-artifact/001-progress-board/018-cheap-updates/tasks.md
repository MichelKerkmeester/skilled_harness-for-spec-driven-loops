---
title: "Tasks: Phase 18: cheap-updates"
description: "The tasks of phase 18 in order, each with the command that proves it."
trigger_phrases:
  - "cheap updates tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 18: cheap-updates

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

- [x] T001 Find every file that uses the board. Verify: a search for `board.cjs` and `progress-board.md` in `.skilled` lists them.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Let `show` say what is next (`scripts/board.cjs`). Verify: an unchanged board prints `The live page is current`.
- [x] T003 Take many notes at once and add `story` (`scripts/board.cjs`). Verify: the test `one file writes the whole story` passes.
- [x] T004 Keep everything of a board with `--out` in that folder (`scripts/board.cjs`). Verify: the test `a board with --out keeps its notes` passes.
- [x] T005 Bring the callers to the setup (`.skilled/commands/`, `system-deep-loop`). Verify: the tests of the loop driver pass.
- [x] T006 Write the docs, catalog and changelogs. Verify: the changelog check prints `fail=0`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run the three board test files. Verify: 140 pass.
- [x] T008 Count the tokens of a fresh agent (`scratch/token-count.md`). Verify: at most 3,000 with the command typed.
- [x] T009 Update both live boards with the new flow. Verify: `show` says both are current.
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



