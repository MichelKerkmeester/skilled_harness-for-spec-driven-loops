---
title: "Tasks: Phase 12: board-design-system"
description: "The tasks of phase 12 in order, each with the command that proves it."
trigger_phrases:
  - "board design system tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 12: board-design-system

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

- [x] T001 Take the pictures of the drawing as the measure (`scratch/measure/`). Verify: five views in two themes and two widths are there.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Write the token files (`.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/tokens/`). Verify: `tokenNames()` lists every name the parts use.
- [x] T003 [P] Cut the shared parts (`.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/`). Verify: each part has code, README and picture.
- [x] T004 [P] Cut the five views (`.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/pages/`). Verify: each view equals its picture of T001.
- [x] T005 Remove the old parts and the Roadmap (`.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs`). Verify: `rg -l roadmap assets/system scripts` prints nothing.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Rebuild previews and pictures (`.skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs`). Verify: `--check` prints `previews: current`.
- [x] T007 Run all tests of the mode. Verify: the suite prints `fail 0`.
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



