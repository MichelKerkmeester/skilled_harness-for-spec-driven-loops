---
title: "Tasks: Reprioritize the v4.2.2.0 changelog and release notes so loop improvements and command-only mode lead"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "v4 2 2 0 release notes priority tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Reprioritize the v4.2.2.0 changelog and release notes so loop improvements and command-only mode lead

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. `C` is `.skilled/changelog/skilled/v4.2.2.0.md`. `S` is `.skilled/skills/sk-doc/sk-create-changelog/scripts`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Save the pre-rewrite changelog and the published body (scratchpad). Verify: `gh release view v4.2.2.0 --json body` lists `## Runtimes And CLI Bridges` before `## Dynamic Deep Loops`. [VERIFIED_AT:0ec588bd526]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Retitle and rewrite the opening and Why This Release (`C`). Verify: `grep -n '^title' C` prints the "/deep:loop Arrives and Spec Automation Can Turn Off Outside Commands" title. [VERIFIED_AT:0ec588bd526]
- [x] T003 Add the Spec Automation Can Turn Off Outside Commands H2 and reorder the H2 sections and glance rows (`C`). Verify: `grep -n '^## ' C` lists Dynamic Deep Loops at line 157 as the first feature H2. [VERIFIED_AT:0ec588bd526]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T004 Check the shape (`C`). Verify: `python3 S/check_changelog_shape.py C` prints `PASS`. [VERIFIED_AT:0ec588bd526]
- [x] T005 Build the release body (`C`). Verify: `python3 S/build_release_notes.py C --out body.md` exits 0 and writes 69,654 bytes. [VERIFIED_AT:0ec588bd526]
- [x] T007 Reorder the Barter changelog (`barter/ai-speckit/overlays/framework/changelog/skilled-coder/v4.2.2.0.md`). Verify: `check_changelog_shape.py` prints `PASS` and every anchor, H4 and bullet survives the transform. [VERIFIED_AT:07ac9b2598e]
- [x] T008 Trim the README (`README.md`). Verify: `validate_document.py README.md` prints `VALID`, `check_readme_references.py` prints `unresolved=0` and `wc -w` drops from 8,899. [VERIFIED_AT:07ac9b2598e]
- [x] T009 Push Barter main and replace the Barter release body. Verify: `gh release view v4.2.2.0 -R Barter-BV/ai-speckit` equals the build apart from the trailing newline `gh` adds, with `## Dynamic Deep Loops` second after `## Spec Gate`. [VERIFIED_AT:94f08876adb]
- [x] T006 Commit, push main and replace the release body. Verify: `gh release view v4.2.2.0 --json body` equals `body.md` apart from the trailing newline `gh` adds, and `## Dynamic Deep Loops` is the first feature H2. [VERIFIED_AT:da767f652d0]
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
