---
title: "Goal: Phase 2: idle-continuation"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "idle continuation goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/060-opencode-handover-parity/002-idle-continuation"
    last_updated_at: "2026-12-16T09:59:44Z"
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
# Goal: Phase 2: idle-continuation

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE
<!-- FILL: Write one sentence: what the packet is for, not how. GOOD: Keep only the newest n archives on request. WEAK: Improve the script. -->

**Objective:** On OpenCode 2.5.1, a session whose turn ends holding an undelivered or unacted handover nudge gets one follow-up request that carries it, without an operator prompt.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The bridge maps the raw `experimental.idle` hook to a plugin hook named `experimental.session.idle` and hands it `readLatestUsage` and `continueSession` functions, so only the bridge touches the raw 2.5.1 `ctx`. |
| D2 | `continueSession` admits a synthetic message with `delivery: "queue"` and `resume: true`, the form the live probe proved runs in the same execution. |
| D3 | One continuation per nudge object, so a model that ignores the nudge is not continued again until a new crossing. |
| D4 | No continuation while `background` is non-empty, for a child session, or when a handoff record is already pending. |
| D5 | Source changes are written by DeepSeek V4.1 Flash at max through cli-pi, one change per brief, and the conductor reads every diff and reruns the tests. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA
<!-- FILL: Write one command-checkable criterion per line. GOOD: `--keep 3` leaves 3 archives in `logs/archive` and exits 0. WEAK: The work is done. -->

- [x] `node scratch/probe-idle-continuation.mjs` prints `idle hook: present` and `1 continuations` after both idles.
- [x] `node --test` on `session-handover.test.cjs`, `v2-bridge.test.cjs` and `opencode-goal-handover.test.cjs` prints `fail 0` each, with pass counts above 82, 56 and 11.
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
| Live 2.5.1 probe | Done | `scratch/live-probe-2.5.1.jsonl`: idle hook before the final usage event, synthetic admitted, `session.execution.succeeded` after the continuation |
| Phase 001 counts | Done | 82, 56 and 11 passing, `fail 0`, exit 0 |
| Gap measured | Done | probe prints `idle hook: absent` and `0 continuations` |
| Build | Done | nine briefs; probe prints `1 continuations`; 91/0, 59/0, 11/0; four mutations each caught |
| Live runs | Done | plain run exit 0; forced-crossing run continued once with no operator prompt, wrote the note, exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Briefs 07 and 08 used test usages that crossed the second nudge level | The step is 0.05 (`nudge.cjs` `NUDGE_STEP`), not 0.1. Brief 09 moved the one-nudge tests to 80, 81 and 82, and a dedicated test now pins the next-level continuation. |
| Handoff said the idle hook needs "a bridge mapping or a native hook" | A native hook would put the raw 2.5.1 `ctx` inside session-handover. The bridge mapping keeps every host call in one adapter, as phase 001 did with `readLatestUsage`. |
<!-- /ANCHOR:log -->
