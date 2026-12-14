---
title: "Goal: Phase 5: channel-verb-policy"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "channel verb policy goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/005-channel-verb-policy"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built and verified the channel verb policy"
    next_safe_action: "Coordinator review and merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-005"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 5: channel-verb-policy

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** What a chat may do depends on how well its channel proves who sent it.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Tiers a and b may answer, start and chat; c and d answer only; e answers only after a link and never starts. |
| D2 | The verb check runs before the roster check and never replaces it; the roster stays one role. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/channel.vitest.ts -t tier` exits 0 in `.skilled/skills/system-skilled-bots/runtime`.
- [x] `npx vitest run --no-coverage tests/channel-link.vitest.ts -t "answer only"` exits 0.
- [x] `npx vitest run --no-coverage tests/channel-link.vitest.ts -t "tier e"` exits 0.
- [x] `npx vitest run --no-coverage` and `npm run typecheck` both exit 0 in `.skilled/skills/system-skilled-bots/runtime`.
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
| Setup | Done | BASE `e7c3f6813d3`. Baseline `npx vitest run --no-coverage`: 2054 passed of 2054 (108 files), exit 0. Measured behavior re-run 2026-12-13: no drift |
| Build | Done | Tier on every descriptor, `TIER_VERBS`, `channelVerbCheck`, `mayStartFromChat` with channel and verb, answer and chat checks; final suite and type check in `implementation-summary.md` |

### Deviations and findings

| Item | Note |
|------|------|
| Transport call sites | The four chat transports pass their descriptor and `start`, because the new `mayStartFromChat` signature needs them; they were not in the file list |
| Refusal line | A standalone `verbRefusedReply`, not a new `M` id, because the `M` table is pinned to golden files in another packet |
| Review | Approved, p0 0, p1 0. P2 fixes: doc comment marker, passed tier narrows only (`narrowTier`), ARCHITECTURE and catalog lines, two limitations recorded |
| Answer check | With today's table no tier refuses `answer` to a linked chat, so the answer path's refusal branch guards a future table change and the tests show tiers c and e still answer |
<!-- /ANCHOR:log -->
