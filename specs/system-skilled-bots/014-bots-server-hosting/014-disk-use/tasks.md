---
title: "Tasks: Disk use on the server"
description: "The ordered tasks of the phase disk use on the server, each with the check that proves it."
trigger_phrases:
  - "bots disk use tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Disk use on the server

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A path that starts with `scratch/` lies in this folder. A path that starts with `lib/`, `factory/` or `tests/` lies in `.skilled/skills/system-skilled-bots/runtime/`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Repeat the git trial with the git of the image (`scratch/lean-image.txt`). Verify: a changed left-out file shows with `core.sparseCheckout=true`. Evidence: `scratch/lean-image.txt`, git 2.47.3 printed the changed file, 1.1 GB in 12 seconds.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Add `create --no-checkout` (`.skilled/skills/sk-git/scripts/worktree-naming.sh`). Verify: `bash .skilled/skills/sk-git/scripts/tests/worktree-naming.test.sh` exits 0. Evidence: 199 passed, 0 failed.
- [x] T003 Add `worktreeLeaveOut` and make lean copies (`lib/repo-config.ts`, `lib/isolation.ts`). Verify: the `left-out` cases in `tests/isolation.vitest.ts` pass. Evidence: both whole suites on 7a204689952.
- [x] T004 Give every git call on a copy and the child of a run the setting that shows hidden changes (`lib/isolation.ts`, `lib/runner.ts`, `lib/pull-request.ts`, `lib/run-steps-diff.ts`). Verify: a changed left-out file keeps the copy after a run and after a killed run. Evidence: the killed run, child and parked run cases of `tests/isolation.vitest.ts` pass.
- [x] T005 Keep left-out files in a factory commit (`factory/commit-build.ts`). Verify: the case compares the built tree with its parent. Evidence: three `left-out` cases of `tests/factory-commit-build.vitest.ts` pass.
- [x] T006 Add `--only` and the setting to the reaper (`.skilled/bin/worktree-reaper.sh`). Verify: `bash .skilled/bin/tests/worktree-reaper.test.sh` exits 0. Evidence: 190 passed, 0 failed.
- [x] T007 Add the free space check and the cause `disk-low` (`lib/disk-space.ts`, `lib/run-context.ts`, `lib/request-drain.ts`, `lib/runner.ts`). Verify: a queued request waits with no attempt counted. Evidence: the cases of `tests/disk-space.vitest.ts` pass in both suites.
- [x] T008 Add the daily clean-up and `bots host trees` (`lib/disk-space.ts`, `.skilled/bin/bots.cjs`). Verify: the cases for an open question, a live run, unmerged work and a person's copy pass. Evidence: the cases of `tests/disk-space.vitest.ts` pass in both suites.
- [x] T009 Write the guide, the build cache step and the changelog (`INSTALL-GUIDE.md`, `docker/README.md`, `changelog/`). Verify: `rg -n worktreeLeaveOut` prints the guide. Evidence: user guide section 5.9, `docker/README.md` and `changelog/v1.6.0.0.md`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Review each part with a second run (`scratch/`). Verify: each review ends with `COUNTS p0=0 p1=0`. Evidence: `scratch/review.md` ends with `COUNTS p0=0 p1=0`.
- [x] T011 Run a stub bot in a container with a small disk and measure a lean copy (`scratch/disk-trial.txt`). Verify: the run is refused as `disk-low`, and a lean copy takes at most 1.2 GB. Evidence: `scratch/disk-trial.txt`, refused `disk-low` and 266 MB.
- [x] T012 Run both whole suites once on the final commit (`runtime`). Verify: no failed test on macOS and Linux. Evidence: 7a204689952, Mac 6696 and Linux 6680 passed, 0 failed.
- [x] T013 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] A changed left-out file keeps its copy, a clean-up removes only finished copies, a low disk refuses a run, and both whole suites pass
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->
