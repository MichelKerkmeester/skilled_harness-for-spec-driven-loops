---
title: "Tasks: Phase 17: before-and-after-page"
description: "The tasks of phase 17 in order, each with the command that proves it."
trigger_phrases:
  - "before and after page tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 17: before-and-after-page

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

- [x] T001 Read how notes reach a view (`scripts/board.cjs`). Verify: the list `found` goes through store, guard and page.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Add the list and the command (`scripts/board.cjs`, `scripts/lib/store.cjs`, `scripts/lib/guard.cjs`). Verify: the test `a before and after stands on the page` passes.
- [x] T003 Draw the part (`assets/system/organisms/changes/`). Verify: `build-previews.cjs --check` prints `previews: current`.
- [x] T004 Draw the pictures (`scripts/build-pictures.cjs`). Verify: it prints 35 lines that start with `drew:`.
- [x] T005 Write the guide, catalog and changelog (`references/`, `changelog/v1.0.9.0.md`). Verify: the changelog check prints `fail=0`.
- [x] T008 List the related specs and place the part at the end of Overview (`assets/system/`). Verify: Overview shows every topic in full.
- [x] T009 Repair the phone layout (`assets/system/atoms/base/media.css`, `assets/system/pages/list/`). Verify: 16 px above the bar on every view.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Run the three board test files. Verify: 138 pass.
- [x] T007 Build a real board with topics and read it in a browser. Verify: no text runs out of its box.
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



