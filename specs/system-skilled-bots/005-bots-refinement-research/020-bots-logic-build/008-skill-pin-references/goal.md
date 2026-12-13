---
title: "Goal: Phase 8: skill-pin-references"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "skill pin references goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/008-skill-pin-references"
    last_updated_at: "2026-12-13T06:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built and verified the phase"
    next_safe_action: "Coordinator runs the whole suite and merges"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-008"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 8: skill-pin-references

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let a bot pin any Skilled skill or hub mode by a digest-pinned reference the child reads by path.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | References resolve only under .skilled/skills, at most two segments deep. |
| D2 | A changed reference drifts the definition like any other approved byte. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/skills.vitest.ts -t reference` prints 0 failed with sk-code/sk-code-review resolved.
- [x] `npx vitest run --no-coverage tests/approval.vitest.ts -t reference` prints 0 failed with a changed reference refused as drifted.
- [x] `npx vitest run --no-coverage tests/recipe-gate.vitest.ts` prints 0 failed.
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
| Targeted baseline | Recorded | On `4507185e285`: the ten affected test files 488 passed (488), typecheck exit 0 |
| Build | Done | 2026-12-13: the ten affected files 503 passed (503), typecheck exit 0; the whole runtime suite is the coordinator's merge gate |
| Review fixes | Done | 2026-12-13: links refused below .skilled/skills, real paths pinned, pin gaps refused, enable refuses an unparsable BOT.md, dispatch-time digest check, run record field; the ten files 510 passed (510), typecheck exit 0 |
| Second review round | Done | 2026-12-13: non-blocking open, device and inode comparison after the open, drain-tree enable test with DRAIN_ID; the eleven files 536 passed (536), typecheck exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite not run here | The builder brief forbids whole-suite runs in a builder worktree, since parallel runs filled the disk; the coordinator runs it once at merge, so the fourth completion criterion is checked there |
| D1 holds | Every reference, one-segment and two-segment, resolves only to its SKILL.md under .skilled/skills. A name that exists only in .skilled/bot-skills is refused as a reference (`skill-unknown`) and still loads by name through the existing loader. The coordinator confirmed on 2026-12-13 that D1 wins over the builder brief |
| Runner, installer and docs touched | spec.md lists skills.ts, definition.ts, approval.ts and dispatch.ts. The approval writes live in runner.ts and installer.ts, and the checker in scripts/bot-check.cjs, so each gained the references, since without them a reference would never be pinned. The coordinator put the four operator docs that describe skills entries in scope on 2026-12-13 |
<!-- /ANCHOR:log -->
