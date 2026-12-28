---
title: "Tasks: Test on a rented server"
description: "The ordered tasks of the phase ovh server test, each with the check that proves it."
trigger_phrases:
  - "ovh server test tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Test on a rented server

<!-- SPECKIT_LEVEL: 1 -->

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

- [x] T001 Check that phases 001 to 007 are complete and their checks are green (`scratch/server-report.md`). Verify: the recursive validation passes and seven phases say Complete.
- [x] T002 Give the operator the size and system to rent, from the numbers of phase 005 (`scratch/server-report.md`). Verify: the file names memory, disk, processor and system with the measured use beside them.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Close the server first: key-only SSH, firewall and updates (`scratch/server-report.md`). Verify: a login with a password is refused and only SSH answers from outside. Evidence: `scratch/server-report.md`, only port 22 of 65535 open on 2026-12-27.
- [x] T004 Load the AppArmor profile of the image by its README and reboot once, then set it up with the image by the README, then without it by the guide (`.skilled/skills/system-skilled-bots/docker/README.md`, `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: `sudo aa-status` names `skilled-bots` after the reboot, a scheduled stub bot runs both ways, and wrong text is corrected. Evidence: `scratch/server-report.md`, both bots ended after their answer on 2026-12-27.
- [x] T005 Set up Tailscale and Mosh by the guide (`.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: `bots ui` opens over both and SSH no longer answers from outside. Evidence: `scratch/server-report.md`, none of 65535 ports open on 2026-12-27.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Reboot the server and kill the container hard (`scratch/server-report.md`). Verify: bots and listeners are back and no run is double. Evidence: `scratch/server-report.md`, section Reboot and hard kill, 2026-12-27.
- [x] T013 Restart three times with the Mac online and once with it asleep, with the encrypted folder of phase 013 (`scratch/server-report.md`). Verify: the bots come back with nothing typed and no run is double. Evidence: `scratch/unlock-restarts.txt`, four restarts on 2026-12-28. The fourth ran with the unlock job taken away in place of a sleeping Mac, accepted by the operator with "Yes, accept it (Recommended)".
- [x] T007 Move a backup to a second machine, then run the update drill (`scratch/server-report.md`). Verify: both print no failed row. Evidence: `scratch/server-report.md` and `scratch/backup-move.txt`, `RESULT: PASS` on 2026-12-27.
- [x] T008 Run the sandbox trial and the capture suite there (`scratch/server-report.md`). Verify: each row passes with AppArmor on and `/proc/1/attr/current` in the container prints `skilled-bots (enforce)`. Evidence: `scratch/server-report.md`, 123 passed and 0 failed on 2026-12-28.
- [x] T009 Let stub bots run for 24 hours (`scratch/server-report.md`). Verify: the number of runs is the number in the schedule. Evidence: `scratch/server-report.md`, 96 of 96 slots both ways on 2026-12-28.
- [x] T010 Remove `Documented, not run here` from each step that passed (`.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: only steps that did not run still carry it. Evidence: five marks left, for the channels, the webhook tunnel, the 7-day soak, the reboot drill with a waiting question and the egress rules.
- [x] T011 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/backend`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both. Evidence: on commit b40ee01bf02 on 2026-12-28, Mac 6684 passed, Linux 6742 passed, 0 failed. The Mac run leaves out the two files that start a real Chrome, the Linux run holds them.
- [x] T012 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: it prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] Every step of the server test passed on the rented server and the operator accepted the report Evidence: the operator was asked about the two rows that were still open and answered "Yes, accept it (Recommended)" and "Yes, move it (Recommended)" on 2026-12-28.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
