---
title: "Goal: Phase 1: hook-core-flag"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/001-hook-core-flag"
    last_updated_at: "2026-12-16T09:00:00Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "670c1523-e1d2-4c31-8b60-b2560370f240"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Phase 1: hook-core-flag

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make the spec-gate core return closed or allow at every Gate 3 emit and enforce site when `SYSTEM_SPEC_GATE_COMMAND_ONLY` is on, read from the passed environment or from `hook-flags.env`.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | One helper resolves the switch: a present env key decides, and an absent key falls through to `isFlagOn()` called with no env. |
| D2 | The switch stays out of `gate3EmissionBlocked()`, so `bindGate3Answer()` and `bindQuestionToolAnswer()` keep accepting answers. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` exits 0 with `# fail 0`
- [ ] `rg -c 'commandOnlyMode\(environment\)' .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` prints 5
- [ ] `classifyIntent()` on `Add a line to notes.txt saying hello.` returns `status=closed` with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` and `status=open` with it unset
- [ ] `node --check .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` exits 0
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
| Phase planned | Done | `validate.sh 001-hook-core-flag --strict` printed `RESULT: PASSED` |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | - |
<!-- /ANCHOR:log -->
