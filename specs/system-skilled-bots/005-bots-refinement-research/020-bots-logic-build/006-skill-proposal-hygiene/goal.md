---
title: "Goal: Phase 6: skill-proposal-hygiene"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "skill proposal hygiene goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/006-skill-proposal-hygiene"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the phase and recorded the evidence"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-006"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 6: skill-proposal-hygiene

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Keep home paths and placeholder text out of confirmed skill proposals, and install them where ADR-001 says.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The location is decided by ADR-001 before any metadata work. |
| D2 | Confirm still needs the operator; the refusal only adds a check. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/skill-proposal.vitest.ts -t placeholder` prints 0 failed.
- [x] `npx vitest run --no-coverage tests/skill-proposal.vitest.ts -t 'run reference'` prints 0 failed.
- [x] `rg -n '^### ADR-001' decision-record.md` in this phase folder prints one line.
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
| Targeted baseline | Recorded | On `bf660fbff54`: the nine affected test files 489 passed (489), typecheck exit 0 |
| Phase built | Done | Placeholder refusal, run reference and the `.skilled/bot-skills/` install by ADR-001. Ten affected files 502 passed (502), typecheck exit 0, every acceptance row Met |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite | The coordinator's brief bars the whole runtime suite in a build worktree, so the fourth completion criterion is checked at merge on the integration branch, not here |
| Loader in scope | `runtime/lib/skills.ts` is outside the scope table, but the loader has to read the bots-owned folder, so the fallback lives there |
<!-- /ANCHOR:log -->
