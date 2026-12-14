---
title: "Goal: Phase 12: grants-and-secrets"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "grants and secrets goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/012-grants-and-secrets"
    last_updated_at: "2026-12-13T12:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the phase and recorded the baseline"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-012"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 12: grants-and-secrets

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Narrow standing grants by target with a history, catch encoded secret leaks under a written same-user model, and rate-limit replies to strangers.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Grants stay one bot, one kind, 24 hours; a target only narrows them. |
| D2 | Sandbox defaults stay UNKNOWN until the operator's probe; no bypass or skip-permission mode is used to probe. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `rg -c '^### ADR-00[123]' decision-record.md` in this phase folder prints 3.
- [ ] `npx vitest run --no-coverage tests/answer.vitest.ts -t target` prints 0 failed.
- [ ] `npx vitest run --no-coverage tests/secret-matcher.vitest.ts -t encoded` prints 0 failed.
- [ ] `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t cooldown` prints 0 failed.
- [ ] `npx vitest run --no-coverage` in the bots runtime prints 0 failed.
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
| Phase planned | Done | Spec docs written 2026-12-12 on `5bd376a5991` |
| Targeted baseline | Recorded | On `2ddd075fb65`, 15 affected files (secrets, secret-matcher, state-root, answer, channel-approval, approval-ladder, cli-logic, cli-golden-output, needs-you, dispatch, delivery, import-closure, suite-shape, runner, channel-setup): 15 passed, 480 passed (480), 0 failed. Keychain `skilled-bots` items: 4 |
| Phase built | Done | Same 15 files after the change: see `implementation-summary.md`; 15 channel and CLI files that read the changed modules: 561 passed (561) |

### Deviations and findings

| Item | Note |
|------|------|
| Whole-suite baseline | Not run: the coordinator's brief bars the whole vitest suite in a build worktree; the coordinator runs it once at merge. The baseline is the 15 targeted files above |
| Keychain items before the build | 4 `skilled-bots` items were already in the login keychain, the ones the email setup test wrote; this phase removes none of them |
| Stranger cooldown reach | The research's rank 27 names the run refusal each chat adapter sends, not only the press refusal in `channel-approval.ts`, so eight adapters take a one-expression change |
<!-- /ANCHOR:log -->
