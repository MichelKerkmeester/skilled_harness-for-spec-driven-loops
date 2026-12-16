---
title: "Goal: Phase 12: team-roles"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "team roles goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/012-team-roles"
    last_updated_at: "2026-12-16T21:50:00Z"
    last_updated_by: "build-022-012"
    recent_action: "Built and verified the phase; team-roles suite and named gates pass"
    next_safe_action: "Coordinator review, whole-suite merge gate and merge"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/tests/team-roles.vitest.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/answer.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/approval.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/secrets.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-012"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 12: team-roles

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let more than one person approve bots safely: an owner per bot, approvers per action kind and a named actor on every approval.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A schema 1 roster keeps today's behaviour; roles change nothing until the operator writes schema 2. |
| D2 | Each person's runs use that person's own keys; no subscription is shared. |
| D3 | A kind with no approver list falls back to the bot owner. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/team-roles.vitest.ts)` prints 0 failed. Observed: 11 passed, 0 failed, exit 0.
- [x] An answer by a non-listed approver is refused `not-approver-for-kind`, pinned by a passing test. Observed in `tests/team-roles.vitest.ts` bob and 50-approver cases.
- [x] Every definition approval written in the tests carries `approvedByActor`. Observed for install, enable, manual-run and direct approvals; an older file without it still reads.
- [ ] The whole bots vitest suite reports 0 failed. Not run: the dispatched worker bans whole-suite runs; the coordinator's merge gate runs it. Named worker gate observed: 6 files, 132 passed, 0 failed, exit 0; typecheck exit 0.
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
| Baseline | Done | `npx vitest run --no-coverage tests/channel-link.vitest.ts tests/approval.vitest.ts tests/answer.vitest.ts tests/command-assets.vitest.ts tests/cli-golden-output.vitest.ts`: 5 files passed, 121 tests passed, 0 failed (team-roles test not yet created). No pre-edit whole-suite count was taken. After the build the conductor's whole-suite run printed 136 files and 3294 tests passed, 1 skipped, 0 failed |
| Build | Done | Built in the assigned worktree; `tests/team-roles.vitest.ts` added with 11 cases |
| Verification | Done | `tests/team-roles.vitest.ts` 11 passed; combined named six-file gate 132 passed, 0 failed; `npm run typecheck` exit 0; validate.sh `RESULT: PASSED` |

### Deviations and findings

| Item | Note |
|------|------|
| Worker test scope | Only the worker-named test files (`team-roles`, `channel-link`, `approval`, `answer`, `command-assets`, `cli-golden-output`) plus `npm run typecheck` were run; the conductor then ran the whole bots suite: 3294 passed, 1 skipped, 0 failed. The baseline row records the named-file baseline because no pre-edit whole-suite count was taken. |
| Supporting files beyond the spec table | `dispatch.ts` and `runner.ts` select the owner vault namespace and refuse `owner-credential-missing`; `installer.ts` passes the resolved operator into approvals; `run-context.ts` names the new refusal cause; `channel-ntfy.ts` fails closed on an unreadable roster; `bots.cjs` adds the `channel --check` roster warning named by the edge case. |
| Golden output unchanged | No existing verb output changed, so `tests/fixtures/golden/cli-plain-output.txt` was not regenerated and `cli-golden-output.vitest.ts` passed. |
<!-- /ANCHOR:log -->
