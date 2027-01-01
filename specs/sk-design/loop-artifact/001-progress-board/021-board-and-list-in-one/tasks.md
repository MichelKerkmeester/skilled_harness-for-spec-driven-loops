---
title: "Tasks: Phase 21: board-and-list-in-one"
description: "The tasks of phase 21 in order, each with the command that proves it."
trigger_phrases:
  - "board and list in one tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 21: board-and-list-in-one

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

- [x] T001 Find out why the graph shows loose boxes. Verify: wires came from loop tables only, while each phase names its predecessor in its spec.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Join Board and List, with one order of caption and text (`assets/system`). Verify: the pictures of both.
- [x] T003 [P] Read `from` and `trees` (`scripts/lib/records.cjs`). Verify: `records.test.cjs` passes.
- [x] T004 [P] Put the texts into the local page only (`scripts/lib/documents.cjs`, `scripts/board.cjs`). Verify: `board.test.cjs` passes.
- [x] T005 [P] Draw the tree and the reader (`organisms/files`, `organisms/panel`). Verify: a document opens in the local page of a real packet.
- [x] T006 [P] Draw the links and wrap a long chain (`pages/graph`). Verify: no wire runs through a node.
- [x] T007 Put the before and after cards in a grid (`organisms/changes`). Verify: the picture at 2560 px.
- [x] T008 Write the docs, catalog and changelog. Verify: the changelog check prints `fail=0`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Look at every view in dark and light, on a phone, a laptop and a wide screen. Verify: the table in `implementation-summary.md`.
- [x] T010 Validate this folder. Verify: `RESULT: PASSED`.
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



