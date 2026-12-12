---
title: "Goal: Phase 5: host-deploy-routine"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "host deploy routine goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/005-host-deploy-routine"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Build the phase in its own worktree against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-005"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 5: host-deploy-routine

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Keep bots running after every pull on the host and make only one machine fire each bot's schedule.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Host role and ownership live under the state root, never in git or `bots/config.json`. |
| D2 | Redeploy is an operator act; a bot run can never call it. |
| D3 | With no host file a host is active, so today's behaviour holds until the operator sets standby. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/host-deploy.vitest.ts)` prints 0 failed.
- [ ] `bots host redeploy --dry-run --json` on the fixture world lists exactly the two drifted bots.
- [ ] A standby host records `host-not-active` for a scheduled fire, pinned by a passing test.
- [ ] The whole bots vitest suite reports 0 failed.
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
| Phase planned | Done | Spec docs written 2026-12-12 |
| Baseline | Pending | Recorded by the first setup task before any edit |
| Build | Pending | Built in worktree `*-r022-005` |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | The builder records any deviation from the directive here |
<!-- /ANCHOR:log -->
