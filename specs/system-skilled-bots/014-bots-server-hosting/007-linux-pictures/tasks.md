---
title: "Tasks: Factory pictures on Linux"
description: "The ordered tasks of the phase linux pictures, each with the check that proves it."
trigger_phrases:
  - "linux pictures tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Factory pictures on Linux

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

- [ ] T001 Try the lock with a normal user on Ubuntu LTS, Debian and in the image (`scratch/lock-trial.md`). Verify: the file has a row per system with the setting and the result.
- [ ] T002 Take one picture of a page with project fonts and list the fonts used (`scratch/lock-trial.md`). Verify: the list names the fonts of the project.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Write the Linux targets of the self-test and the planted openings first (`.skilled/skills/system-skilled-bots/runtime/tests/factory-capture.vitest.ts`). Verify: they fail because Linux is refused.
- [ ] T004 Build the lock with one closed network for preview and browser (`.skilled/skills/system-skilled-bots/runtime/factory/capture-lock-linux.ts`). Verify: the self-test cases pass and each planted opening is found.
- [ ] T005 Let the capture use it, with clean-up and process list for Linux (`.skilled/skills/system-skilled-bots/runtime/factory/capture.ts`). Verify: two captures of one commit are equal.
- [ ] T006 Name the missing piece on a host that cannot lock (`.skilled/skills/system-skilled-bots/runtime/factory/host-check.ts`). Verify: without `bubblewrap` the check names the package.
- [ ] T007 Install browser and lock in the Linux job (`.github/workflows/bots-runtime.yml`). Verify: the capture suite runs there with no skipped case.
- [ ] T008 Add browser, lock, fonts and shared memory to the image (`.skilled/skills/system-skilled-bots/docker/Dockerfile`, `.skilled/skills/system-skilled-bots/docker/compose.yaml`). Verify: the capture suite passes in the image, or the README says why it cannot.
- [ ] T009 Describe Linux in the factory section (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`). Verify: the section names the packages and the limit on equal pictures.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T010 Try to break out with a planted page and build script (`scratch/`). Verify: no file, no network and no process outside is reached.
- [ ] T011 Run the capture suite on macOS (`scratch/`). Verify: the same number of passed cases as before the change.
- [ ] T012 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both.
- [ ] T013 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The capture suite passes on Linux with nothing skipped for macOS, and two captures of one commit are equal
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

- [x] CHK-001 [P0] The operator approved the build of this phase. Evidence: the answer of 2026-12-26 in `../decision-record.md`
- [ ] CHK-002 [P0] The setup trial or list is written before the first code
- [ ] CHK-003 [P1] The phases this one needs are done
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `npm run typecheck` exits 0 in the runtime
- [ ] CHK-011 [P1] Comments say why and carry no packet, phase or task number
- [ ] CHK-012 [P1] Every refusal has a named reason and says what to do
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence
- [ ] CHK-021 [P0] The whole suite passes on macOS and on Linux
- [ ] CHK-022 [P1] The three edge cases of `spec.md` have a test
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] The lock hands in no variable, socket or open file of our process except the browser's pipe
- [ ] CHK-031 [P0] The bot data folder and the home folder do not exist inside the lock
- [ ] CHK-032 [P0] No option turns the lock off
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The guide text matches what the commands print
- [ ] CHK-041 [P1] The next changelog note of the skill names the change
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
| P1 Items | 8 | 0/8 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not verified yet
<!-- /ANCHOR:summary -->
