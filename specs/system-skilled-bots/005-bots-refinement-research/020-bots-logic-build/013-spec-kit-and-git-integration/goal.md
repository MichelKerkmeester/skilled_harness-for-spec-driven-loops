---
title: "Goal: Phase 13: spec-kit-and-git-integration"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "spec kit and git integration goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/013-spec-kit-and-git-integration"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-013"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 13: spec-kit-and-git-integration

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Give spec-bound bots their packet goal and an optional validate check, stop amends from doubling bot work, and mark bot commits.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Bots read a goal only through goal.cjs packet. |
| D2 | The validate postcheck is opt-in. |
| D3 | The trailer form follows sk-git's commit rules. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `rg -c '^### ADR-00[123]' decision-record.md` in this phase folder prints 3.
- [ ] `npx vitest run --no-coverage tests/dispatch.vitest.ts -t 'goal slice'` prints 0 failed.
- [ ] `bash .skilled/skills/system-skilled-bots/runtime/tests/post-rewrite-leg.test.sh` exits 0.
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
| Suite baseline | Done | On base `753c7b3b39c`: 16 targeted vitest files 500 passed, 0 failed; typecheck exit 0; post-commit-leg 34 passed |
| Phase built | Done | 2026-12-13: 20 targeted files 601 passed, typecheck exit 0, post-rewrite-leg 38 passed, post-commit-leg 34 passed |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite | The builder brief forbids the whole vitest suite on a worker; the coordinator's integration run is that gate |
| Shared files | The trailer needed one key in the sk-git contract, one stamp in prepare-commit-msg and one alternation in the deep-loop caller namespace (ADR-003) |
<!-- /ANCHOR:log -->
