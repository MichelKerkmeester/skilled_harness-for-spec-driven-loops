---
title: "Tasks: Phase 17: component-pages"
description: "The ordered tasks of phase 17 with a check for each."
trigger_phrases:
  - "component pages tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 17: component-pages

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record what exists (`spec.md`). Verify: the numbers of section 2 come from a command. Evidence: 35 parts in the gallery table, 34 in the old list, no picture.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Draw the pictures with a script (`.skilled/skills/system-skilled-bots/scripts/component_pictures.py`). Verify: it exits 0 and writes 33 PNG files. Evidence: 33 PNG files, drawn again after the last change of the frames.
- [x] T003 Write the frames and check the folder (`.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/gallery/pages.rs`). Verify: `every_component_has_its_page_and_picture` fails without a page and passes with all. Evidence: the test failed on a page without a state and on a picture of other frames, then passed with all.
- [x] T004 Write the index and the example page (`.skilled/skills/system-skilled-bots/runtime/bots-tui/design/components/status-mark/README.md`). Verify: `validate_document.py` exits 0 on both. Evidence: exit 0 on both.
- [x] T005 Write the other 34 pages (`.skilled/skills/system-skilled-bots/runtime/bots-tui/design/components/`). Verify: `validate_document.py` exits 0 on each. Evidence: exit 0 on all 35 pages.
- [x] T006 Take the old list out and repair its links (`.skilled/skills/system-skilled-bots/assets/screenshots/components/index.md`). Verify: `git grep "components/index.md" .skilled` finds nothing in the skill. Evidence: the search finds nothing.
- [x] T007 Bring the documents around it in line (`.skilled/skills/system-skilled-bots/scripts/README.md`). Verify: they name the folder, the script and the test. Evidence: the README files of the skill, the scripts, the design folder, the components source and the tests name them.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Read each page against its source (`scratch/page-review.md`). Verify: the file has a row per part and no open wrong claim. Evidence: 35 rows, every wrong claim repaired.
- [x] T009 Look at the pictures (`scratch/page-review.md`). Verify: the file names the pictures looked at and what was seen. Evidence: all 33 pictures looked at, four pages or gallery states repaired.
- [x] T010 Run the whole app suite from the final state (`implementation-summary.md`). Verify: no failed test, with the numbers written down. Evidence: The whole app suite: 2000 passed, 0 failed. Clippy and fmt exit 0.
- [x] T011 Fill every row of the criteria (`acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' acceptance-criteria.md` prints nothing. Evidence: the search prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The gallery test passes with the check of the pages
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Example**: the folder `app/design-system` of the Skilled Transcriber project
- **Operator answers**: See `../decision-record.md`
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

- [x] CHK-001 [P0] Requirements documented in spec.md, section 4
- [x] CHK-002 [P0] Technical approach defined in plan.md, section 3
- [x] CHK-003 [P1] Dependencies named in plan.md, section 6
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` exit 0
- [x] CHK-011 [P0] No comment names a packet, a phase, a task or a finding
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence
- [x] CHK-021 [P0] The whole app suite ran from the final state and its numbers are written down
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret and no personal data stands in a page or a picture
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] README files of the skill, the scripts, the design folder and the components folder name the new folder
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files stand in the session scratch folder only
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 7/7 |
| P1 Items | 3 | 3/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-26
<!-- /ANCHOR:summary -->
