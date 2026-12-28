---
title: "Goal: The engine as a package"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "bots engine package goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/016-engine-package"
    last_updated_at: "2026-12-28T07:40:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the plan of the phase"
    next_safe_action: "Wait for a yes to the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-016-014"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: The engine as a package

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The bots use the engine through one front door, and one command lists each engine file they need.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | The engine stays in `system-deep-loop/runtime`. The bots reach it through the folder `backend/engine` alone, one small file for each entry. |
| D2 | Nothing goes to npm. The engine files are packed inside the bots repository. |
| D3 | The list of engine files comes from the code and is never kept by hand. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `rg "from .*system-deep-loop" .skilled/skills/system-skilled-bots/backend -g "*.ts"` prints files of `backend/engine` only.
- [ ] The check on direct paths fails on a planted path and passes without it.
- [ ] A stub bot completes in a copy that holds only the listed files, `scratch/cut-copy.txt`.
- [ ] `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` prints no failed test on macOS and Linux.
- [ ] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/016-engine-package --strict` prints `RESULT: PASSED`.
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
| Front door and list command | In one copy, not on main | Worker result read and merged on 2026-12-28, type check exit 0, named tests pass. A second model reviewed it: the lock file and one declaration file were missing in the list, repaired |

### Deviations and findings

| Item | Note |
|---|---|
| The npm link does not hold | A worktree ran the engine of the main checkout without a message, and `git pull` alone left the package missing, `scratch/link-trial.txt`. The way back that `spec.md` section 7 names is taken: forwarding files in the bots. D1 and the first criterion say so. It is a folder and not one file, so that a light command does not load the heavy modules |
| `trial-stats.cjs` lies outside the package | `fixture-candidate.ts` takes `wilsonInterval` from `system-deep-loop/deep-loop/scripts/`. An `exports` field cannot point outside its package, so that function needs a place inside |
<!-- /ANCHOR:log -->
