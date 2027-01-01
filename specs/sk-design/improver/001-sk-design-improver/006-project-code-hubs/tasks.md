---
title: "Tasks: Phase 6: project-code-hubs"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "project code hubs tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 6: project-code-hubs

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.

**Variables**: `TR` is `sk-code--skilled-transcriber` in the repository Skilled - Meeting Transcriber. `HA` is `sk-code--holyarrs` in the repository Skilled - HolyArrs x Sofa Time.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm the flat layout in both repositories (`$TR` and `$HA`). Verify: `git ls-files sk-code--skilled-transcriber | wc -l` prints 64 in the transcriber repository and `git ls-files sk-code--holyarrs | wc -l` prints 99 in the HolyArrs repository, and `ls sk-code--skilled-transcriber/mode-registry.json` and `ls sk-code--holyarrs/mode-registry.json` both fail. Evidence: The Measured Behavior block of spec.md quotes this before state: 64 tracked files in the transcriber on main and 99 in HolyArrs on sofa-time, and no mode-registry.json in either folder. Two of its facts were true at the start and not now, because both folders are parent hubs in the worktrees now. Re-checked on the base branches during this record update: `git ls-tree -r main` prints 64 files for the transcriber folder and `git ls-tree -r sofa-time` prints 99 for the HolyArrs folder, and neither tree holds a mode-registry.json.
- [x] T002 Read the reference hub (`/Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/sk-code/mode-registry.json` and `hub-router.json`). Verify: `ls /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/sk-code/mode-registry.json` exits 0. Evidence: ls of mode-registry.json and hub-router.json in the Skilled reference hub exits 0. Re-run during this record update.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 [P] Move the present content of the transcriber skill into sk-code-app with git mv (`$TR/sk-code-app/`). Verify: `ls sk-code--skilled-transcriber/sk-code-app/SKILL.md` exits 0 and `git status` lists the moved files as renames. Evidence: `ls sk-code--skilled-transcriber/sk-code-app/SKILL.md` exits 0 in the transcriber worktree. The old flat paths are gone from the tree: `git ls-tree HEAD` for `sk-code--skilled-transcriber/assets` and `sk-code--skilled-transcriber/references` prints nothing. Commit b4f298fab64701d1d36949cc09db57293b38bc28 holds 36 files under sk-code-app/.
- [x] T004 [P] Move the present content of the HolyArrs skill into sk-code-app with git mv (`$HA/sk-code-app/`). Verify: `ls sk-code--holyarrs/sk-code-app/SKILL.md` exits 0 and `git status` lists the moved files as renames. Evidence: `ls sk-code--holyarrs/sk-code-app/SKILL.md` exits 0 in the HolyArrs worktree. The old flat path is gone from the tree: `git ls-tree HEAD` for `sk-code--holyarrs/assets` prints nothing. Commit 82b17171c68122f87b35283b7aa452c8e95c993d holds 57 files under sk-code-app/.
- [x] T005 [P] Write the hub files of the transcriber hub: a routing-only SKILL.md, ROUTER.md, mode-registry.json, hub-router.json and description.json, and regenerate leaf-manifest.json (`$TR/`). Verify: `ls sk-code--skilled-transcriber/mode-registry.json sk-code--skilled-transcriber/hub-router.json sk-code--skilled-transcriber/description.json` exits 0. Evidence: ls of the three hub files exits 0 in the transcriber worktree and leaf-manifest.json sits at the hub root. The hub SKILL.md declares the name sk-code-skilled-transcriber and routes through mode-registry.json with no packet-local logic.
- [x] T006 [P] Write the hub files of the HolyArrs hub and regenerate leaf-manifest.json (`$HA/`). Verify: `ls sk-code--holyarrs/mode-registry.json sk-code--holyarrs/hub-router.json sk-code--holyarrs/description.json` exits 0. Evidence: ls of the three hub files exits 0 in the HolyArrs worktree and leaf-manifest.json sits at the hub root.
- [x] T007 [P] Write `scripts/repin-frontend.sh` in each hub and run it once (`$TR/scripts/repin-frontend.sh` and `$HA/scripts/repin-frontend.sh`). Verify: `bash sk-code--skilled-transcriber/scripts/repin-frontend.sh --check` and `bash sk-code--holyarrs/scripts/repin-frontend.sh --check` exit 0, each run in its own repository root, and `ls` of each `scripts/frontend-pin.json` exits 0. Evidence: both `--check` runs exit 0 in their own worktree root and each prints 01946d214265d281aacbba4d8f40eb8df0d811f1. Both pin files exist and record that commit with content sha256 152af55cd63b886c3fbe9b83a5305c3807fd222be9e185b5f05a1c542c0ae5f1. Re-run during this record update.
- [x] T008 Update the files outside each skill that name a path inside the moving content, including the two transcriber router tests (`scripts/checks/test_design_skill_router.py` and `app/native/tests/transcriber-tests/design-skill-router-tests.swift` in the transcriber repository). Verify: `python3 scripts/checks/test_design_skill_router.py` exits 0 in the transcriber repository. Evidence: the python router test prints Ran 7 tests, OK and exits 0. `swift test --filter DesignSkillRouterTests` passed 8 tests with exit 0. The grep for the new sk-code-app path outside the skill prints 35 files in the transcriber repository and 1 in the HolyArrs repository. The python test was re-run during this record update.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run the parent skill check on a copy of each hub under its skill name. Verify: `node .skilled/commands/doctor/scripts/parent-skill-check.cjs <copy of the hub under its skill name>` exits 0 in each repository. The copies carry the skill names sk-code-skilled-transcriber and sk-code-holyarrs. Evidence: parent-skill-check.cjs exits 0 with 0 warnings on a copy of each hub under its skill name, both hubs. validate_skill_package.py --strict passes for both hubs.
- [x] T010 Run the HolyArrs skill check and the swift router test. Verify: `bash fork/check-skills.sh sk-code--holyarrs` exits 0 in the HolyArrs repository and `swift test --filter DesignSkillRouterTests` run in `app/native` exits 0 in the transcriber repository. Evidence: fork/check-skills.sh sk-code--holyarrs passed 7 of 7 and exits 0, re-run during this record update. Its citation check read 74 files with 1594 tags and the lead opened 16 random tags that all matched. swift test --filter DesignSkillRouterTests passed 8 tests with exit 0.
- [x] T011 Prove the repin check catches a hand edit (`$TR/scripts/repin-frontend.sh` and `$HA/scripts/repin-frontend.sh`). Verify: after one changed byte in the copy, `bash scripts/repin-frontend.sh --check` exits 1 in each hub. Evidence: one changed byte gives exit 1 in each hub, a plain run without `--force` then refuses with exit 1 and after restoring `--check` exits 0. The script passes 9 test cases on macOS and in a Linux container (node:22-bookworm).
- [x] T012 Confirm the mode selection in the router of each hub (`$TR/hub-router.json` and `$HA/hub-router.json` with each ROUTER.md). Verify: "improve the design of the About page" selects sk-code-frontend in the router of each hub and "add a migration" selects sk-code-app in HolyArrs. The replay command is routeSkillResources in `.skilled/skills/sk-code/sk-code-skilled/assets/scripts/router-replay-lib.cjs`, called with the hub root and the request text. Evidence: replayed in both worktrees during this record update. "improve the design of the About page" and "make the About screen look less generic" pick sk-code-frontend only in both hubs. "add a migration" picks sk-code-app in HolyArrs and selects no mode in the transcriber. "fix the crash on the about page" does not pick sk-code-frontend in either hub.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`. Evidence: Every task line in this file carries the [x] prefix now.
- [x] No `[B]` blocked tasks remaining. Evidence: No task line in this file carries the [B] prefix.
- [x] Manual verification passed. Evidence: The router replays of T012 and the repin runs of T007 and T011 passed in both worktrees.
- [x] The parent skill check exits 0 for each hub and `repin-frontend.sh --check` exits 0 in both repositories. Evidence: parent-skill-check.cjs exits 0 with 0 warnings on a copy of each hub under its skill name, both hubs. `repin-frontend.sh --check` exits 0 in both worktrees and prints 01946d214265d281aacbba4d8f40eb8df0d811f1.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
