---
title: "Implementation Summary"
description: "OpenCode now nudges the request that follows the threshold-crossing step, because the plugin reads the stored step usage while the request is being built."
trigger_phrases:
  - "same request nudge implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/060-opencode-handover-parity/001-same-request-nudge"
    last_updated_at: "2026-12-16T10:51:37Z"
    last_updated_by: "generate-context"
    recent_action: "Built and verified phase 001 code; ran the live probe for phase 002"
    next_safe_action: "Write the phase 002 docs from the live probe evidence"
    packet_purpose: "Purpose: The request that follows the threshold-crossing step carries the nudge, whichever order the hook and the usage event arrive in."
    blockers: []
    key_files:
      - ".opencode/plugins/lib/v2-bridge.js"
      - ".opencode/plugins/session-handover.js"
      - ".opencode/plugins/tests/v2-bridge.test.cjs"
      - ".opencode/plugins/tests/session-handover.test.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-same-request-nudge"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "3f115171-faf2-4a06-add6-e678cc1bc323"
      workspace: "/Users/michelkerkmeester/worktrees/public/752-opencode-handover-parity"
      savedAt: "2026-12-16T10:51:37Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata
<!-- FILL: Fill the folder name, the completion date and the level. Use the real date. GOOD: `004-rotate-logs-keep`. Completed 2026-10-24. Level 1. WEAK: Folder: TBD. -->

| Field | Value |
|-------|-------|
| **Spec Folder** | 001-same-request-nudge |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

On OpenCode 2.5.1 the handover nudge now lands on the very next request after the step that crossed the threshold. Before this change that request was built before the step's usage event arrived, so the nudge came one request late.

### Phase 1: same-request-nudge

The bridge now hands each `experimental.chat.system.transform` call a lazy `readLatestUsage()` function. Only session-handover calls it. When it does, the bridge reads the session's stored messages and returns the newest assistant usage that sits after the last completed compaction. The plugin feeds that usage through the same `lastAssistantMessageId` dedup the `message.updated` event uses, so whichever path sees a step first records it and the other drops it.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.opencode/plugins/lib/v2-bridge.js` | Modified | Adds the fail-open `readLatestUsage(ctx, sessionID)` helper (line 187) and passes it to the transform input (line 575) |
| `.opencode/plugins/session-handover.js` | Modified | The transform awaits the read, creates state when needed and applies the usage through the shared dedup. Phase 002 moved that apply step into `applyStoredUsage` (line 162), and the transform calls it at line 599 |
| `.opencode/plugins/tests/v2-bridge.test.cjs` | Modified | Two assertions adjusted for the new input field, three new tests for selection, compaction and a failing read |
| `.opencode/plugins/tests/session-handover.test.cjs` | Modified | Six new tests for transform-first, event-first, both duplicate orders, restart, compaction and an empty read |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

1. The 2.5.1 typings were read, and the baseline test run gave 76, 53 and 11 passing with `fail 0`.
2. The scratch probe `scratch/probe-request-order.mjs` measured the lag: request 1 got 0 system entries.
3. Four DeepSeek V4.1 Flash briefs made the source and test changes, one change each. The conductor read every diff.
4. The conductor reran the three test files, the probe with `--latest-usage`, and two live `opencode run` turns on 2.5.1.
5. A mutation check removed the compaction stop in `readLatestUsage`. One bridge test failed, and restoring the line made the suite pass again.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A lazy `readLatestUsage()` function instead of an eager `latestUsage` value | Ten plugins register the transform and each gets its own bridge hook. An eager value would read session history ten times per request. The lazy form reads only when session-handover asks |
| Reuse the `lastAssistantMessageId` dedup for both paths | The event and the stored read describe the same step, so one key stops a double nudge in either arrival order |
| Stop the backward scan at a completed compaction | Usage from before a compaction no longer describes the window, so it must not raise a nudge |
| Any read error resolves to `null` | The read runs inside the hook that builds the request, so a failure must never block the request |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test .opencode/plugins/tests/session-handover.test.cjs` | PASS: tests 82, pass 82, fail 0, exit 0 (baseline 76) |
| `node --test .opencode/plugins/tests/v2-bridge.test.cjs` | PASS: tests 56, pass 56, fail 0, exit 0 (baseline 53) |
| `node --test .opencode/plugins/tests/opencode-goal-handover.test.cjs` | PASS: tests 11, pass 11, fail 0, exit 0 (baseline 11) |
| `node scratch/probe-request-order.mjs` without and with `--latest-usage` | PASS: request 1 gives 0 system entries without the flag and 1 with it |
| `node --check` on both changed source files | PASS: exit 0 |
| Mutation: compaction stop removed from `v2-bridge.js` line 193, now line 194 | PASS: the suite fell to 55/1 on the compaction test, then 56/0 after restore |
| Live `opencode run --standalone` on 2.5.1, twice in the worktree | PASS: both exited 0 and answered OK. Run 1 had the probe plugin, run 2 only the handover plugin |

The test files must run without `AI_SESSION_CHILD=1`. A child session suppresses nudges, and about 30 cases then fail.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The nudge still needs a next request.** When the crossing step is the last step of a turn, no request follows it, and the session sits idle without the nudge. Phase 002 covers that case with an idle continuation.
2. **The live runs show the turn completes, not the nudge text.** The same-request ordering is proven by the probe and the unit tests. A live run near a real context limit was not part of this phase.
<!-- /ANCHOR:limitations -->

---
