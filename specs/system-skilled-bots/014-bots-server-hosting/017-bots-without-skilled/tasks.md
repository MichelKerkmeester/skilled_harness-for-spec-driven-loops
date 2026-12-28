---
title: "Tasks: Bots without the rest of Skilled"
description: "The ordered tasks of the phase bots without the rest of Skilled, each with the check that proves it."
trigger_phrases:
  - "bots without skilled tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Bots without the rest of Skilled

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

- [x] T001 Ask the operator for the yes to the build and for the worktree folder (`goal.md`). Verify: the answer stands in the log. The folder follows the proposal in `spec.md`.
- [x] T002 List each reach outside the skill and try a goal in a cut copy (`scratch/reaches.txt`). Verify: the file names the goal hook and its result.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Refuse a run whose spec check cannot run (`backend/lib/runner.ts`). Verify: the case ends before the executor starts. Evidence: `spec-kit-missing` before the start, `scratch/without-skilled.txt`.
- [x] T004 Refuse a goal without its hook in the same place (`backend/lib/dispatch.ts`). Verify: the case names the missing part. Evidence: `goal-hook-missing` names the hook.
- [x] T005 Offer the worktree folder in the setup (`backend/lib/first-run-setup.ts`). Verify: a worktree run completes after the setup. Evidence: the worktree row passed after the setup.
- [x] T006 Name the folder for own skills in the refusal (`backend/lib/skills.ts`). Verify: the text holds `.skilled/bot-skills/`. Evidence: the row on `sk-doc` prints the folder.
- [x] T007 Leave the factory out when it is not there (`.skilled/bin/bots.cjs`). Verify: `bots help` in the cut copy does not print `factory`. Evidence: the row "help names no factory" passed.
- [x] T008 Add TypeScript to the backend (`backend/package.json`). Verify: `npm run typecheck` exits 0 in the cut copy. Evidence: the row "type check" passed.
- [x] T009 Split the tests (`backend/tests/`). Verify: the ones that travel pass in the cut copy. Evidence: the row "the whole backend suite" passed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Run setup, a worktree run and both refusals in a container without Skilled (`scratch/without-skilled.txt`). Verify: each line reads passed. Evidence: `scratch/without-skilled.txt`.
- [x] T011 Run both whole suites once (`backend`). Verify: no failed test on macOS and Linux. Evidence: 0 failed on both, 6759 passed on macOS and 6741 on Linux.
- [x] T012 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] In a copy without the rest of Skilled each feature works or refuses by name before the run starts
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Trial behind this plan**: See `../scratch/public-repo-trial.md`
<!-- /ANCHOR:cross-refs -->
