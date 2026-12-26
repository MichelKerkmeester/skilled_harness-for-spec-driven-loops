---
title: "Tasks: Bladebro with Chromium on Linux"
description: "The ordered tasks of the Bladebro test on Linux, each with the check that proves it."
trigger_phrases:
  - "bladebro linux test tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Bladebro with Chromium on Linux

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A path that starts with `scratch/` lies in this folder.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Build the image with Chromium and Bladebro 4.11.0 for both processors (`scratch/Dockerfile`). Verify: `bladebro --version` in each image prints `v4.11.0`.
- [x] T002 Make a copy of the shipped call filter that also allows `chroot` (`scratch/seccomp-chroot.json`). Verify: a comparison with the shipped file shows that one name and nothing else.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Start Chromium with its own sandbox in the four settings (`scratch/run-matrix.sh`). Verify: the log has four rows with an exit code and the first error.
- [x] T004 Run the capture suite in the settings not measured yet (`scratch/run-matrix.sh`). Verify: the log has the passed and failed count per setting.
- [x] T005 Walk through Bladebro on arm64: open, read, click, fill, picture and state after a restart (`scratch/walk.sh`). Verify: each step has a row with its exit code and the value that proves it.
- [x] T006 Run the same walk on amd64 (`scratch/walk.sh`). Verify: the same rows, or the reason why they are missing.
- [x] T007 Read the start flags of the running Chromium (`scratch/walk.sh`). Verify: the log has the full command line and says whether the sandbox is on.
- [x] T008 Try planted targets from a page: a file, a service on the machine and another container (`scratch/walk.sh`). Verify: one row per target with reached or refused.
- [x] T009 Start Bladebro inside the capture lock (`scratch/walk.sh`). Verify: the log says that it runs or names the first block.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T010 Write the report with the recommendation (`scratch/report.md`). Verify: each row names its log file, its kernel and its processor.
- [ ] T011 Have a second model check the report against the logs (`scratch/review.md`). Verify: the review ends with 0 P0 and 0 P1, at most 3 rounds.
- [ ] T012 Remove the containers and images of the test (`scratch/`). Verify: `docker ps -a --filter name=sw-blade- -q` and `docker images -q 'sw-blade-*'` print nothing.
- [ ] T013 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The report gives the operator one recommendation per question
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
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

- [x] CHK-001 [P0] The operator approved this phase. Evidence: the answer "yes make phase for bladebro testing" of 2026-12-26, recorded in `goal.md`
- [ ] CHK-002 [P0] The versions in the image are fixed
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `bash -n` exits 0 for each script in `scratch/`
- [ ] CHK-011 [P1] A script removes its containers also when a step fails
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence
- [ ] CHK-021 [P0] A row that says a setting works was run with the sandbox of Chromium on
- [ ] CHK-022 [P1] The empty page and the browser that cannot start each have a row
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No container ran with `privileged`, an added capability or the call filter off
- [ ] CHK-031 [P0] No test used a login, a real profile or a site of others
- [ ] CHK-032 [P0] `git status` shows no change outside this folder from this test
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The report says what is measured and what is expected only
- [ ] CHK-041 [P1] The parent phase map names the state of this phase
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Trials and notes lie in `scratch/` only
- [ ] CHK-051 [P1] No container, volume or temp folder of the trials is left
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 1/8 |
| P1 Items | 6 | 0/6 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not verified yet
<!-- /ANCHOR:summary -->
