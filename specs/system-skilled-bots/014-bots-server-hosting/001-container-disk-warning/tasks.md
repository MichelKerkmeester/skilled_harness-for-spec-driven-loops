---
title: "Tasks: Container disk warning"
description: "The ordered tasks of the phase container disk warning, each with the check that proves it."
trigger_phrases:
  - "container disk warning tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Container disk warning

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

- [x] T001 Save the mount tables of a plain container, a named volume and a Mac folder (`.skilled/skills/system-skilled-bots/runtime/tests/host-check.vitest.ts`). Verify: `rg -c 'overlay|fakeowner' .skilled/skills/system-skilled-bots/runtime/tests/host-check.vitest.ts` prints 1 or more. Evidence: `rg -c 'overlay|fakeowner' .skilled/skills/system-skilled-bots/runtime/tests/host-check.vitest.ts` printed 11.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Add the three disk types with the reason for each (`.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts`). Verify: the three new cases pass. Evidence: cases stand at host-check.vitest.ts:184 and :191 and :198 and the file passed with 20 tests at Bots-runtime-vitest-suites--ubuntu-latest--1-.log:1114 and Bots-runtime-vitest-suites--macos-latest--1-.log:1377.
- [x] T003 Add the container probe and the rule for the disk at `/` (`.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts`, `.skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts`). Verify: the btrfs case fails the row and the server case passes. Evidence: host-check.vitest.ts:209 expects failed for btrfs at `/` in a container and :233 expects done for ext4 at `/` on a server and setup-steps.ts:963 holds the container root rule.
- [x] T004 Give the row its own fix text in a container (`.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts`). Verify: the text case names a mounted volume. Evidence: host-check.vitest.ts:216 expects the mounted volume fix text and scratch/t006-no-volume.txt:22 prints that fix in a live container.
- [x] T005 Update the state root row and step 6 (`.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: `rg -n 'overlay' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints the new line. Evidence: INSTALL-GUIDE.md:564 holds the step 6 text and INSTALL-GUIDE.md:537 holds the state root row.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Run the real check in a container without a volume (`scratch/`). Verify: `bots setup --check` prints `host:state-root failed`. Evidence: scratch/t006-no-volume.txt:22 prints `host:state-root failed` for overlay at `/` with the mounted volume fix.
- [x] T007 Run it again with a named volume (`scratch/`). Verify: it prints `host:state-root done: ext4`. Evidence: scratch/t007-named-volume.txt:22 prints `host:state-root done: ext4 at /root/.local/state/system-skilled-bots`.
- [x] T008 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both. Evidence: shard summaries at Bots-runtime-vitest-suites--ubuntu-latest--1-.log:1486 and Bots-runtime-vitest-suites--ubuntu-latest--2-.log:1269 and Bots-runtime-vitest-suites--ubuntu-latest--3-.log:1506 and Bots-runtime-vitest-suites--macos-latest--1-.log:1771 and Bots-runtime-vitest-suites--macos-latest--2-.log:1569 and Bots-runtime-vitest-suites--macos-latest--3-.log:1825 each show passed files and tests with no failed line.
- [x] T009 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line stands in this file.
- [x] No `[B]` blocked tasks remaining. Evidence: no task line in tasks.md carries a `[B]` mark.
- [x] Manual verification passed. Evidence: scratch/t006-no-volume.txt:22 and scratch/t007-named-volume.txt:22 hold the two live container runs.
- [x] The host check refuses `overlay` and a container root disk, and the bots suite passes on macOS and Linux. Evidence: host-check.vitest.ts:184 and :209 hold the overlay refusal and the container root refusal and the six shard logs hold the suite pass on Ubuntu and macOS.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
