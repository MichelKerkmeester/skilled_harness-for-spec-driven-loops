---
title: "Tasks: Nightly backup to the Mac"
description: "The ordered tasks of the phase nightly backup to the Mac, each with the check that proves it."
trigger_phrases:
  - "bots nightly backup tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Nightly backup to the Mac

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A path that starts with `scratch/` lies in this folder. A path that starts with `lib/`, `scripts/` or `tests/` lies in `.skilled/skills/system-skilled-bots/backend/`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Ask the operator for the yes to the build and for both open questions (`goal.md`). Verify: the answer stands in the log. Evidence: the row "Build" in `goal.md`, 2026-12-28, both questions take the proposed answers.
- [x] T002 Measure how long a host with real data stands still and which listeners have to stop (`scratch/standstill.txt`). Verify: the file names the seconds. Evidence: `scratch/standstill.txt`, about 1.1 seconds with one idle bot.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the command that packs and gives the role back (`lib/host-backup.ts`, `lib/host-hold.ts`, `lib/serve.ts`, `.skilled/bin/bots.cjs`). Verify: a kill at each step leaves an active host after the next start. Evidence: `tests/host-nightly-backup.vitest.ts`, 31 passed on Linux on 2026-12-29 after the repairs of the review, seven of them a SIGKILL at one step and a start after it. First commit `c9d6b0bb79`.
- [x] T004 Add the door word (`scripts/server-vault.sh`). Verify: any other word is still refused. Evidence: `tests/server-vault.vitest.ts`, 54 passed and the one case for a real cryptsetup skipped, with a stand-in for `ssh-keygen`, which the test machine lacks. Commit `590df86271`.
- [x] T005 Write the job on the Mac (`scripts/mac-backup.sh`). Verify: a cut stream leaves the last good file. Evidence: `tests/mac-backup.vitest.ts`, 17 passed on Linux with stand-ins. Commit `b37e95ed8b`. On a Mac the same 17 passed, and the first real run on 2026-12-29 kept its file.
- [x] T006 Write the guide (`INSTALL-GUIDE.md`). Verify: `rg -n mac-backup` prints the section. Evidence: section 3.19 holds the setup, the test restore and the removal. Commit `aaaf97c941`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Restore a fetched file into a fresh container (`scratch/restore.txt`). Verify: the open questions are listed. Evidence: `scratch/restore.txt`, the list came up with no open question, because the server had none.
- [ ] T008 Count seven nights on the server (`scratch/nights.txt`). Verify: seven files and no missed run.
- [x] T009 Run both whole suites once (`backend`). Verify: no failed test on macOS and Linux. Evidence: GitHub run 52609465471 on commit 27c59cd116d, macOS 7029 passed and Linux 7021 passed, 0 failed.
- [x] T010 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-29.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] A backup of last night lies on the Mac, was opened there once and the bots ran again without a hand on the server
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->
