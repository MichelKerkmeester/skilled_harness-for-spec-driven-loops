---
title: "Goal: Phase 4: command-wording"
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
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/004-command-wording"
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
# Goal: Phase 4: command-wording

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Reword every tracked command passage that hands its folder question or answer to Gate 3 so the command's own setup asks for and binds the folder, true with `SYSTEM_SPEC_GATE_COMMAND_ONLY` off and on, and rebuild the compiled deep contracts from source.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | No command gains a second folder-binding step. `/speckit:complete` keeps its `Q1. Spec Folder` question. |
| D2 | Compiled contracts are regenerated with the contract compiler, never hand-edited. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `git ls-files -z .skilled/commands | xargs -0 rg -n 'Gate 3 answer|Gate 3 carry-over|Gate 3 was never answered|spec folder question is Gate 3'` prints nothing
- [ ] `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` exits 0 with `[CONTRACT DRIFT] OK commands=2`
- [ ] `node .skilled/bin/compiled-route-guard.cjs` exits 0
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
| Phase planned | Done | `validate.sh 004-command-wording --strict` printed `RESULT: PASSED` |
| Phase implemented | Done | 28 replacements, 36 non-reword hits in 13 files, drift OK, route guard fresh, validate strict `RESULT: PASSED` |

### Deviations and findings

| Item | Note |
|------|------|
| Serial comma in planned ai-council line | Dropped the comma before `or by asking` to match the plan's own prose rule |
| AC-006, AC-007 and AC-010 doctor scope | Phase 003's uncommitted manifest sits under `.skilled/commands/doctor`, so the three checks were narrowed to this phase's own changes |
<!-- /ANCHOR:log -->
