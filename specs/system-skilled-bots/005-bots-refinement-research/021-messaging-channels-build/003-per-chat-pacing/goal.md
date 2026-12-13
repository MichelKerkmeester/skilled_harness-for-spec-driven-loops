---
title: "Goal: Phase 3: per-chat-pacing"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "per chat pacing goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/003-per-chat-pacing"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-003"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 3: per-chat-pacing

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Each chat receives its messages in order and no faster than its provider allows.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | One in-flight or backed-off head per chat; later entries of that chat wait. |
| D2 | Intervals come from provider documentation only: Telegram 1 s a chat and 20 a minute in groups, Slack 1 s; others declare 0. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t "head of line"` exits 0 in `.skilled/skills/system-skilled-bots/runtime`.
- [x] `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t spacing` exits 0.
- [x] `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t thread` exits 0.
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
| Baseline | Done | baseline: `npx vitest run --no-coverage` 107 files, 2000 tests passed, exit 0, on `BASE` = `0b276ed2397` |
| Measured behavior | Done | measured: re-run 2026-12-12, no drift (line 768, no interval field, lines 32 and 35) |
| Build | Done | Interval on the descriptor, per-chat pacer in Telegram and Slack, head-of-line gate in the drain, WhatsApp `131056` backs off one chat |
| Final gates | Done | 107 files, 2009 tests passed, exit 0 (+9 new); typecheck exit 0; the four drain tests fail on `BASE` |

### Deviations and findings

| Item | Note |
|------|------|
| Gate after review | Any earlier entry of a chat that is still queued or sending holds the chat, except an entry the drain's hook held this pass. A one-key drain (`bots channel send`) takes the earlier open entries of its chat too, so a manual send never overtakes a head whose back-off ran out. The first build let an untried due entry pass, which the review showed lets a send overtake an expired back-off. The approval test `answers only a delivered prompt` now queues its delivered prompt first, because it used a one-key drain only to leave the other prompt undelivered. |
| Pacing scope | The pacer spaces every post one transport instance makes to a chat, so it covers both the chunks of one entry and the next entry drained in the same pass. It is in memory, so two processes are not spaced against each other. |
| WhatsApp code | After merging the offline-classification build, its classifier is the single mapping for `131056` (`pair-rate-limited`); this build's duplicate constant and branch were dropped. |
| Claim age | A claim older than `CLAIM_MAX_AGE_MS` (15 minutes) on the wall clock counts as stale, so a sending head whose drain died and whose process id was reused is ended `unknown` and releases its chat. After the re-check, a claim is stamped with the wall clock when it is taken and refreshed every `CLAIM_REFRESH_MS` (one minute) while its send runs, so a pass that runs long never hands another drain a claim that looks expired. |
<!-- /ANCHOR:log -->
