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

- [ ] T001 [B] Ask the operator for the yes to the build (`goal.md`). Verify: the answer stands in the log.
- [ ] T002 Try the `file:` dependency in a worktree, in the image and after `git pull` alone (`scratch/link-trial.txt`). Verify: the file names the result of each of the three.
- [ ] T003 Write down each entry point the bots use (`scratch/entries.txt`). Verify: the file names all paths that `rg "system-deep-loop" backend` prints.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Add the front door (`.skilled/skills/system-deep-loop/runtime/package.json`). Verify: an import of an unnamed file fails with `ERR_PACKAGE_PATH_NOT_EXPORTED`.
- [ ] T005 Move the imports to the package name (`backend/lib/`, `backend/factory/`, `backend/tests/`). Verify: the type check exits 0.
- [ ] T006 Write the check on direct paths (`backend/tests/import-closure.vitest.ts`). Verify: a planted path fails it.
- [ ] T007 Write the list command (`backend/scripts/engine-files.mjs`). Verify: it names `scripts/fanout-run.cjs` and two runs print the same.
- [ ] T008 Name the missing package after an update without an install (`backend/scripts/setup-bootstrap.cjs`). Verify: the message holds the command that repairs it.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T009 Run a stub bot in a copy with only the listed files (`scratch/cut-copy.txt`). Verify: the run is completed.
- [ ] T010 Run both whole bots suites and the engine suite once (`backend`). Verify: no failed test on macOS and Linux.
- [ ] T011 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The bots import the engine through its front door only, and one command prints each engine file they need
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Trial behind this plan**: See `../scratch/public-repo-trial.md`
<!-- /ANCHOR:cross-refs -->
