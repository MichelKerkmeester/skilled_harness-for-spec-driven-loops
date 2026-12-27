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

- [x] T001 List the seven kinds with the command that makes each and the command that checks it (`scratch/kinds.md`). Verify: seven rows, each with two commands that exist in the last release. Evidence: scratch/kinds.md:15-21 lists seven kinds with fill and check commands and manual-tag.log:3-31 shows those fills and checks passing from v4.2.2.2.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Build the fill and check steps (`.skilled/skills/system-skilled-bots/scripts/upgrade-drill.cjs`). Verify: with the same version on both sides it exits 0. Evidence: Bots-upgrade-and-rollback-drill-on-Linux.log:560 shows the same version case passing on Linux.
- [x] T003 Add the way back and the report (`.skilled/skills/system-skilled-bots/scripts/upgrade-drill.cjs`). Verify: the report has two rows per kind. Evidence: Bots-upgrade-and-rollback-drill-on-Linux.log:530-543 shows two way-back rows for each kind.
- [x] T004 Add the run with two images on the same volumes (`.skilled/skills/system-skilled-bots/scripts/upgrade-drill.cjs`). Verify: with `--image` the report names both images and has two rows per kind. Evidence: Bots-upgrade-and-rollback-drill-on-Linux.log:569 shows the two image case passing and upgrade-drill.vitest.ts:214-228 asserts both image names with two rows per kind.
- [x] T005 Add the CI job (`.github/workflows/bots-runtime.yml`). Verify: the job is green within ten minutes. Evidence: GitHub run 52014112671 on commit dd2a3cf713b ran the drill job in 6 minutes 57 seconds and it passed.
- [x] T006 Write the way back in the upgrade section, with the step that keeps the current image under its own name before a rebuild (`.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`). Verify: `rg -n 'way back|docker tag' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` prints both. Evidence: rg on INSTALL-GUIDE.md prints docker tag at line 1083 and way back at line 1095.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run the drill from the last release (`scratch/`). Verify: it exits 0 and the report has no failed row. Evidence: Bots-upgrade-and-rollback-drill-on-Linux.log:513-544 shows drilling from v4.2.2.3 with RESULT: PASS and no FAIL row.
- [x] T008 Run it with a planted fault (`scratch/`). Verify: it exits 1 and names the kind. Evidence: Bots-upgrade-and-rollback-drill-on-Linux.log:561-567 shows all seven planted fault cases passing and upgrade-drill.vitest.ts:135-145 asserts exit 1 with the kind named.
- [x] T009 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both. Evidence: all six Bots-runtime-vitest-suites shard logs in EVIDENCE end with passed counts and no failed count.
- [x] T010 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line stands in this file.
- [x] No `[B]` blocked tasks remaining. Evidence: rg over tasks.md task lines shows no [B] task line.
- [x] Manual verification passed. Evidence: manual-tag.log and manual-image.log in REPORTS show manual drill runs ending in RESULT: PASS.
- [x] The drill passes from the last release to main and back. Evidence: Bots-upgrade-and-rollback-drill-on-Linux.log:513-544 shows the drill from v4.2.2.3 to HEAD ending in RESULT: PASS with both ways back.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
