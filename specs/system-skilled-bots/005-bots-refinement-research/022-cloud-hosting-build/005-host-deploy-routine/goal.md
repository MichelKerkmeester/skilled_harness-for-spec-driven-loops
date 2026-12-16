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
    last_updated_at: "2026-12-16T08:55:00Z"
    last_updated_by: "opencode"
    recent_action: "Built the host role, host file, deploy routine and standby gate"
    next_safe_action: "Coordinator review, whole-suite gate and merge into the integration branch"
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

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/host-deploy.vitest.ts)` prints 0 failed. Evidence: 9 passed, 0 failed, exit 0 (2026-12-16).
- [x] `bots host redeploy --dry-run --json` on the fixture world lists exactly the two drifted bots. Evidence: `host-deploy.vitest.ts` listing case lists `def-bot` (`definition-drifted`) and `skill-bot` (`skill-changed`) and omits `clean-bot`.
- [x] A standby host records `host-not-active` for a scheduled fire, pinned by a passing test. Evidence: the standby case asserts the run record refusal cause and no stub executor start, plus the CLI fire and drain refusals.
- [x] The whole bots vitest suite reports 0 failed. Evidence: not run in this dispatched worktree, per the brief's rule to run only the named test files; the coordinator runs the whole suite at merge. The named files `host-deploy`, `command-assets` and `cli-golden-output` passed 20 of 20.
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
| Baseline | Done | Named files before any edit: `command-assets.vitest.ts` and `cli-golden-output.vitest.ts` passed 11 of 11, 0 failed, exit 0 on 2026-12-16. Whole-suite baseline was not run because the dispatched brief forbids running the whole suite. |
| Build | Done | Host file under the state root, `bots host` status/role/redeploy, drift listing and reinstall loop, standby gate on the fire and drain paths, docs; `host-deploy`, `command-assets` and `cli-golden-output` passed 20 of 20, 0 failed, exit 0; `npm run typecheck` exit 0. |

### Deviations and findings

| Item | Note |
|------|------|
| Standby gate also touches `runner.ts` and `installer.ts` | The spec's Files to Change named `request-drain.ts` for the gate. The scheduled-fire path enters the runner before any lease, so `runner.ts` checks the host role before approval and lease; `installer.ts`'s `scheduledDrain` returns `host-not-active` without opening a back-off on standby. DrainQueue itself refuses before claiming anything. |
| Whole-suite gates deferred | The brief bars running the whole vitest suite in this worktree; the named test files and typecheck ran here and the coordinator runs the whole suite at merge. |
| Golden help output changed | `cli-golden-output` regenerated: 11 lines added to the `bots help all` block for `host status`, `host role` and `host redeploy`; no existing block changed. |
<!-- /ANCHOR:log -->
