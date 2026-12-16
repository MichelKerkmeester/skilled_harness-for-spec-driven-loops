---
title: "Goal: Phase 1: same-request-nudge"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "same request nudge goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/060-opencode-handover-parity/001-same-request-nudge"
    last_updated_at: "2026-12-16T09:59:43Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 1: same-request-nudge

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE
<!-- FILL: Write one sentence: what the packet is for, not how. GOOD: Keep only the newest n archives on request. WEAK: Improve the script. -->

**Objective:** On OpenCode 2.5.1, the model request that follows the step crossing the handover threshold carries the handover nudge.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The bridge reads usage with `ctx.session.context` inside its `context` hook and hands the plugin only `{ messageId, tokens }`, through a `readLatestUsage()` function the plugin calls, so plugins that never call it cost no read. |
| D2 | One dedup key, `lastAssistantMessageId`, serves both the transform path and the `message.updated` path. |
| D3 | Any failure of the usage read fails open to today's event-only behavior. |
| D4 | Source changes are written by DeepSeek V4.1 Flash at max through cli-pi, one change per brief, and the conductor reads every diff and reruns the tests. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA
<!-- FILL: Write one command-checkable criterion per line. GOOD: `--keep 3` leaves 3 archives in `logs/archive` and exits 0. WEAK: The work is done. -->

- [x] `node scratch/probe-request-order.mjs --latest-usage` prints `1 system entries` for request 1.
- [x] `node --test` on `session-handover.test.cjs`, `v2-bridge.test.cjs` and `opencode-goal-handover.test.cjs` prints `fail 0` each, with pass counts above 76, 53 and 11.
- [x] A live `opencode run` on 2.5.1 with the plugin enabled prints an answer and exits 0.
- [x] `validate.sh --strict` on this folder prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG
<!-- FILL: Record each step with its command output. Keep this table current. GOOD: T001 Done. `ls logs/archive | wc -l` printed 3. WEAK: Progress is good. -->

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| 2.5.1 typings | Done | `@opencode/schema@2.5.1` assistant `tokens` and `compaction` marker; `@opencode/client@2.5.1` `session.context` returns `SessionMessageInfo[]` |
| Test baseline | Done | 76, 53 and 11 passing, `fail 0`, exit 0 |
| Lag measured | Done | probe prints `0 system entries` for request 1 |

### Deviations and findings

| Item | Note |
|------|------|
| Handoff named an eager `hookInput.latestUsage` object | Ten plugins in `.opencode/plugins` register `experimental.chat.system.transform`, each with its own bridge `context` hook, so an eager read costs up to ten `session.context` calls per request. The bridge passes a lazy `readLatestUsage()` instead, which only session-handover awaits. |
<!-- /ANCHOR:log -->
