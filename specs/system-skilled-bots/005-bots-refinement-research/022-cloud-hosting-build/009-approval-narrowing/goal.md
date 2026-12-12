---
title: "Goal: Phase 9: approval-narrowing"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "approval narrowing goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/009-approval-narrowing"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Build the phase in its own worktree against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-009"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 9: approval-narrowing

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Bind every approval for an action with no later gate to the exact arguments shown and to a single use.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Only external send, merge, deploy and secret use are hardened; gated kinds keep today's behaviour. |
| D2 | Chat answers stay once-only; a standing grant for an ungated kind comes only from the terminal. |
| D3 | The nonce is spent in the same atomic write as the use. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/approval-narrowing.vitest.ts)` prints 0 failed.
- [ ] A reused approval is refused `approval-reused` and a mismatched one `approval-args-mismatch`, each pinned by a passing test.
- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/answer.vitest.ts tests/channel-approval.vitest.ts)` prints 0 failed.
- [ ] The whole bots vitest suite reports 0 failed.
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
| Phase planned | Done | Spec docs written 2026-12-12 |
| Baseline | Pending | Recorded by the first setup task before any edit |
| Build | Pending | Built in worktree `*-r022-009` |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | The builder records any deviation from the directive here |
<!-- /ANCHOR:log -->
