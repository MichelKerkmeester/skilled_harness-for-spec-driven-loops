---
title: "Tasks: The public tree from Skilled"
description: "The ordered tasks of the phase the public tree from Skilled, each with the check that proves it."
trigger_phrases:
  - "bots public export tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: The public tree from Skilled

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|---|---|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A path that starts with `scratch/` lies in this folder. A path that starts with `backend/` lies in `.skilled/skills/system-skilled-bots/`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Ask the operator for the yes to the build and for both open questions (`goal.md`). Verify: the answer stands in the log. Both open questions follow the proposals in `spec.md`.
- [ ] T002 Write a rule for each folder that travels or stays (`scratch/rules.md`). Verify: each folder of the skill has a line.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Write the export (`.skilled/skills/system-skilled-bots/scripts/public-export.mjs`). Verify: two runs on one commit give no difference in `diff -r`.
- [ ] T004 Add the scans (`.skilled/skills/system-skilled-bots/scripts/public-export.mjs`). Verify: a planted secret and a planted name each end it with an error.
- [ ] T005 Write the front page and the guides (`.skilled/skills/system-skilled-bots/assets/public-repo/`). Verify: the link check finds no broken link in the tree.
- [ ] T006 Write the GitHub jobs of the tree (`.skilled/skills/system-skilled-bots/assets/public-repo/`). Verify: `actionlint` exits 0.
- [ ] T007 Set the address of the ready app in one place (`.skilled/bin/bots.cjs`). Verify: the release cases pass for both repositories.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T008 Start from nothing in an empty Linux container (`scratch/fresh-start.txt`). Verify: install, suites, app and stub bot each read passed.
- [ ] T009 Let someone follow the front page alone (`scratch/first-reader.txt`). Verify: the file names each place where the reader stopped.
- [ ] T010 Run both whole suites once (`backend`). Verify: no failed test on macOS and Linux.
- [ ] T011 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] A fresh Linux container installs the exported tree from nothing, passes its suites, builds the terminal app and runs a stub bot
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Trial behind this plan**: See `../scratch/public-repo-trial.md`
<!-- /ANCHOR:cross-refs -->
