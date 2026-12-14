---
title: "Goal: Phase 8: ntfy-notify"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "ntfy notify goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/008-ntfy-notify"
    last_updated_at: "2026-12-13T01:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the send-only ntfy channel and ran the gates"
    next_safe_action: "Review, then merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-008"
      parent_session_id: null
    completion_pct: 95
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 8: ntfy-notify

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The operator's phone gets a short notice with a link from a private topic, with nothing in it worth leaking.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A notice carries a title and a deep link only, never prompt text. |
| D2 | The server must be deny-all; setup refuses an open one. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts` exits 0 in `.skilled/skills/system-skilled-bots/runtime`.
- [x] `npx vitest run --no-coverage tests/cli-channel-setup.vitest.ts -t ntfy` exits 0.
- [x] `rg -n "ntfy" .skilled/skills/system-skilled-bots/runtime/lib/channel.ts` prints the name list entry.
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
| Phase planned | Done | Spec docs written 2026-12-12 |
| baseline | Done | BASE `e7c3f6813d3`: `npx vitest run --no-coverage` 2054 passed of 2054, 108 files, exit 0; `npm run typecheck` exit 0 |
| measured | Done | Re-run 2026-12-13 against BASE, no drift: the three `ntfy` searches and the `lib` listing all exit 1 |
| Build | Done | Send-only transport, name list row, notify-only delivery, setup table, listen row and link refusal; see implementation-summary.md |
| Final gates | Partly | 18 affected files 743 passed, typecheck exit 0. The whole-suite criterion moves to the coordinator's merge run by its later rule, after two whole runs here failed on a full shared disk |

### Deviations and findings

| Item | Note |
|------|------|
| No tier field on this base | The verb policy adds `tier` to the descriptor. ntfy takes `tier: 'd'` at that merge, recorded as a seam |
| ntfy.sh refused | Its open default fails the deny-all probe. OA-2 lists it as an option, D2 rules it out, so the operator decides |
<!-- /ANCHOR:log -->
