---
title: "Tasks: Phase 21: same-extensions"
description: "The ordered tasks and checks of the setup of a job copy, each with the command or record that proves it."
trigger_phrases:
  - "same extensions tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 21: same-extensions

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

`B` is `.skilled/skills/system-skilled-bots/backend`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Try by hand in a container what a copy needs (`scratch/setup-trial.txt`). Verify: the file names each tool and `git status` was empty after all of it.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Run the setup file in a new copy, bound it and record the result (`B/scripts/cloud-server.cjs`). Verify: the three cases of "the setup of a job copy" pass. [VERIFIED_AT:a24b05d234a]
- [x] T003 Show a failed setup in `start`, `list` and `show` (`B/lib/cloud.ts`). Verify: the case "starts the session after a failed setup and names the failure everywhere" passes. [VERIFIED_AT:a24b05d234a]
- [x] T004 Write the setup file of this repository (`.bots-cloud-setup.sh`). Verify: `scratch/setup-script-trial.txt` shows exit 0 for each good copy. [VERIFIED_AT:a24b05d234a]
- [x] T005 Update the guides, the changelog and the version of the bots skill. Verify: `rg -l 'bots-cloud-setup' .skilled/skills/system-skilled-bots` lists the two guides, the job reference, the mode README and `changelog/v1.12.0.0.md`. [VERIFIED_AT:a24b05d234a]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Run every case of the cloud verbs. Verify: `npx vitest run tests/cloud.vitest.ts` in `B` prints 0 failed. [VERIFIED_AT:a24b05d234a]
- [x] T007 Try two copies at once, a later copy and a broken part in a container (`scratch/setup-script-trial.txt`). Verify: the good copies print exit 0, the broken one exit 1 with its other parts `ok`. [VERIFIED_AT:a24b05d234a]
- [x] T008 Have a second model review the change (`scratch/review.md`). Verify: the last line names 0 open P0 and 0 open P1. [VERIFIED_AT:a24b05d234a]
- [x] T009 Run one live job on the server (`scratch/live-setup.txt`). Verify: it names the time of the setup, a commit with a `Commit-Id`, an answer of the project server before and after `tell`, and a removal that names no loss. [VERIFIED_AT:a24b05d234a]
- [x] T010 Run the whole Mac suite and the whole Linux suite on the final commit. Verify: both print 0 failed. [VERIFIED_AT:a24b05d234a]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] `scratch/live-setup.txt` shows the live job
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

- [x] CHK-001 [P0] Requirements documented in spec.md [EVIDENCE: `spec.md` section 4]
- [x] CHK-002 [P0] Technical approach defined in plan.md [EVIDENCE: `plan.md` section 3]
- [x] CHK-003 [P1] Dependencies identified and available [EVIDENCE: `plan.md` section 6]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npx tsc --noEmit` prints no error for `B/lib/cloud.ts`, `node --check` and `bash -n` accept the other two files [EVIDENCE: `npx tsc --noEmit` exit 0, `node --check` and `bash -n` exit 0 on 2026-12-29]
- [x] CHK-011 [P0] `cloud-server.cjs` stays under the 100 KB limit of its case [EVIDENCE: its case passes in the whole suites]
- [x] CHK-012 [P1] A setup that cannot start, fails or runs too long is named and never stops the job [EVIDENCE: the cases "starts the session after a failed setup" and "stops a setup that runs past its limit"]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met [EVIDENCE: `acceptance-criteria.md`, seven rows Met]
- [x] CHK-021 [P0] The live job of T009 is recorded [EVIDENCE: `scratch/live-setup.txt`, four jobs]
- [x] CHK-022 [P1] Two setups at once in one home leave valid files [EVIDENCE: `scratch/setup-script-trial.txt`, and trial-setup-a and b on the server]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The setup file and the records hold no login or key [EVIDENCE: read in the diff and by the reviewer, `scratch/review.md`]
- [x] CHK-031 [P0] The output files of a setup are readable by their owner only [EVIDENCE: the first case of "the setup of a job copy"]
- [x] CHK-032 [P1] The container gets no added capability, port or login [EVIDENCE: `docker/compose.yaml` was not touched by e60703352c9 and 9b9f34316ef]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files and limits [EVIDENCE: read side by side on 2026-12-29]
- [x] CHK-041 [P1] The guides name the opt-in, the removal rule and the Codex limit [EVIDENCE: `USER-GUIDE.md` section 4.7 and the limits in `INSTALL-GUIDE.md`]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] The trial containers and copies are removed [EVIDENCE: no trial container on the Mac, the copies went with `remove`. trial-setup-c waits for the operator]
- [x] CHK-051 [P1] scratch/ holds only the records the criteria name [EVIDENCE: four files, each named by a task or criterion]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 8 | 8/8 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-29
<!-- /ANCHOR:summary -->

---



