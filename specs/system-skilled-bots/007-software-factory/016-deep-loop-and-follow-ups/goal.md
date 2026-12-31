---
title: "Goal: Phase 16: deep-loop-and-follow-ups"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "deep loop and follow ups goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/016-deep-loop-and-follow-ups"
    last_updated_at: "2026-12-31T16:20:36Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Authored the durable directive"
    next_safe_action: "Wait for the yes of the operator to build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "af4f7403-53dc-4032-87e0-62f08802c4e7"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 16: deep-loop-and-follow-ups

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Two bots in place of five recipes, with nothing they do today lost.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | `deep-loop` keeps its memory on, as today. |
| D2 | `follow-ups` gets `memory: false`, because text of other people could steer a later run. |
| D3 | A person confirms each ticket. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] The gallery gate passes both modes, and the checker refuses another executor as `executor-runtime-mismatch`.
- [ ] The fixtures of both old recipes give the same rows and proposals through the stub.
- [ ] The ticket proposal tests pass unchanged but for the bot name.
- [ ] `npm run typecheck` and `npm test` in `system-skilled-bots/backend` exit 0, and `recipe-instantiate.cjs --check` prints no `FAIL`.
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
| Plan | Done | This folder |
| Build | Pending | Waits for the yes of the operator |

### Deviations and findings

| Item | Note |
|------|------|
| None so far | Nothing is built yet |
<!-- /ANCHOR:log -->
