---
title: "Goal: Phase 18: channel-list-alignment"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "channel list alignment goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/018-channel-list-alignment"
    last_updated_at: "2026-12-13T08:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-018"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 18: channel-list-alignment

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Every place that names a set of channels agrees with the channel registry, and a test fails the day a new channel leaves one behind.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A list is derived from the registry (`CHANNEL_NAMES`, the descriptors, `CAPABILITY_MATRIX`, `CONFIGURED_CHANNELS`, `channelLists()`) wherever code can read it; a doc that must name channels names every one or points at `skilled-bot-execution/references/messaging-channels.md`. |
| D2 | The P1 gaps (listener health, the `channel link` help, the `/bots:schedule` and `/bots:run` docs and assets, the playbook delivery list) close first, each with a test. |
| D3 | The 6 refuted audit items are not changed. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npx vitest run --no-coverage tests/listener-health-channels.vitest.ts tests/channel-list-alignment.vitest.ts` exits 0 in `.skilled/skills/system-skilled-bots/runtime`, with email and matrix in `CHANNEL_NAMES`.
- [ ] The golden CLI output is regenerated with `BOTS_GOLDEN_UPDATE=1` and its diff changes only channel-list lines.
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
| Phase planned | Done | Spec docs written 2026-12-13 from `scratch/channel-audit.json`; nothing built yet |

### Deviations and findings

| Item | Note |
|------|------|
| Audit paths | Several audit items cite paths that do not exist; `plan.md` gives the real files |
| SMS | The audit brief called sms unmerged, but `sms` is in `CHANNEL_NAMES` at `f631d41a1c1`, so it is covered like every other channel |
<!-- /ANCHOR:log -->
