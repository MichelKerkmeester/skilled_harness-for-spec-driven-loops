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

- [ ] T001 Confirm the flat layout in both repositories (`$TR` and `$HA`). Verify: `git ls-files sk-code--skilled-transcriber | wc -l` prints 64 in the transcriber repository and `git ls-files sk-code--holyarrs | wc -l` prints 99 in the HolyArrs repository, and `ls sk-code--skilled-transcriber/mode-registry.json` and `ls sk-code--holyarrs/mode-registry.json` both fail.
- [ ] T002 Read the reference hub (`/Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/sk-code/mode-registry.json` and `hub-router.json`). Verify: `ls /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/sk-code/mode-registry.json` exits 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 [P] Move the present content of the transcriber skill into sk-code-app with git mv (`$TR/sk-code-app/`). Verify: `ls sk-code--skilled-transcriber/sk-code-app/SKILL.md` exits 0 and `git status` lists the moved files as renames.
- [ ] T004 [P] Move the present content of the HolyArrs skill into sk-code-app with git mv (`$HA/sk-code-app/`). Verify: `ls sk-code--holyarrs/sk-code-app/SKILL.md` exits 0 and `git status` lists the moved files as renames.
- [ ] T005 [P] Write the hub files of the transcriber hub: a routing-only SKILL.md, ROUTER.md, mode-registry.json, hub-router.json and description.json, and regenerate leaf-manifest.json (`$TR/`). Verify: `ls sk-code--skilled-transcriber/mode-registry.json sk-code--skilled-transcriber/hub-router.json sk-code--skilled-transcriber/description.json` exits 0.
- [ ] T006 [P] Write the hub files of the HolyArrs hub and regenerate leaf-manifest.json (`$HA/`). Verify: `ls sk-code--holyarrs/mode-registry.json sk-code--holyarrs/hub-router.json sk-code--holyarrs/description.json` exits 0.
- [ ] T007 [P] Write `scripts/repin-frontend.sh` in each hub and run it once (`$TR/scripts/repin-frontend.sh` and `$HA/scripts/repin-frontend.sh`). Verify: `bash sk-code--skilled-transcriber/scripts/repin-frontend.sh --check` and `bash sk-code--holyarrs/scripts/repin-frontend.sh --check` exit 0, each run in its own repository root, and `ls` of each `scripts/frontend-pin.json` exits 0.
- [ ] T008 Update the files outside each skill that name a path inside the moving content, including the two transcriber router tests (`scripts/checks/test_design_skill_router.py` and `app/native/tests/transcriber-tests/design-skill-router-tests.swift` in the transcriber repository). Verify: `python3 scripts/checks/test_design_skill_router.py` exits 0 in the transcriber repository.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T009 Run the parent skill check on a copy of each hub under its skill name. Verify: `node .skilled/commands/doctor/scripts/parent-skill-check.cjs <copy of the hub under its skill name>` exits 0 in each repository. The copies carry the skill names sk-code-skilled-transcriber and sk-code-holyarrs.
- [ ] T010 Run the HolyArrs skill check and the swift router test. Verify: `bash fork/check-skills.sh sk-code--holyarrs` exits 0 in the HolyArrs repository and `swift test --filter DesignSkillRouterTests` run in `app/native` exits 0 in the transcriber repository.
- [ ] T011 Prove the repin check catches a hand edit (`$TR/scripts/repin-frontend.sh` and `$HA/scripts/repin-frontend.sh`). Verify: after one changed byte in the copy, `bash scripts/repin-frontend.sh --check` exits 1 in each hub.
- [ ] T012 Confirm the mode selection in the router of each hub (`$TR/hub-router.json` and `$HA/hub-router.json` with each ROUTER.md). Verify: "improve the design of the About page" selects sk-code-frontend in the router of each hub and "add a migration" selects sk-code-app in HolyArrs. The replay command for the HolyArrs hub is UNKNOWN, no router test is named for it.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The parent skill check exits 0 for each hub and `repin-frontend.sh --check` exits 0 in both repositories
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
