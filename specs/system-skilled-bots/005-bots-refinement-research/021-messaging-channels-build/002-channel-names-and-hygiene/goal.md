---
title: "Goal: Phase 2: channel-names-and-hygiene"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "channel names and hygiene goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/002-channel-names-and-hygiene"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-002"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 2: channel-names-and-hygiene

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A new channel touches one list, channel state stays bounded, and no chat action fails silently.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Retention keeps `seen/` records longer than the platform's redelivery window: at least 36 hours for WhatsApp and 24 hours for Telegram. |
| D2 | The quick-tunnel guard warns and still installs; it never refuses. |
| D3 | Conversation retention is out of scope here; the bots logic build owns it. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` exits 0 in `.skilled/skills/system-skilled-bots/runtime`.
- [x] `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t retention` exits 0.
- [x] `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t "open in"` exits 0.
- [ ] `npx vitest run --no-coverage` and `npm run typecheck` both exit 0 (typecheck exit 0; the suite exits 1 on two load timeouts that fail on BASE too and pass alone) in `.skilled/skills/system-skilled-bots/runtime`.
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
| Setup | Done | BASE `0b276ed2397`. Baseline `npx vitest run --no-coverage` on an archive of BASE: 1991 passed, 7 failed (1998). Measured behavior re-run 2026-12-12: no drift |
| Build | Done | All five fixes; final suite 2010 passed, 2 failed (load timeouts present in baseline, pass alone); `npm run typecheck` exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Retention wiring | The sweep runs from the CLI listener tick in `bots.cjs`, not inside each transport, because the tick lives there |
| Setup warning text | `channel-setup.ts` keeps its own copy of the quick-tunnel line; it was outside the file list |
<!-- /ANCHOR:log -->
