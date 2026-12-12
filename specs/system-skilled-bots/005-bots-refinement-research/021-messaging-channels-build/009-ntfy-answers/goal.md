---
title: "Goal: Phase 9: ntfy-answers"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "ntfy answers goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/009-ntfy-answers"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-009"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 9: ntfy-answers

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The operator can answer a prompt from an ntfy notification, and nothing in the notification can be reused.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | No long-lived token in any notification; actions post single-use HMAC tokens to an anonymous write-only reply topic. |
| D2 | ntfy answers only: the tier d policy forbids start and chat. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts` exits 0 in `.skilled/skills/system-skilled-bots/runtime`, with the answer, replay, forged and no-credential cases.
- [ ] `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t ntfy` exits 0.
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
