---
title: "Goal: Phase 4: live-thoughts-and-text"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "live thoughts and text goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/004-live-thoughts-and-text"
    last_updated_at: "2026-12-23T14:05:00Z"
    last_updated_by: "claude-code"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "8a63323f-fb08-4c37-a1b0-5d12b07879f1"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Phase 4: live-thoughts-and-text

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let the operator read a thought while it grows and never see more of a stored secret than today.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A live record carries only new letters in the field `add`, and the finished record replaces them. |
| D2 | `live_steps: false` gives the exact command line of today. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] The hold-back test passes 480 of 480 rounds or more in the vitest suite of the runtime.
- [ ] A thought of 16 KB in 1,000 pieces writes no more letters in its live records than the thought holds.
- [ ] Three PNG files in `specs/system-skilled-bots/010-pi-bolt-app-design/004-live-thoughts-and-text/pictures` show one thought longer in each.
- [ ] `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/004-live-thoughts-and-text/acceptance-criteria.md` prints nothing.
- [ ] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/004-live-thoughts-and-text --strict` prints `RESULT: PASSED`.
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
| Goal authored | Done | Nothing of this phase is built yet |

### Deviations and findings

| Item | Note |
|------|------|
| None | None |
<!-- /ANCHOR:log -->
