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

- [ ] T001 List every file kind the runtime writes under the state root with keep, drop or change and the reason (`scratch/state-inventory.md`). Verify: each folder in `identityStatePaths` and `sharedStatePaths` of `.skilled/skills/system-skilled-bots/runtime/lib/state-root.ts` has a row.
- [ ] T002 Find out which jobs still write on a `standby` host (`scratch/state-inventory.md`). Verify: the file names each job kind with yes or no and the code line.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Write the failing round trip and refusal tests (`.skilled/skills/system-skilled-bots/runtime/tests/host-backup.vitest.ts`). Verify: `npx vitest run tests/host-backup.vitest.ts` fails because the module is missing.
- [ ] T004 Build the backup with its quiet check (`.skilled/skills/system-skilled-bots/runtime/lib/host-backup.ts`). Verify: the backup cases pass.
- [ ] T005 Build the restore with its rules and its report (`.skilled/skills/system-skilled-bots/runtime/lib/host-backup.ts`). Verify: the restore cases pass.
- [ ] T006 Add both verbs with their key arguments, help, refusals and `--json` (`.skilled/bin/bots.cjs`). Verify: without a file or a key each verb exits 2 and names the missing argument.
- [ ] T007 Write the backup part and the first upgrade step (`.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: `rg -n 'host backup' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints both places.
- [ ] T008 Add the playbook scenario (`.skilled/skills/system-skilled-bots/manual-testing-playbook/schedule-lifecycle/`). Verify: the playbook check in CI passes.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T009 Move a filled state from one Linux container to another (`scratch/`). Verify: questions and conversations read the same, no request runs and no message leaves in ten minutes.
- [ ] T010 Search the backup and the temp folder for a planted secret (`scratch/`). Verify: `rg -c <planted value>` prints nothing.
- [ ] T011 Restore on a host where `bots setup` already ran (`scratch/`). Verify: it succeeds on the empty folders and is refused once one question exists.
- [ ] T012 Make a backup while `bots ui` is open (`scratch/`). Verify: the restored host builds its index again and shows the same bots.
- [ ] T013 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both.
- [ ] T014 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] A backup made on one Linux host restores on another, nothing runs there by itself and the suite passes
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

- [ ] CHK-030 [P0] No secret value stands in a report, a log or an error
- [ ] CHK-031 [P0] A bad archive with `..`, an absolute path or a link is refused before it writes
- [ ] CHK-032 [P0] Files come back with mode 0600 and folders with 0700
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
