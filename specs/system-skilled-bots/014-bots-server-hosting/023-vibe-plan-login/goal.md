---
title: "Goal: Phase 23: vibe-plan-login"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "vibe plan login goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/023-vibe-plan-login"
    last_updated_at: "2026-12-29T07:57:38Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Build the change of the runner"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-014-023"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 23: vibe-plan-login

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A scheduled Vibe bot on a Linux host runs on the Vibe plan of the operator.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | On Linux all Vibe runs of one account share the home that holds the sign-in. |
| D2 | The settings and guards of a run stand in its own run folder. |
| D3 | No code of ours reads, copies or links the token file. |
| D4 | macOS and a chosen metered key keep their path. |
<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npx vitest run` in the deep-loop runtime and in the bots backend prints no failed test, on macOS and on Linux.
- [ ] `scratch/review.md` ends with no open P0 and no open P1.
- [ ] `scratch/server.txt` shows two Vibe runs at once, a third after a renewal and one scheduled run, all completed on the plan.
- [ ] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/023-vibe-plan-login --strict` prints `RESULT: PASSED`.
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
| Request | Decided | Operator, 2026-12-29: "we need logins for scheduled too all cli runtimes", "We do want normal subscription non api plans", "For vibe" |
| Design | Tried | `spec.md`, Measured Behavior. The trial had an invalid key and cost nothing |
| Review round 1 | Repaired | scratch/review.md, 0 P0 and 6 P1, round 2 runs |

### Deviations and findings

| Item | Note |
|------|------|
| Live proof | Needs the login of the operator in `bots` and the weekly allowance, back on 2026-12-30 at 09:55 UTC |
<!-- /ANCHOR:log -->
