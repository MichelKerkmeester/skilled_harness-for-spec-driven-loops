---
title: "Goal: Phase 21: same-extensions"
description: "What the setup of a job copy must do, the choices that are frozen and the checks that decide when the phase is done."
trigger_phrases:
  - "same extensions goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/021-same-extensions"
    last_updated_at: "2026-12-29T06:55:16Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 21: same-extensions

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** An agent in a job copy on the server works with the same packages, hooks, plugins and extensions as an agent in the Skilled checkout on the Mac.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The project says what a copy needs, in its tracked file `.bots-cloud-setup.sh`. The bots skill names no package of a project. |
| D2 | A failed setup never stops a job. It is named to the operator and to the agent. |
| D3 | Project servers start only after a setup that passed. |
| D4 | What the setup made is no lost work, and neither is an installed package. Neither is an ignored file the project lists in its tracked `.bots-cloud-throwaway`, read from the commit the job started at. Every other ignored file that came later is. |
| D5 | Codex hooks stay off in a copy. No approval of a person is written ahead for them. |
<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npx vitest run tests/cloud.vitest.ts` in the backend prints 0 failed.
- [ ] `scratch/setup-script-trial.txt` shows two copies at once in one home with exit 0 and an empty `git status`, and a broken part with exit 1.
- [ ] `scratch/review.md` ends with no open P0 and no open P1.
- [ ] `scratch/live-setup.txt` shows a job on the server that commits with the hooks, uses the project server and is removed without a loss named.
- [ ] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/021-same-extensions --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Request | Recorded | "And thst they have same extensions, plugins, etc installed as we have on this mac inside skilled repo", 2026-12-29 |
| Trials by hand | Done | `scratch/setup-trial.txt` |
| Code and cases | On main | Commit e60703352c9 |
| D4 amended | Decided | Operator, 2026-12-29, to "May a project list files that `bots cloud remove` ignores?": "Yes, add the list (Recommended)" |
| Live jobs | Two faults found | `scratch/live-setup.txt`. The repairs lie in the working tree, not committed |

### Deviations and findings

| Item | Note |
|------|------|
| Writer | The lead wrote the code, not a worker as D4 of the parent says. A second model reviews it |
<!-- /ANCHOR:log -->
