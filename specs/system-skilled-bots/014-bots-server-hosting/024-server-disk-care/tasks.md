---
title: "Tasks: Phase 24: server-disk-care"
description: "The ordered tasks and the checklist for the disk care of a bots server."
trigger_phrases:
  - "server disk care tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 24: server-disk-care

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

`K` is `.skilled/skills/system-skilled-bots`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Measure the server and read the door (`spec.md`). Verify: the Measured Behavior block holds the sizes.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Write the server script (`K/backend/scripts/server-space.sh`). Verify: `npx vitest run tests/server-space.vitest.ts` prints 0 failed. [VERIFIED_AT:77eb9cb0175]
- [x] T003 Add the door word and `update-door` (`K/backend/scripts/server-vault.sh`). Verify: `npx vitest run tests/server-vault.vitest.ts` prints 0 failed. [VERIFIED_AT:77eb9cb0175]
- [x] T004 Ask once a day from the Mac (`K/backend/scripts/mac-unlock.sh`). Verify: `npx vitest run tests/mac-unlock.vitest.ts` prints 0 failed. [VERIFIED_AT:77eb9cb0175]
- [x] T005 Write the guide section and the pointers (`K/INSTALL-GUIDE.md`, `K/docker/README.md`). Verify: `rg -n "server-space.sh" K/INSTALL-GUIDE.md K/docker/README.md K/SKILL.md` finds each file. [VERIFIED_AT:77eb9cb0175]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Have a second model review the change (`scratch/review.md`). Verify: the last line names 0 open P0 and 0 open P1. [VERIFIED_AT:77eb9cb0175]
- [x] T007 Run the whole bots suite on the Mac and on Linux on the final commit. Verify: each prints 0 failed. Evidence: GitHub run 52562227889 (Bots Runtime Tests) on 3f4f7d54b6e: the three macos-latest shards 6965 passed, 40 skipped, 0 failed, the three ubuntu-latest shards 6957 passed, 48 skipped, 0 failed. [VERIFIED_AT:3f4f7d54b6e]
- [x] T008 Set the limits on the server and restart Docker (`scratch/server.txt`). Verify: the cache limit is active and both containers are healthy. [VERIFIED_AT:3f4f7d54b6e]
- [x] T009 Raise a limit above the free space for one pass (`scratch/server.txt`). Verify: the log of the Mac names the low disk once. [VERIFIED_AT:3f4f7d54b6e]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] `scratch/server.txt` shows the server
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
- [x] CHK-003 [P1] The operator approved the limit, the restart and the warning [EVIDENCE: `spec.md` section 2]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `bash -n` and `shellcheck` accept the three scripts [EVIDENCE: `bash -n` and `shellcheck` exit 0 on 77eb9cb0175]
- [x] CHK-011 [P1] The unlock job behaves as before with an older server [EVIDENCE: the case "an old server that refuses the word stays silent and exits 0"]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met [EVIDENCE: the eight rows of `acceptance-criteria.md` are Met]
- [x] CHK-021 [P0] Other Docker settings survive the setup [EVIDENCE: the case "keeps every other Docker setting, keeps the old file and prints the restart line"]
- [x] CHK-022 [P1] The check works without the encrypted folder [EVIDENCE: the case "prints one short line with only the server disk and no vault"]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The door refuses every word but its three, and each argument [EVIDENCE: the case "refuses door words that are not the three whole words"]
- [x] CHK-031 [P0] `update-door` keeps the key line of the door unchanged [EVIDENCE: the case "update-door renews the programs, door and rule and keeps the key file byte for byte"]
- [x] CHK-032 [P1] The answer at the door holds sizes only [EVIDENCE: the case "prints exact short lines for ok and for low with both disks"]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files and limits [EVIDENCE: read side by side on 2026-12-29]
- [x] CHK-041 [P1] The guide serves a user without a Mac and one with a small disk [EVIDENCE: `INSTALL-GUIDE.md` section 3.18]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] The raised limit of the live proof is set back [EVIDENCE: `scratch/server.txt`: the limit is 40 GB again and `server-space check` exits 0]
- [x] CHK-051 [P1] scratch/ holds only the records the criteria name [EVIDENCE: `scratch/` holds `review.md` and `server.txt`]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 7/7 |
| P1 Items | 8 | 8/8 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-29
<!-- /ANCHOR:summary -->

---



