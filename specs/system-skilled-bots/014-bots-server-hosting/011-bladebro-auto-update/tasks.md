---
title: "Tasks: Automatic Bladebro update"
description: "The ordered tasks of the automatic Bladebro update, each with the check that proves it."
trigger_phrases:
  - "bladebro auto update tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Automatic Bladebro update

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

- [x] T001 Check the 4.11.0 release: digest file, npm signatures and a walk in a throwaway folder. Verify: the digest of the native program equals the one in the release file.
- [x] T002 Write the updater (`auto-update.sh` in the scripts folder of the skill). Verify: `bash -n` and `shellcheck` print nothing.
- [x] T003 Let the health check read the record of an update (`doctor.sh` beside it). Verify: a right record passes and a wrong one exits 1.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Have a second model review the script (`scratch/review.md`). Verify: the last review ends with `COUNTS p0=0 p1=0`, at most 3 rounds. Evidence: review 3 of 3, for the script that starts with digest `83adb63093830081`.
- [x] T005 Run the trial cases with the reviewed script (`scratch/trial.sh`). Verify: each `scratch/trial-*.txt` shows the exit code and the version its case expects. Evidence: twelve files for macOS and `scratch/trial-linux.txt` with six cases, all as expected.
- [x] T006 Watch the screen during a trial (`scratch/win.swift`). Verify: `scratch/windows.txt` names no Chrome window. Evidence: the file holds only the front app.
- [x] T007 Change the documents of the skill, with a catalog entry and the release note. Verify: the document checks of the pre-commit hook pass. Evidence: `validate_document.py` reports 0 issues for each.
- [ ] T008 Commit the script, the documents and this folder. Verify: `git status --short` shows none of them.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T009 Install the job on this Mac (`auto-update.sh install-job`). Verify: `launchctl print` of the job shows `last exit code = 0`.
- [ ] T010 Read the state after its first run. Verify: `bladebro --version` prints the newest release and `doctor.sh` exits 0.
- [ ] T011 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The job ran once on this Mac without a window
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

- [x] CHK-001 [P0] The operator approved the job on this Mac. Evidence: the answer "yes" of 2026-12-26, recorded in `goal.md`
- [x] CHK-002 [P0] No trial touches the real install. Evidence: `scratch/trial.sh` gives each case its own copy and its own state folder
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `bash -n` and `shellcheck` are clean for both scripts. Evidence: both print nothing
- [ ] CHK-011 [P1] The script runs on Bash 3.2 and on the short PATH of launchd
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence
- [x] CHK-021 [P0] The committed script is the one that made the trial files. Evidence: the digest in each trial file equals the script in commit `60c9925085a`
- [x] CHK-022 [P1] A wrong digest, a failed test and a killed run each have a case. Evidence: `trial-digest.txt`, `trial-walk.txt`, `trial-stage-walk.txt` and the files `trial-killed-*.txt`
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No program of a new version runs before its digest and its signatures passed. Evidence: `trial-digest.txt`, and review 3 read the order of the steps
- [x] CHK-031 [P0] The script deletes only inside its own state folder, the npm folder of Bladebro and its own temporary folder. Evidence: review 3 read every `rm` and every rename
- [x] CHK-032 [P0] The documents say that the checks do not prove a harmless release. Evidence: section 5 of `references/install-and-verify.md`
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The skill says what the job does, how to go back and how to stop it. Evidence: `INSTALL-GUIDE.md`, section on automatic updates
- [x] CHK-041 [P1] The parent phase map names the state of this phase. Evidence: row 11 of the phase map
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Trials and notes lie in `scratch/` only. Evidence: `git status` names no other file
- [ ] CHK-051 [P1] No work folder of a trial is left in the state folder of the real install
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 7/8 |
| P1 Items | 6 | 4/6 |
| P2 Items | 0 | 0/0 |

**Verification Date**: Open
<!-- /ANCHOR:summary -->
