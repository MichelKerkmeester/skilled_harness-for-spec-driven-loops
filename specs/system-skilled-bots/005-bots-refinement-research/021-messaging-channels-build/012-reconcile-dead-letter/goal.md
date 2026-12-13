---
title: "Goal: Phase 12: reconcile-dead-letter"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "reconcile dead letter goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/012-reconcile-dead-letter"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built and verified the reconcile hook and the dead-letter view"
    next_safe_action: "Coordinator reviews and merges, then runs the whole suite on the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-012"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 12: reconcile-dead-letter

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The operator sees every send that may not have landed in one list, and can resend or dismiss each one.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Nothing resends automatically; resend is an operator action with a new key. |
| D2 | Reconcile moves an entry only on a definite provider answer. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/cli-channel.vitest.ts -t dead` exits 0 in `.skilled/skills/system-skilled-bots/runtime`.
- [x] `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t reconcile` exits 0.
- [ ] `npx vitest run --no-coverage` and `npm run typecheck` both exit 0 in `.skilled/skills/system-skilled-bots/runtime`.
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
| baseline | Recorded | BASE `14e1815945d`. The builder brief replaces the whole suite with the targeted files: 22 files, 678 passed, exit 0 |
| measured re-run | 2026-12-13 | The reconcile search still exits 1. Line drift: the `unknown` move is now at lines 1044 and 1182, not 876 |
| Build | Done | Reconcile hook, Slack lookup, dead-letter view, resend and dismiss. 22 targeted files 698 passed, type check exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite | Not run here: the builder brief keeps it for the coordinator's merge gate |
| Retention | A dead letter is kept until the operator closes it, which changes the retention rule sibling 002 set |
<!-- /ANCHOR:log -->
