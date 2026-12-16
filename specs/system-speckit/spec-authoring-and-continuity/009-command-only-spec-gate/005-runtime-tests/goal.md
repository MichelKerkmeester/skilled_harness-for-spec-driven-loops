---
title: "Goal: Phase 5: runtime-tests"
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
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/005-runtime-tests"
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
# Goal: Phase 5: runtime-tests

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Prove `SYSTEM_SPEC_GATE_COMMAND_ONLY` through every runtime adapter's real transport: switch on writes no state and allows a write, an explicit `0` keeps the default ask and deny, and a dispatched child stays silent, backed by live smokes on all five hosts.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Each suite scrubs the switch from its harness so the caller's shell never decides a case. |
| D2 | A smoke that cannot run as planned is recorded with its reason, never given an invented count. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs` exits 0 with `pass 18`
- [ ] `node --test .vibe/plugins/repo-guards/tests/spec-gate.test.mjs` exits 0 with `pass 9`
- [ ] `(cd .skilled/skills/system-spec-kit/runtime && npx vitest run tests/spec-gate-pi-extension.vitest.ts)` prints `Tests  14 passed (14)`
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
| Phase planned | Done | `validate.sh 005-runtime-tests --strict` printed `RESULT: PASSED` |
| Phase implemented | Done | Suites at 18, 19, 17, 9 and 14, hooks suite `# fail 0`, live smokes recorded, validate strict `RESULT: PASSED` |

### Deviations and findings

| Item | Note |
|------|------|
| OpenCode service restart leg | Ran as a fresh standalone process reading `hook-flags.env`, accepted by the operator, because two live sessions used the shared service |
| Vibe shape | `vibe -p --trust "<prompt>"` reads no prompt, so the prompt goes right after `-p` |
<!-- /ANCHOR:log -->
