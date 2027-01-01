---
title: "Implementation Summary"
description: "The code skills of the transcriber app and HolyArrs are parent hubs now. A request for app work routes to sk-code-app and a request to improve a screen routes to sk-code-frontend, which is a pinned copy of the Skilled source at commit 01946d214265d281aacbba4d8f40eb8df0d811f1. Both hubs are pushed: the transcriber hub to main and the HolyArrs hub to sofa-time."
trigger_phrases:
  - "project code hubs implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "sk-design/improver/001-sk-design-improver/006-project-code-hubs"
    last_updated_at: "2027-01-01T18:07:07Z"
    last_updated_by: "generate-context"
    recent_action: "Pinned both hubs to 01946d21426 and committed the HolyArrs hub"
    next_safe_action: "Review worker fix6, commit the transcriber hub, then close the phase 6 records"
    packet_purpose: "Purpose: Turn the code skill of each project into a parent hub whose sk-code-frontend mode carries design guidance and stays a pinned copy of the Skilled source."
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-project-code-hubs"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "a5f75dcc-ae3b-4c10-b283-a58a25f19e19"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2027-01-01T18:07:07Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 80
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 006-project-code-hubs |
| **Completed** | 2027-01-01 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A request to improve a screen in the transcriber app or in HolyArrs now loads frontend design guidance from the project's own code skill. Each code skill is a parent hub with two modes. sk-code-app holds the content the skill had before. sk-code-frontend is a pinned copy of the Skilled source, so the design guidance stays identical to Skilled.

### Phase 6: project-code-hubs

You gain design guidance inside each project repository. Before this phase each code skill was one flat folder, so a request to improve a screen found no frontend guidance inside the project. The present content of each skill moved to sk-code-app with git mv. The hub root keeps a routing-only SKILL.md and gained mode-registry.json, hub-router.json and description.json. A repin script copies sk-code-frontend from a pinned Skilled commit and records the commit and a content hash in scripts/frontend-pin.json. One change in Skilled turned out to be needed: two guides of sk-code-frontend did not have the standard reference form, so a pinned copy could not pass the strict document check. They were repaired at the source in Skilled and landed on main as 01946d214265d281aacbba4d8f40eb8df0d811f1. Both hubs pin that commit.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `sk-code--skilled-transcriber/` in Skilled - Meeting Transcriber | Modified | Became a parent hub. The present content moved to `sk-code-app/` (36 files) and the old flat paths are gone from the tree |
| `sk-code--skilled-transcriber/sk-code-frontend/` | Created | A pinned copy of sk-code-frontend from Skilled at commit 01946d214265d281aacbba4d8f40eb8df0d811f1 (36 files) |
| `sk-code--skilled-transcriber/mode-registry.json`, `hub-router.json` and `description.json` | Created | The two modes, both packetKind surface, and the hub routing |
| `sk-code--skilled-transcriber/scripts/repin-frontend.sh` and `scripts/frontend-pin.json` | Created | The repin script and the pin file with the commit and the content sha256 152af55cd63b886c3fbe9b83a5305c3807fd222be9e185b5f05a1c542c0ae5f1 |
| `sk-code--skilled-transcriber/leaf-manifest.json` | Modified | Regenerated for the hub layout |
| `sk-code--holyarrs/` in Skilled - HolyArrs x Sofa Time | Modified | Became a parent hub the same way. The present content moved to `sk-code-app/` (57 files) |
| `sk-code--holyarrs/sk-code-frontend/` | Created | The same pinned copy (36 files) |
| `sk-code--holyarrs/mode-registry.json`, `hub-router.json`, `description.json`, `scripts/repin-frontend.sh` and `scripts/frontend-pin.json` | Created | The same hub files and repin script |
| `scripts/checks/test_design_skill_router.py` and `app/native/tests/transcriber-tests/design-skill-router-tests.swift` in the transcriber repository | Modified | Read the hub under its new layout and pass |
| The files outside each skill that name a path inside the moving content | Modified | Carry the new path. The grep for the new sk-code-app path prints 35 files outside the skill in the transcriber repository and 1 in the HolyArrs repository |
| `.skilled/skills/sk-code/sk-code-frontend/references/generic-design-signs.md` and `references/improve-existing-screen.md` in Skilled | Modified | The two guides repaired at the source. Landed on main as 01946d214265d281aacbba4d8f40eb8df0d811f1 |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The work ran in a git worktree in each repository on the branch worktrees/001-sk-code-hub, per the operator decision of 2027-01-01. The transcriber hub is committed as b4f298fab64701d1d36949cc09db57293b38bc28 with 126 files changed. The HolyArrs hub is committed as 82b17171c68122f87b35283b7aa452c8e95c993d. Both are pushed since: the transcriber hub as 57c11fa0fae3b0abdc40f0e6dc5d405272a83c00 on main and the HolyArrs hub unchanged on sofa-time.

The repin script passes its 9 test cases on macOS and in a Linux container (node:22-bookworm). In both hubs `--check` exits 0, one changed byte gives exit 1, a plain run then refuses with exit 1 and after restoring `--check` exits 0. The parent skill check ran on a copy of each hub under its skill name: exit 0 and 0 warnings for both hubs. validate_skill_package.py --strict passed for both hubs. In the transcriber repository test_design_skill_router.py ran 7 tests with exit 0 and `swift test --filter DesignSkillRouterTests` passed 8 tests with exit 0. All hub documents outside sk-code-frontend pass validate_document.py. In the HolyArrs repository fork/check-skills.sh sk-code--holyarrs passed 7 of 7. Its citation check read 74 files with 1594 tags and the lead opened 16 random tags that all matched. The scan for private details on the staged change was clean.

The mode selection was replayed with routeSkillResources in `.skilled/skills/sk-code/sk-code-skilled/assets/scripts/router-replay-lib.cjs`. "improve the design of the About page" and "make the About screen look less generic" pick sk-code-frontend only in both hubs. "add a migration" picks sk-code-app in HolyArrs and selects no mode in the transcriber. "fix the crash on the about page" does not pick sk-code-frontend in either hub.

One deviation happened in Skilled. Two guides of sk-code-frontend did not have the standard reference form, so a pinned copy could not pass the strict check. They were repaired at the source in Skilled and landed on main as 01946d214265d281aacbba4d8f40eb8df0d811f1. Both hubs pin that commit with content sha256 152af55cd63b886c3fbe9b83a5305c3807fd222be9e185b5f05a1c542c0ae5f1. CI on 01946d21426 at the last look: 17 runs, 15 passed, Bots Image unfinished and OpenCode Plugin Tests failed. That failure was already there on the commit before it, e93182e38f6, and comes from other work.

In the transcriber clone the pre-commit checks were skipped because that clone is not marked as trusted. The lead ran the hub checks by hand first. During this record update the repin `--check`, the transcriber python router test, the HolyArrs skill check and the four router replays were run again in both worktrees and gave the same results.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Build in a git worktree in each repository | The operator decided this on 2027-01-01. Both hubs are committed on the branch worktrees/001-sk-code-hub. |
| "we want perfect sk create skill alignment" for both hubs | The operator decided this on 2027-01-01. Both hubs pass the parent skill check with 0 warnings and validate_skill_package.py --strict. |
| The Swift test expects 13 steps in change-words.md, in place of merging two steps | A commit of 27 December 2026 had added a real step and left the test on 12. The failure was older than this phase. The operator decided this on 2027-01-01. |
| The two guides were repaired at the source in Skilled instead of relaxing the check in the hubs | A pinned copy runs the same strict document check, so the form had to be fixed where the copy comes from. Landed on main as 01946d214265d281aacbba4d8f40eb8df0d811f1. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `bash scripts/repin-frontend.sh --check` in both hubs | PASS. Exit 0 in both worktrees, each run printed 01946d214265d281aacbba4d8f40eb8df0d811f1. Re-run during this record update. |
| Repin drift behavior | PASS. One changed byte gives exit 1, a plain run without `--force` refuses with exit 1 and after restoring `--check` exits 0. The script passes 9 test cases on macOS and in a Linux container (node:22-bookworm). |
| parent-skill-check.cjs on a copy of each hub under its skill name | PASS. Exit 0 and 0 warnings for both hubs. The copies carry the skill names sk-code-skilled-transcriber and sk-code-holyarrs. |
| validate_skill_package.py --strict | PASS for both hubs. |
| `python3 scripts/checks/test_design_skill_router.py` in the transcriber repository | PASS. Ran 7 tests, OK, exit 0. Re-run during this record update. |
| `swift test --filter DesignSkillRouterTests` in `app/native` | PASS. 8 tests passed, exit 0. |
| `bash fork/check-skills.sh sk-code--holyarrs` in the HolyArrs repository | PASS. 7 of 7, exit 0. Re-run during this record update. |
| Router replay with routeSkillResources in both hubs | PASS. "improve the design of the About page" and "make the About screen look less generic" pick sk-code-frontend only in both hubs. "add a migration" picks sk-code-app in HolyArrs and selects no mode in the transcriber. "fix the crash on the about page" does not pick sk-code-frontend in either hub. Re-run during this record update. |
| validate_document.py on the hub documents outside sk-code-frontend | PASS for both hubs. |
| HolyArrs citation check | PASS. 74 files read with 1594 tags. The lead opened 16 random tags and all matched. |
| Scan for private details on the staged change | PASS. Clean. |
| CI on 01946d21426 | 17 runs, 15 passed, Bots Image unfinished, OpenCode Plugin Tests failed. That failure was already there on e93182e38f6 and comes from other work. |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **sk-skill-check.cjs leaves two findings on both hubs.** C6, because the derived tool resolves paths against the Skilled checkout only. C10, because Skilled has no changelog index link for a hub that is not installed there.
2. **The transcriber surface probe detect-workspace-surface.cjs prints null.** It prints null on the old flat skill in the main checkout too, so this phase did not cause it.
3. **The pre-commit checks were skipped in the transcriber clone.** That clone is not marked as trusted. The lead ran the hub checks by hand first.
4. **A new Skilled version of sk-code-frontend reaches a hub only when someone runs the repin script.**
5. **The transcriber hub has two commit hashes.** It was committed as b4f298fab64701d1d36949cc09db57293b38bc28 in its worktree and landed on main as 57c11fa0fae3b0abdc40f0e6dc5d405272a83c00.
<!-- /ANCHOR:limitations -->

---


