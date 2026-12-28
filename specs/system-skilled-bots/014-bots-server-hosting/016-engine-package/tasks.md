---
title: "Tasks: The engine as a package"
description: "The ordered tasks of the phase the engine as a package, each with the check that proves it."
trigger_phrases:
  - "bots engine package tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: The engine as a package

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

- [x] T001 Ask the operator for the yes to the build (`goal.md`). Verify: the answer stands in the log.
- [x] T002 Try the `file:` dependency in a worktree, in the image and after `git pull` alone (`scratch/link-trial.txt`). Verify: the file names the result of each of the three.
- [x] T003 Write down each entry point the bots use (`scratch/entries.txt`). Verify: the file names all paths that `rg "system-deep-loop" backend` prints.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add the front door (`backend/engine/`). Verify: the folder holds one file for each entry and the type check exits 0. Evidence: 14 files with the README, type check exit 0.
- [x] T005 Move the imports to the front door (`backend/lib/`, `backend/factory/`, `backend/tests/`). Verify: the type check exits 0. Evidence: type check exit 0.
- [x] T006 Write the check on direct paths (`backend/tests/engine-door.vitest.ts`). Verify: a planted path fails it. Evidence: the planted path case in `engine-door.vitest.ts` passes.
- [x] T007 Write the list command (`backend/scripts/engine-files.mjs`). Verify: it names `scripts/fanout-run.cjs` and two runs print the same. Evidence: 125 lines, `fanout-run.cjs` among them, two runs equal.
- [x] T008 Prove an update without an install (`backend/scripts/upgrade-drill.cjs`). Verify: `RESULT: PASS`. Evidence: `RESULT: PASS` on a01f68bfd3c, `scratch/drill.txt`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run a stub bot in a copy with only the listed files (`scratch/cut-copy.txt`). Verify: the run is completed. Evidence: `scratch/cut-copy.txt`.
- [x] T010 Run both whole bots suites and the engine suite once (`backend`). Verify: no failed test on macOS and Linux. Evidence: 0 failed on both, 6759 passed on macOS and 6741 on Linux. The engine suite did not run again, because no file of the engine changed.
- [x] T011 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] The bots import the engine through its front door only, and one command prints each engine file they need
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Trial behind this plan**: See `../scratch/public-repo-trial.md`
<!-- /ANCHOR:cross-refs -->
