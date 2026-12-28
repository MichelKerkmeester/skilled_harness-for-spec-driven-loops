---
title: "Goal: The public tree from Skilled"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "bots public export goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/018-public-export"
    last_updated_at: "2026-12-28T07:40:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the plan of the phase"
    next_safe_action: "Wait for a yes to the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-018-014"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: The public tree from Skilled

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** One command builds a public bots repository from a Skilled commit, and an empty computer proves that it works.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | Skilled is the source. The public tree is built from it and never edited by hand. |
| D2 | The inner `.skilled/` paths stay. |
| D3 | The export stops on any doubt and never pushes. |
| D4 | The factory stays out of the first public version. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] Two exports of one commit show no difference in `diff -r`.
- [ ] A planted secret and a planted private name each end the export with an error.
- [ ] `scratch/fresh-start.txt` shows install, suites, app build and a stub bot as passed in an empty Linux container.
- [ ] The link check finds no broken relative link in the tree.
- [ ] `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` prints no failed test on macOS and Linux.
- [ ] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/018-public-export --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|---|---|---|
| Plan | Done | The operator said "Make a phase for this so it can be a public repo", "Properly plan it" and "Multi phase if needed" on 2026-12-28 |
| Build | In progress | Operator, 2026-12-28: "Start public repo build", to the question that named a build on this Mac without creating anything on GitHub |
| Front page and GitHub job | In one copy, not on main | `assets/public-repo/` of the bots skill, 2026-12-28 |
| Second review | FAIL on 2026-12-28, repairs open | `scratch/review-2.txt`: five ways a secret or a private name passes the scans, two P1 and four P2 |
| Third review | Repaired in the copy, not on main | `scratch/review-3.txt`: two real findings repaired with a case each, one kept on purpose, one weak case replaced |
| First reader | Done, front page repaired in the copy | `scratch/first-reader.txt` |
| Test from nothing | Passed on 6c06e533af1 of the copy, `scratch/fresh-start.txt` | First run on 2026-12-28: install, type check, stub bot, worktree bot and each refusal passed. The app tests ended because 18 compilers at once need more than the 6 GB of the box, so the script now uses 4. No result for the whole suite yet |
| Rules for each folder | Written | `scratch/rules.md`, made from the rule table of the script |
| Export script | In one copy, not on main | 2026-12-28: 2,063 files, both scans and the link check pass, two exports of one commit are equal in `diff -r`. Its 14 cases passed before two later repairs: only the needed paths are unpacked, and one export takes 5 seconds instead of 2 minutes |
| Factory recipes | Stay in Skilled | Their cases moved into a suite of their own, so the gate over the general recipes holds without them |

### Deviations and findings

| Item | Note |
|---|---|
| The image check copied a folder of the spec kit | `docker/check-image.sh` runs in the GitHub job of the public tree and copied `system-spec-kit/shared`. It copies that folder only where it exists now |
<!-- /ANCHOR:log -->
