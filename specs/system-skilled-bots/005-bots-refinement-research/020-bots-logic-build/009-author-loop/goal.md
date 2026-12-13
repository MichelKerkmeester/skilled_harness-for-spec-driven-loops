---
title: "Goal: Phase 9: author-loop"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "author loop goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/009-author-loop"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-009"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 9: author-loop

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let a bot author see every defect of one bot in one checker run, as text or JSON.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The runtime and the checker run one check list; only the stopping rule differs. |
| D2 | The create mode keeps its tools; recipe instantiation runs the check instead. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/bot-check.vitest.ts -t 'every refusal'` prints 0 failed with a three-defect fixture reporting three.
- [x] `npx vitest run --no-coverage tests/bot-check.vitest.ts -t json` prints 0 failed.
- [x] `npx vitest run --no-coverage tests/definition.vitest.ts -t runtime-undeclared` prints 0 failed.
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
| Baseline | Done | 17 affected files on `14e1815945d`: 571 passed, 0 failed; `npm run typecheck` exit 0 |
| Built | Done | 17 affected files: 585 passed, 0 failed (+14); typecheck exit 0 |
| Review fixes | Done | One P1 and seven P2 closed; 17 affected files: 591 passed, 0 failed; typecheck exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite | Not run in the build worktree; the build brief makes it the coordinator's gate at merge |
| runtime-undeclared | Raised by the posture check, not as a parse refusal, so status and list reads still show a bot with no runtime block |
| Queue name test | Instantiation now checks what it wrote, so a queue name with a comma is refused by name at fill time |
<!-- /ANCHOR:log -->
