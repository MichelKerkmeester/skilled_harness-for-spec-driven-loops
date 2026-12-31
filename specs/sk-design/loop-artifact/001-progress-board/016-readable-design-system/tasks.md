---
title: "Tasks: Phase 16: readable-design-system"
description: "The tasks of phase 16 in order, each with the command that proves it."
trigger_phrases:
  - "readable design system tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 16: readable-design-system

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

- [x] T001 Shoot every view of the old previews (`assets/previews/`). Verify: two runs give 28 equal pictures.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Bring scripts and styles to the Skilled style (`assets/system/`). Verify: `verify_alignment_drift.py` prints `Findings: 0`.
- [x] T003 Join a slim page (`scripts/lib/page.cjs`). Verify: `build-previews.cjs --check` prints `previews: current`.
- [x] T004 Repair the part count (`assets/system/molecules/card/card.js`). Verify: the sample card reads `1/2`.
- [x] T005 Draw all pictures (`scripts/build-pictures.cjs`). Verify: it prints 34 lines that start with `drew:`.
- [x] T006 Write 27 READMEs (`assets/system/`, `assets/previews/`). Verify: the test `[docs] every design folder` passes.
- [x] T007 Bring docs, catalog, version and changelog up to date (`changelog/v1.0.7.0.md`). Verify: the changelog check prints `fail=0`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Compare all views with the old pictures. Verify: 28 of 28 are equal without the part count.
- [x] T009 Run the three board test files and the repository gates. Verify: every one passes.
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



