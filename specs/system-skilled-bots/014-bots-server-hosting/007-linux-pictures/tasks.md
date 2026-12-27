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

- [x] T001 Try the lock with a normal user on Ubuntu LTS, Debian and in the image (`scratch/lock-trial.md`). Verify: the file has a row per system with the setting and the result. Evidence: scratch/lock-trial.md has a row per system, and the picture job of GitHub run 52014112671 holds the lock as a normal user on an Ubuntu runner with AppArmor.
- [x] T002 Take one picture of a page with project fonts and list the fonts used (`scratch/lock-trial.md`). Verify: the list names the fonts of the project. Evidence: scratch/lock-trial.md names the fonts, and `factory-capture.vitest.ts` loads a font file that ships with the project page.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Write the Linux targets of the self-test and the planted openings first (`.skilled/skills/system-skilled-bots/runtime/tests/factory-capture.vitest.ts`). Verify: they fail because Linux is refused. Evidence: the log of the build shows the new cases written from 10:19:16 on 2026-12-26 and a run at 10:20:37 where both chosen Linux cases failed.
- [x] T004 Build the lock with one closed network for preview and browser (`.skilled/skills/system-skilled-bots/runtime/factory/capture-lock-linux.ts`). Verify: the self-test cases pass and each planted opening is found. Evidence: capture-lock-linux.ts:264 builds the lock and Bots-design-pictures-on-Linux.log:476 and :492 show the planted opening case and the lock arguments case passed on Linux.
- [x] T005 Let the capture use it, with clean-up and process list for Linux (`.skilled/skills/system-skilled-bots/runtime/factory/capture.ts`). Verify: two captures of one commit are equal. Evidence: capture.ts:403-411 ends leftover processes and Bots-design-pictures-on-Linux.log:477 shows the equal captures case passed on Linux.
- [x] T006 Name the missing piece on a host that cannot lock (`.skilled/skills/system-skilled-bots/runtime/factory/host-check.ts`). Verify: without `bubblewrap` the check names the package. Evidence: host-check.ts:504-505 refuses with capture-unavailable and capture-lock-linux.ts:130 names the bubblewrap package.
- [x] T007 Install browser and lock in the Linux job (`.github/workflows/bots-runtime.yml`). Verify: the capture suite runs there with no skipped case. Evidence: bots-runtime.yml:249-267 installs bubblewrap and fonts and fails on a skipped case and Bots-design-pictures-on-Linux.log:503-504 shows 119 tests passed.
- [x] T008 Add browser, lock, fonts and shared memory to the image (`.skilled/skills/system-skilled-bots/docker/Dockerfile`, `.skilled/skills/system-skilled-bots/docker/compose.yaml`). Verify: the capture suite passes in the image, or the README says why it cannot. Evidence: Dockerfile:27-32 installs bubblewrap and chromium and fonts and docker/README.md:177 says a design check refuses its pictures in the shipped container.
- [x] T009 Describe Linux in the factory section (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`). Verify: the section names the packages and the limit on equal pictures. Evidence: USER-GUIDE.md:3400-3404 names the packages under bubblewrap and compares pictures of one system only.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Try to break out with a planted page and build script (`scratch/`). Verify: no file, no network and no process outside is reached. Evidence: scratch/linux-run.txt:2 and :3 show the hostile page and the hostile build script passed in a Linux container: the files outside were absent, the outside service saw no connection and the outside process still ran.
- [x] T011 Run the capture suite on macOS (`scratch/`). Verify: the same number of passed cases as before the change. Evidence: scratch/macos-count.txt, 15 passed before and 27 after, with all 15 older cases among them.
- [x] T012 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both. Evidence: Bots-runtime-vitest-suites--ubuntu-latest--3-.log:1506-1507 and Bots-runtime-vitest-suites--macos-latest--3-.log:1825-1826 show passed totals on Linux and macOS.
- [x] T013 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line stands in this file.
- [x] No `[B]` blocked tasks remaining. Evidence: no task line in tasks.md carries a [B] marker.
- [x] Manual verification passed Evidence: scratch/linux-run.txt:34 to :37 hold the trial started by hand with `scratch/linux-capture.sh`, 103 passed, none skipped, exit 0.
- [x] The capture suite passes on Linux with nothing skipped for macOS, and two captures of one commit are equal. Evidence: Bots-design-pictures-on-Linux.log:477 shows equal captures passed on Linux and :503-504 shows 119 tests passed under the no skipped check at :373-377.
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
- [x] CHK-002 [P0] The setup trial or list is written before the first code Evidence: the log of the build shows `scratch/trial-inner.sh` at 10:15:43 on 2026-12-26 and the first edit after it at 10:19:16.
- [x] CHK-003 [P1] The phases this one needs are done Evidence: every phase that this one builds on reads Complete in `../spec.md`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` exits 0 in the runtime. Evidence: Bots-runtime-vitest-suites--ubuntu-latest--1-.log:325-346 shows the typecheck step ran and the test step started after it under bash -e.
- [x] CHK-011 [P1] Comments say why and carry no packet, phase or task number. Evidence: rg for task and packet numbers in the changed factory and test files prints no matches and capture-lock-linux.ts:5-15 gives the reason for each space.
- [x] CHK-012 [P1] Every refusal has a named reason and says what to do Evidence: every refusal in capture.ts and capture-lock-linux.ts carries a reason and says what to do, and `factory-capture.vitest.ts` compares the full sentences.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence Evidence: all seven rows of `acceptance-criteria.md` are Met with evidence.
- [x] CHK-021 [P0] The whole suite passes on macOS and on Linux. Evidence: Bots-runtime-vitest-suites--ubuntu-latest--3-.log:1506-1507 and Bots-runtime-vitest-suites--macos-latest--3-.log:1825-1826 show passed totals on Linux and macOS.
- [x] CHK-022 [P1] The three edge cases of `spec.md` have a test Evidence: factory-capture.vitest.ts has `empty.html`, `high.html` with 20000 px and the browser that ends early with its last words.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The lock hands in no variable, socket or open file of our process except the browser's pipe. Evidence: factory-capture.vitest.ts:506-550 asserts only the box and bridge folder are writable binds and capture.ts:317-325 passes only a short PATH to bubblewrap.
- [x] CHK-031 [P0] The bot data folder and the home folder do not exist inside the lock. Evidence: factory-capture.vitest.ts:279-282 expects home and secret absence codes on Linux and capture.ts:487 puts the state root in the self-test folders.
- [x] CHK-032 [P0] No option turns the lock off. Evidence: factory-capture.vitest.ts:294-303 shows a planted opening ends the capture before a build and capture.ts:1241-1242 runs the self-test before the build.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The guide text matches what the commands print. Evidence: USER-GUIDE.md:3400-3404 names bubblewrap and capture-unavailable and bwrap-userns-restrict and capture-lock-linux.ts:130 and :250 print those words.
- [x] CHK-041 [P1] The next changelog note of the skill names the change Evidence: changelog/v1.4.0.0.md names the design pictures on Linux.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Trials and notes lie in `scratch/` only. Evidence: scratch/lock-trial.md:1-3 and scratch/linux-capture.sh:1-4 hold the trial records in the scratch folder.
- [x] CHK-051 [P1] No container, volume or temp folder of the trials is left. Evidence: scratch/linux-capture.sh:18-21 removes its container on exit and :74-92 removes its log file.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 8 | 8/8 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-27
<!-- /ANCHOR:summary -->
