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

- [ ] T001 Save the mount tables of a plain container, a named volume and a Mac folder (`.skilled/skills/system-skilled-bots/runtime/tests/host-check.vitest.ts`). Verify: `rg -c 'overlay|fakeowner' .skilled/skills/system-skilled-bots/runtime/tests/host-check.vitest.ts` prints 1 or more.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Add the three disk types with the reason for each (`.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts`). Verify: the three new cases pass.
- [ ] T003 Add the container probe and the rule for the disk at `/` (`.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts`, `.skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts`). Verify: the btrfs case fails the row and the server case passes.
- [ ] T004 Give the row its own fix text in a container (`.skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts`). Verify: the text case names a mounted volume.
- [ ] T005 Update the state root row and step 6 (`.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: `rg -n 'overlay' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints the new line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T006 Run the real check in a container without a volume (`scratch/`). Verify: `bots setup --check` prints `host:state-root failed`.
- [ ] T007 Run it again with a named volume (`scratch/`). Verify: it prints `host:state-root done: ext4`.
- [ ] T008 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both.
- [ ] T009 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The host check refuses `overlay` and a container root disk, and the bots suite passes on macOS and Linux
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
