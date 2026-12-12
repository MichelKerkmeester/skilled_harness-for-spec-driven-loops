---
title: "Goal: Phase 11: degradation-ladder"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "degradation ladder goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/011-degradation-ladder"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-011"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 11: degradation-ladder

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Rich output reaches every channel in the best form that channel can show, and the receipt says which.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Every rich part carries a mandatory fallback text. |
| D2 | A rejected rich form retries once as its fallback; it is never lost. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npx vitest run --no-coverage tests/channel-format.vitest.ts` exits 0 in `.skilled/skills/system-skilled-bots/runtime`.
- [ ] `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t ladder` exits 0.
- [ ] `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0.
- [ ] `npx vitest run --no-coverage` and `npm run typecheck` both exit 0 in `.skilled/skills/system-skilled-bots/runtime`.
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
| Phase planned | Done | Spec docs written 2026-12-12; nothing built yet |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | The phase has not started |
<!-- /ANCHOR:log -->
