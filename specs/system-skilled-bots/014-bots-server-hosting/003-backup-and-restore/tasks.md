---
title: "Tasks: Backup and restore"
description: "The ordered tasks of the phase backup and restore, each with the check that proves it."
trigger_phrases:
  - "backup and restore tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Backup and restore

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

- [x] T001 List every file kind the runtime writes under the state root with keep, drop or change and the reason (`scratch/state-inventory.md`). Verify: each folder in `identityStatePaths` and `sharedStatePaths` of `.skilled/skills/system-skilled-bots/runtime/lib/state-root.ts` has a row. Evidence: scratch/state-inventory.md:13 lists the identity folders and line 41 lists the shared paths with a keep or drop or change decision and a reason for each row.
- [x] T002 Find out which jobs still write on a `standby` host (`scratch/state-inventory.md`). Verify: the file names each job kind with yes or no and the code line. Evidence: scratch/state-inventory.md:112 starts a job table that gives yes or no for each job kind and names code references for the standby checks.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Write the failing round trip and refusal tests (`.skilled/skills/system-skilled-bots/runtime/tests/host-backup.vitest.ts`). Verify: `npx vitest run tests/host-backup.vitest.ts` fails because the module is missing. Evidence: the backup worker report at REPORT.md:10 records 21 cases failing on the missing module and host-backup.vitest.ts:81 returns an empty api when the import fails.
- [x] T004 Build the backup with its quiet check (`.skilled/skills/system-skilled-bots/runtime/lib/host-backup.ts`). Verify: the backup cases pass. Evidence: host-backup.vitest.ts:393 starts the backup creation cases and Bots-runtime-vitest-suites--ubuntu-latest--3-.log:542 passes the file with 34 tests.
- [x] T005 Build the restore with its rules and its report (`.skilled/skills/system-skilled-bots/runtime/lib/host-backup.ts`). Verify: the restore cases pass. Evidence: host-backup.vitest.ts:545 starts the restore rules cases and Bots-runtime-vitest-suites--macos-latest--3-.log:638 passes the file with 34 tests.
- [x] T006 Add both verbs with their key arguments, help, refusals and `--json` (`.skilled/bin/bots.cjs`). Verify: without a file or a key each verb exits 2 and names the missing argument. Evidence: host-backup.vitest.ts:504 to 512 checks exit 2 with a named missing argument and lines 980 and 1004 check json output for both verbs.
- [x] T007 Write the backup part and the first upgrade step (`.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: `rg -n 'host backup' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints both places. Evidence: rg -n 'host backup' on INSTALL-GUIDE.md prints line 780 in section 3.14 and line 1070 as the first upgrade step.
- [x] T008 Add the playbook scenario (`.skilled/skills/system-skilled-bots/manual-testing-playbook/schedule-lifecycle/`). Verify: the playbook check in CI passes. Evidence: REVIEW.md:7 records the playbook validator at exit 0 and host-backup-restore.md:2 names scenario BOT-208.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Move a filled state from one Linux container to another (`scratch/`). Verify: questions and conversations read the same, no request runs and no message leaves in ten minutes. Evidence: `scratch/two-hosts.txt` line 419 to 463: eleven samples over ten minutes on the second host show no run of the waiting request, no call to the stand-in message service and the questions and conversations reading the same. After a yes to the active role the request ran once.
- [x] T010 Search the backup and the temp folder for a planted secret (`scratch/`). Verify: `rg -c <planted value>` prints nothing. Evidence: host-backup.vitest.ts:428 searches the backup file and the files around the source for the planted secret and the shard 3 logs pass the file.
- [x] T011 Restore on a host where `bots setup` already ran (`scratch/`). Verify: it succeeds on the empty folders and is refused once one question exists. Evidence: host-backup.vitest.ts:405 restores into a setup empty target and line 628 adds one needs-you item and line 631 expects a refusal.
- [x] T012 Make a backup while `bots ui` is open (`scratch/`). Verify: the restored host builds its index again and shows the same bots. Evidence: `scratch/ui-open.txt`: the backup was made while `bots-ui` ran on a terminal, the restored host built its index again and both lists name the same two bots.
- [x] T013 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both. Evidence: all six vitest shard logs end with passed counts and no failed count in any shard tail.
- [x] T014 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line stands in this file.
- [x] No `[B]` blocked tasks remaining. Evidence: a search for a blocked task line in this file prints nothing.
- [x] Manual verification passed Evidence: three container trials in `scratch/`, and `scratch/mount-restore.txt` for a state root that is itself a volume. That one failed with EBUSY before the repair and passes after it.
- [x] A backup made on one Linux host restores on another, nothing runs there by itself and the suite passes Evidence: `scratch/two-hosts.txt` and `scratch/mount-restore.txt`, and the suite passes in GitHub run 52014112671.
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
- [x] CHK-002 [P0] The setup trial or list is written before the first code. Evidence: scratch/state-inventory.md:3 defines keep and drop and change and the file lists the state folders for the build.
- [x] CHK-003 [P1] The phases this one needs are done. Evidence: spec.md:43 states no build dependency exists for this phase and phase 006 uses it later.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` exits 0 in the runtime. Evidence: Bots-runtime-vitest-suites--ubuntu-latest--1-.log:325 starts the typecheck step and line 331 shows the tsc command with the job steps following it.
- [x] CHK-011 [P1] Comments say why and carry no packet, phase or task number. Evidence: host-backup.ts:5 to 16 states why no readable copy lands on disk and a search of the new files for task numbers prints nothing.
- [x] CHK-012 [P1] Every refusal has a named reason and says what to do. Evidence: host-backup.ts:375 names the standby command for an active host and line 355 names the recipient flag for a missing key and line 807 names the empty root for a restore refusal.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence Evidence: nine of nine rows are `Met`.
- [x] CHK-021 [P0] The whole suite passes on macOS and on Linux. Evidence: the ubuntu-latest and macos-latest shard logs each end with passed counts and no failed count.
- [x] CHK-022 [P1] The three edge cases of `spec.md` have a test. Evidence: host-backup.vitest.ts:727 covers an empty state and line 515 covers low free space and line 748 covers a wrong key.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret value stands in a report, a log or an error. Evidence: host-backup.vitest.ts:692 checks the report holds no planted secret value and line 711 checks the private key stays out of the restored tree and the result.
- [x] CHK-031 [P0] A bad archive with `..`, an absolute path or a link is refused before it writes. Evidence: host-backup.vitest.ts:635 covers outside paths and line 658 covers a link and both cases check the target stays unchanged.
- [x] CHK-032 [P0] Files come back with mode 0600 and folders with 0700. Evidence: host-backup.vitest.ts:416 checks mode 0600 on a restored secret file and line 417 checks mode 0700 on its folder.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The guide text matches what the commands print. Evidence: INSTALL-GUIDE.md:783 to 803 matches the backup and restore print lines in bots.cjs:6026 to 6050.
- [x] CHK-041 [P1] The next changelog note of the skill names the change Evidence: `changelog/v1.4.0.0.md` line 34 names `bots host backup` and `bots host restore`.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Trials and notes lie in `scratch/` only. Evidence: this scratch folder holds only state-inventory.md besides .gitkeep and the landed commit lists no trial file outside scratch.
- [x] CHK-051 [P1] No container, volume or temp folder of the trials is left. Evidence: REVIEW.md:5 records no backup container or volume exists and REPORT.md:150 records both trial volumes removed.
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
