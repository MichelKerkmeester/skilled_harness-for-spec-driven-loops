---
title: "Tasks: Phase 18: design-system-folder"
description: "The ordered tasks of phase 18 with a check for each."
trigger_phrases:
  - "design system folder tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 18: design-system-folder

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

- [x] T001 Read the example and map each folder (`spec.md`). Verify: section 3 names a counterpart or a reason for each folder. Evidence: eleven rows, and the numbers of section 2 come from commands.
- [x] T002 Write the README template and the folder rule (`.skilled/skills/system-skilled-bots/skilled-bot-status/references/design-system/`). Verify: `validate_document.py` exits 0 on both.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Move the 35 part folders into three layers and `DESIGN.md` to the root (`.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/components/`). Verify: `ls` counts 9, 12 and 14 folders.
- [x] T004 Write the manifest of the parts (`.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/components.json`). Verify: the gallery test fails when a part or a state is missing there and passes with all.
- [x] T005 Bring the link script over (`.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/scripts/component-links.py`). Verify: its tests pass, and each picture under `assets/screenshots/components` is a link to a real file.
- [x] T006 Bring the block script over with a reader for Rust (`.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/scripts/component-pages.py`). Verify: its tests pass, and `--check` fails after a hand edit in a block.
- [x] T007 Bring the shape check over (`.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/scripts/check-readme-shape.py`). Verify: its tests pass, and a page without its first picture fails.
- [x] T008 Finish one part, one token file and one page as examples (`.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/components/atoms/status-mark/README.md`). Verify: the shape check prints `issues 0` for the three.
- [x] T009 Draw the pictures of the 13 pages from the test frames (`.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden.rs`). Verify: each page has a picture in `screenshots/`, drawn without a browser.
- [x] T010 [P] Bring the other 34 part pages into the form (`.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/components/`). Verify: the shape check prints `issues 0` for each.
- [x] T011 [P] Write the other 4 token pages and the layer READMEs (`.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/components/tokens/`). Verify: the shape check prints `issues 0` for each.
- [x] T012 [P] Write the other 12 app pages (`.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/pages/`). Verify: the shape check prints `issues 0` for each.
- [x] T013 [P] Write the seven guides and the style pages (`.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/guides/`). Verify: the shape check prints `issues 0` for each.
- [x] T014 Export the tokens and the glyphs and hold them to the sheet (`.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/tokens/tokens.json`). Verify: `design_md` fails after one changed value and passes with the right one.
- [x] T015 Write the root README, the start page and the HTML catalogue (`.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/README.md`). Verify: every link leads to a file, and the HTML shows all 35 parts.
- [x] T016 Write the five recipes (`.skilled/skills/system-skilled-bots/skilled-bot-status/references/design-system/`). Verify: add a part, add a state, change a picture, change a token and change words each name their file and command.
- [x] T017 Repair every link to the old place and refresh the recorded lists (`.skilled/skills/sk-doc/scripts/tests/code-folder/`). Verify: `git grep "design/components" -- ':!specs'` finds nothing.
- [x] T018 Run the checks in CI (`.github/workflows/bots-runtime.yml`). Verify: the job calls the three scripts and their tests.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T019 Read each page against its source (`scratch/page-review.md`). Verify: a row per part, token file and page, and no open wrong claim.
- [x] T020 Look at every new picture and the HTML catalogue (`scratch/page-review.md`). Verify: the file names what was looked at and what was seen.
- [x] T021 Compare the finished folder with the example, folder by folder (`scratch/compare.md`). Verify: each difference stands in section 3 of `spec.md`.
- [x] T022 Run the whole app suite from the final state on macOS and Linux (`implementation-summary.md`). Verify: no failed test, with the numbers written down.
- [x] T023 Fill every row of the criteria (`acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' acceptance-criteria.md` prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The three folder checks and the gallery test pass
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

- [x] CHK-010 [P0] `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` exit 0. Evidence: both exit 0 on macOS and Linux
- [x] CHK-011 [P0] No comment names a packet, a phase, a task or a finding. Evidence: the diff of the code files was searched
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence. Evidence: nine rows are Met
- [x] CHK-021 [P0] The whole app suite ran from the final state and its numbers are written down. Evidence: see `implementation-summary.md`
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret and no personal data stands in a page or a picture. Evidence: all 78 pictures were looked at, see `scratch/page-review.md`
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] README files of the skill, the scripts, the design folder and the components folder name the new folder and its place. Evidence: the READMEs changed in the landing commit
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files stand in the session scratch folder only. Evidence: the landing diff holds no temporary file
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 7/7 |
| P1 Items | 3 | 3/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-27
<!-- /ANCHOR:summary -->
