---
title: "Tasks: Upgrade and rollback test"
description: "The ordered tasks of the phase upgrade and rollback test, each with the check that proves it."
trigger_phrases:
  - "upgrade and rollback test tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Upgrade and rollback test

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

- [ ] T001 List the seven kinds with the command that makes each and the command that checks it (`scratch/kinds.md`). Verify: seven rows, each with two commands that exist in the last release.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Build the fill and check steps (`.skilled/skills/system-skilled-bots/scripts/upgrade-drill.cjs`). Verify: with the same version on both sides it exits 0.
- [ ] T003 Add the way back and the report (`.skilled/skills/system-skilled-bots/scripts/upgrade-drill.cjs`). Verify: the report has two rows per kind.
- [ ] T004 Add the run with two images on the same volumes (`.skilled/skills/system-skilled-bots/scripts/upgrade-drill.cjs`). Verify: with `--image` the report names both images and has two rows per kind.
- [ ] T005 Add the CI job (`.github/workflows/bots-runtime.yml`). Verify: the job is green within ten minutes.
- [ ] T006 Write the way back in the upgrade section, with the step that keeps the current image under its own name before a rebuild (`.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: `rg -n 'way back|docker tag' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints both.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T007 Run the drill from the last release (`scratch/`). Verify: it exits 0 and the report has no failed row.
- [ ] T008 Run it with a planted fault (`scratch/`). Verify: it exits 1 and names the kind.
- [ ] T009 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both.
- [ ] T010 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The drill passes from the last release to main and back
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
