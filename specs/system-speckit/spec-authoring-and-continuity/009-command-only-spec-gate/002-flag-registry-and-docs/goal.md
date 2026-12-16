---
title: "Goal: Phase 2: flag-registry-and-docs"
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
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/002-flag-registry-and-docs"
    last_updated_at: "2026-12-16T10:00:00Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "4e308dad-62e0-4d37-8ca0-2b8cc5b28822"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Phase 2: flag-registry-and-docs

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Document `SYSTEM_SPEC_GATE_COMMAND_ONLY` in the hooks README, the env example and ENV-REFERENCE, and pin its resolver precedence with tests, without turning it on anywhere.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The env example carries the line commented out, so the tracked default stays off. |
| D2 | No resolver code changes. The tests pin the existing `isFlagOn` and `hook_flag_on` behavior. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `node --test .skilled/hooks/shared/hook-flags.test.cjs` exits 0 with `# fail 0`
- [ ] `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=' .skilled/hooks/hook-flags.env.example` prints nothing
- [ ] `rg -l SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/hooks .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` prints 4 paths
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
| Phase planned | Done | `validate.sh 002-flag-registry-and-docs --strict` printed `RESULT: PASSED` |
| Phase implemented | Done | Resolver suite 34 of 34 pass, validate strict `RESULT: PASSED` |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | - |
<!-- /ANCHOR:log -->
