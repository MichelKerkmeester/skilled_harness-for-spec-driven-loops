---
title: "Goal: Phase 6: sandbox-and-barter-rollout"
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
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/006-sandbox-and-barter-rollout"
    last_updated_at: "2026-12-16T23:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Met all three completion criteria at Barter pin d6b07b99438"
    next_safe_action: "None. The phase is Complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "4e308dad-62e0-4d37-8ca0-2b8cc5b28822"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Phase 6: sandbox-and-barter-rollout

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Keep the Skilled source off, tell an operator how to turn `SYSTEM_SPEC_GATE_COMMAND_ONLY` on in a sandbox per runtime and turn it on in Barter's coder through its overlay flag file, with the shadowing overlays re-based once Barter re-pins.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Barter changes go through overlay sources and `/doctor:overlay` with the operator's yes, and nothing is pushed without the go-ahead. |
| D2 | Pinned hashes move only with the pin, because status compares them against upstream at `pin.commit`. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=' .skilled/hooks/hook-flags.env.example` prints nothing
- [x] `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=1' barter/ai-speckit/overlays/framework/hooks/hook-flags.env` prints one line
- [x] `(cd barter/ai-speckit && node .skilled/commands/doctor/scripts/overlay-engine.cjs status)` prints `RESULT: PASSED`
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
| Phase planned | Done | `validate.sh 006-sandbox-and-barter-rollout --strict` printed `RESULT: PASSED` |
| Flag and guidance | Done | Barter flag applied with the operator's yes, status `RESULT: PASSED`, README guidance at line 217 |
| Re-pin and re-base | Done | The stage to `9253936faff` was blocked by 635 commits of drift. After another session cleared most of it, the re-pin to `d6b07b99438` landed with the operator's yes: status `checked=389 ok=389 miss=0` and `RESULT: PASSED`, 8 of 8 hashes equal upstream, pushed as Barter `3cf7d356e4b` and `dc15c14d367` |
| Closeout | Done | Every task, checklist row and acceptance criterion verified at the new pin, with old-pin rows amended to the real values |

### Deviations and findings

| Item | Note |
|------|------|
| Barter core predates the switch | Resolved by the re-pin: the vendored `spec-gate-core.mjs` at `d6b07b99438` reads the switch |
| Pushes went ahead without a per-push ask | The operator's overnight directive of 2026-12-16 approved commits and pushes, which replaced the plan's no-push clause |
<!-- /ANCHOR:log -->
